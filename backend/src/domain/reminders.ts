import { invoiceBalance, issuedCreditSelection } from "./invoiceBalance.js";
import type { Mailer } from "../services/mailer.js";
import { config } from "../config.js";
import { fromCents } from "./money.js";
import { resolveCommercialEmailIdentity } from "./emailIdentity.js";
import { recordDocumentEvent } from "./documentEvents.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "./publicToken.js";
import { sendDocumentEmail } from "./sendDocument.js";
import { buildReminderEmail } from "./reminderTemplates.js";
import {
  DEFAULT_REMINDER_POLICY,
  evaluateReminder,
  reminderStageLabel,
  type ReminderStageConfig,
  type ReminderTone,
} from "./reminderPolicy.js";

// Exécution d'une relance : réservation idempotente (unicité DB factureId/stage),
// re-vérification de l'éligibilité au moment exact de l'exécution, envoi via
// l'infra email existante, puis événement REMINDER_SENT UNIQUEMENT en cas de
// succès réel. Robuste aux retries.

// Fenêtre au-delà de laquelle une relance restée « pending » est considérée
// abandonnée (worker mort) et peut être reprise. En-deçà, on suppose qu'un autre
// worker la traite -> on ne renvoie pas (best-effort single-send).
const STALE_PENDING_MS = 10 * 60 * 1000;

const REMINDABLE_STATUSES = new Set(["SENT", "OVERDUE"]);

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

export type ExecuteReminderParams = {
  facture: { id: string; userId: string; number: string; amountCts: number; currency?: string | null; dueDate: Date | null; client?: { name?: string | null; email?: string | null } | null };
  user: any;
  stage: number;
  tone: ReminderTone;
  daysOverdue: number;
  now: Date;
};

export type ReminderOutcome = { status: "sent" | "skipped" | "failed"; reason?: string };

export async function executeReminder(prisma: any, mailer: Mailer, params: ExecuteReminderParams): Promise<ReminderOutcome> {
  const { facture, user, stage, tone, daysOverdue, now } = params;

  // 1. Réservation idempotente : une seule ligne (factureId, stage) possible.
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

  // 2. Re-vérification à l'instant exact : la facture peut avoir été payée /
  // annulée entre la planification et l'exécution.
  const fresh = await prisma.facture.findUnique({ where: { id: facture.id }, select: { status: true, dueDate: true, userId: true, amountCts: true, paidAmountCts: true, avoirs: issuedCreditSelection } });
  if (!fresh || fresh.userId !== facture.userId || !REMINDABLE_STATUSES.has(fresh.status) || !fresh.dueDate) {
    return { status: "skipped", reason: "facture devenue non éligible" };
  }

  const outstandingCts = invoiceBalance({ ...facture, ...fresh }).outstandingCts;
  if (outstandingCts <= 0) return { status: "skipped", reason: "aucun solde à relancer" };

  // 3. Destinataire.
  const to = (facture.client?.email || "").trim();
  if (!to) {
    await prisma.reminder.update({ where: { id: reminder.id }, data: { status: "failed", error: "Client sans adresse email.", attempts: { increment: 1 } } });
    return { status: "failed", reason: "client sans email" };
  }

  // 4. Lien versionné stable pour ce palier. Un retry conserve ce lien et les
  // liens des emails précédents restent valides.
  const idempotencyKey = `reminder:${facture.id}:${stage}`;
  const token = derivePublicToken(config.publicLinkSecret, {
    userId: facture.userId,
    docType: "facture",
    docId: facture.id,
    idempotencyKey,
  });
  const publicUrl = publicDocumentUrl(config.frontendUrl, token);

  // 5. Construction (déterministe) + envoi via l'identité commerciale existante.
  const identity = resolveCommercialEmailIdentity(user ?? {});
  const { subject, text } = buildReminderEmail(tone, {
    senderName: identity.senderName,
    clientName: facture.client?.name || "",
    number: facture.number,
    amountLabel: formatMoney(outstandingCts, facture.currency || user?.defaultCurrency),
    dueDateLabel: formatDate(facture.dueDate),
    daysOverdue,
    publicUrl,
  });

  try {
    const result = await sendDocumentEmail(prisma, facture.userId, mailer, {
      docType: "facture",
      doc: { id: facture.id, number: facture.number, amountCts: facture.amountCts, currency: facture.currency },
      emitter: user ?? {},
      client: facture.client ?? {},
      body: { to, subject, message: text, ccSelf: false },
      idempotencyKey,
      publicUrl: null,
      publicAccess: { tokenHash: hashPublicToken(token) },
    });
    if (!result.sent) {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { status: "failed", error: result.record.error, attempts: { increment: 1 } },
      });
      return {
        status: "failed",
        reason: result.record.status === "unknown" ? "résultat provider inconnu" : "provider email",
      };
    }
    await prisma.reminder.update({
      where: { id: reminder.id },
      data: {
        status: "sent",
        sentAt: now,
        providerId: result.record.providerId ?? null,
        emailMessageId: result.record.id,
        attempts: { increment: 1 },
      },
    });
    // REMINDER_SENT uniquement après succès réel ; dédupliqué par facture+palier.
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
    const message = error instanceof Error ? error.message : "Envoi de la relance impossible.";
    await prisma.reminder.update({ where: { id: reminder.id }, data: { status: "failed", error: message, attempts: { increment: 1 } } });
    // Pas de REMINDER_SENT : la relance reste « failed » et retryable.
    return { status: "failed", reason: message };
  }
}

export type ProcessResult = { evaluated: number; sent: number; skipped: number; failed: number };

// Parcourt les factures éligibles (tenants ayant activé les relances) et exécute
// la relance due le cas échéant. Déterministe et rejouable.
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
    include: {
      client: { select: { name: true, email: true } },
      user: true,
      reminders: { select: { stage: true, status: true } },
    },
  });

  const result: ProcessResult = { evaluated: 0, sent: 0, skipped: 0, failed: 0 };
  for (const facture of candidates) {
    result.evaluated += 1;
    const sentStages = facture.reminders.filter((r: any) => r.status === "sent").map((r: any) => r.stage);
    const evaluation = evaluateReminder({ status: facture.status, dueDate: facture.dueDate, now, sentStages, policy });
    if (!evaluation.eligible) {
      result.skipped += 1;
      continue;
    }
    const outcome = await executeReminder(prisma, mailer, {
      facture,
      user: facture.user,
      stage: evaluation.stage,
      tone: evaluation.tone,
      daysOverdue: evaluation.daysOverdue,
      now,
    });
    result[outcome.status] += 1;
  }
  return result;
}

