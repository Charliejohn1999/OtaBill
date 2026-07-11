import type { Mailer } from "../services/mailer.js";
import { MailerError } from "../services/mailer.js";
import { config } from "../config.js";
import { fromCents } from "./money.js";
import { resolveCommercialEmailIdentity } from "./emailIdentity.js";
import { recordDocumentEvent } from "./documentEvents.js";
import { textToHtml } from "./documentEmail.js";
import { createPublicToken, publicDocumentUrl } from "./publicToken.js";
import { buildReminderEmail } from "./reminderTemplates.js";
import {
  DEFAULT_REMINDER_POLICY,
  evaluateReminder,
  reminderStageLabel,
  type ReminderStageConfig,
} from "./reminderPolicy.js";

// Exécution d'une relance. La SOURCE DE VÉRITÉ est l'état frais rechargé ICI :
// le scan ne fait qu'un préfiltrage. On recharge la facture, on rappelle
// evaluateReminder avec la dueDate/le statut/les paliers réellement à jour, et
// le stage/tone/daysOverdue de l'email proviennent de cette évaluation fraîche.
// Un résultat calculé au scan et devenu obsolète (échéance repoussée, facture
// payée…) ne provoque donc jamais d'envoi.

// Fenêtre au-delà de laquelle une relance restée « pending » est considérée
// abandonnée (worker mort) et peut être reprise. En-deçà, un autre worker la
// traite probablement -> on ne renvoie pas (best-effort single-send).
const STALE_PENDING_MS = 10 * 60 * 1000;

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

function formatMoney(cts: number, currency: string | null | undefined): string {
  try {
    return new Intl.NumberFormat("fr-CH", { style: "currency", currency: currency || "CHF" }).format(fromCents(cts));
  } catch {
    return `${fromCents(cts)} ${currency || "CHF"}`;
  }
}

function formatDate(value: Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-CH", { day: "2-digit", month: "long", year: "numeric" });
}

const factureForReminderInclude = {
  client: { select: { name: true, email: true } },
  user: true,
  reminders: { select: { stage: true, status: true } },
};

export type ExecuteReminderParams = {
  factureId: string;
  userId: string;
  now: Date;
  policy?: ReminderStageConfig[];
};

export type ReminderOutcome = { status: "sent" | "skipped" | "failed"; reason?: string };

export async function executeReminder(prisma: any, mailer: Mailer, params: ExecuteReminderParams): Promise<ReminderOutcome> {
  const { factureId, userId, now } = params;
  const policy = params.policy ?? DEFAULT_REMINDER_POLICY;

  // 1. État FRAIS + isolation tenant stricte.
  const facture = await prisma.facture.findUnique({ where: { id: factureId }, include: factureForReminderInclude });
  if (!facture || facture.userId !== userId) {
    return { status: "skipped", reason: "facture introuvable ou autre tenant" };
  }

  // 2. Ré-évaluation ReminderPolicy sur l'état frais : la dueDate, le statut et
  // les paliers déjà envoyés sont ceux de MAINTENANT, pas du scan.
  const sentStages = facture.reminders.filter((r: any) => r.status === "sent").map((r: any) => r.stage);
  const evaluation = evaluateReminder({ status: facture.status, dueDate: facture.dueDate, now, sentStages, policy });
  if (!evaluation.eligible) {
    return { status: "skipped", reason: evaluation.reason };
  }
  const { stage, tone, daysOverdue } = evaluation;

  // 3. Réservation idempotente du palier RÉELLEMENT applicable (contrainte
  // unique factureId+stage). On ne réserve jamais un palier obsolète.
  let reminder: any;
  let createdNow = false;
  try {
    reminder = await prisma.reminder.create({
      data: { userId: facture.userId, factureId: facture.id, stage, status: "pending", scheduledFor: now },
    });
    createdNow = true;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    reminder = await prisma.reminder.findUnique({ where: { factureId_stage: { factureId: facture.id, stage } } });
    if (!reminder || reminder.status === "sent") return { status: "skipped", reason: "déjà envoyée" };
    if (reminder.status === "pending") {
      const age = now.getTime() - new Date(reminder.updatedAt).getTime();
      if (age < STALE_PENDING_MS) return { status: "skipped", reason: "traitement concurrent en cours" };
      // pending périmé -> worker précédent probablement mort, on reprend.
    }
    // failed ou pending périmé -> reprise (retry).
  }

  // Nettoyage d'une réservation devenue inapplicable : si nous venons de créer
  // la ligne mais que le destinataire manque, on la retire (pas de « pending »
  // éternel). Les autres cas d'inéligibilité sont déjà filtrés à l'étape 2.
  const to = (facture.client?.email || "").trim();
  if (!to) {
    if (createdNow) await prisma.reminder.delete({ where: { id: reminder.id } });
    else await prisma.reminder.update({ where: { id: reminder.id }, data: { status: "failed", error: "Client sans adresse email.", attempts: { increment: 1 } } });
    return { status: "failed", reason: "client sans email" };
  }

  // 4. Lien public frais NON destructif : nouveau token qui coexiste avec les
  // précédents (facture immuable -> tous résolvent le même artefact).
  const token = await createPublicToken(prisma, { docType: "facture", docId: facture.id });
  const publicUrl = publicDocumentUrl(config.frontendUrl, token);

  // 5. Message construit avec l'ÉVALUATION FRAÎCHE (stage/tone/daysOverdue).
  const identity = resolveCommercialEmailIdentity(facture.user ?? {});
  const { subject, text } = buildReminderEmail(tone, {
    senderName: identity.senderName,
    clientName: facture.client?.name || "",
    number: facture.number,
    amountLabel: formatMoney(facture.amountCts, facture.user?.defaultCurrency),
    dueDateLabel: formatDate(facture.dueDate),
    daysOverdue,
    publicUrl,
  });

  const baseEmail = {
    userId: facture.userId,
    docType: "facture",
    factureId: facture.id,
    toEmail: to,
    fromHeader: identity.from,
    replyTo: identity.replyTo,
    subject,
    bodyText: text,
  };

  try {
    const result = await mailer.send({ to, from: identity.from, replyTo: identity.replyTo, subject, text, html: textToHtml(text, { footer: true }) });
    const email = await prisma.emailMessage.create({ data: { ...baseEmail, status: "sent", providerId: result.id } });
    await prisma.reminder.update({ where: { id: reminder.id }, data: { status: "sent", sentAt: now, providerId: result.id ?? null, emailMessageId: email.id, attempts: { increment: 1 } } });
    await recordDocumentEvent(prisma, {
      userId: facture.userId,
      docType: "facture",
      docId: facture.id,
      type: "REMINDER_SENT",
      source: "system",
      dedupeKey: `REMINDER_SENT:${facture.id}:${stage}`,
      occurredAt: now,
      metadata: { stage, stageLabel: reminderStageLabel(stage) },
    });
    return { status: "sent" };
  } catch (error) {
    const message = error instanceof MailerError ? error.message : "Envoi de la relance impossible.";
    await prisma.emailMessage.create({ data: { ...baseEmail, status: "failed", error: message } });
    await prisma.reminder.update({ where: { id: reminder.id }, data: { status: "failed", error: message, attempts: { increment: 1 } } });
    // Pas de REMINDER_SENT : la relance reste « failed » et retryable.
    return { status: "failed", reason: message };
  }
}

export type ProcessResult = { evaluated: number; sent: number; skipped: number; failed: number };

// Balaie les factures candidates (préfiltrage) et délègue à executeReminder, qui
// tranche sur l'état frais. Le préfiltrage n'est qu'une optimisation.
export async function processDueReminders(
  prisma: any,
  mailer: Mailer,
  opts: { now?: Date; policy?: ReminderStageConfig[] } = {},
): Promise<ProcessResult> {
  const now = opts.now ?? new Date();
  const policy = opts.policy ?? DEFAULT_REMINDER_POLICY;

  const candidates = await prisma.facture.findMany({
    where: {
      kind: "INVOICE",
      status: { in: ["SENT", "OVERDUE"] },
      dueDate: { lt: now },
      user: { remindersEnabled: true },
    },
    select: { id: true, userId: true },
  });

  const result: ProcessResult = { evaluated: 0, sent: 0, skipped: 0, failed: 0 };
  for (const facture of candidates) {
    result.evaluated += 1;
    const outcome = await executeReminder(prisma, mailer, { factureId: facture.id, userId: facture.userId, now, policy });
    result[outcome.status] += 1;
  }
  return result;
}
