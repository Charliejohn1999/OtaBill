import type { PrismaClient } from "@prisma/client";
import { invoiceBalance, issuedCreditSelection } from "./invoiceBalance.js";
import type { Mailer } from "../services/mailer.js";
import { config } from "../config.js";
import { BUSINESS_TIME_ZONE } from "./calendar.js";
import { fromCents } from "./money.js";
import { resolveCommercialEmailIdentity } from "./emailIdentity.js";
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

// Exécution d'une relance : réservation idempotente (unicité DB factureId/stage)
// puis prise de la ligne par compare-and-swap, re-vérification de l'éligibilité
// au moment exact de l'exécution, rapprochement avec l'outbox email AVANT tout
// envoi, envoi via l'infra email existante, puis passage `sent` + événement
// REMINDER_SENT dans UNE transaction, uniquement en cas de succès réel.
//
// Invariants :
// - jamais deux emails pour un même palier si le premier a pu partir (`sent`)
//   ou si son issue est incertaine (`sending` / `unknown`) ;
// - un email accepté par le provider finit toujours par marquer la relance
//   `sent` (rejeu sûr : on relit l'outbox au lieu de renvoyer) ;
// - statut `sent` et REMINDER_SENT sont indissociables (transaction, événement
//   dédupliqué par facture+palier).

// Fenêtre au-delà de laquelle une relance restée « pending » est considérée
// abandonnée (worker mort) et peut être reprise. En-deçà, on suppose qu'un autre
// worker la traite -> on ne renvoie pas.
const STALE_PENDING_MS = 10 * 60 * 1000;

// Taille de page du balayage des factures échues (pagination curseur sur id).
export const REMINDER_SCAN_PAGE_SIZE = 100;

const REMINDABLE_STATUSES = new Set(["SENT", "OVERDUE"]);
const UNCERTAIN_EMAIL_STATUSES = new Set(["sending", "unknown"]);

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

// Clé stable d'un palier : sert à dériver le lien public (identique d'un essai
// à l'autre) et de clé d'idempotence au premier essai d'email.
function reminderBaseKey(factureId: string, stage: number): string {
  return `reminder:${factureId}:${stage}`;
}

// Clé d'idempotence de l'essai n. Un nouvel essai n'est ouvert que lorsque
// TOUS les essais précédents sont définitivement non partis (failed/queued) :
// le contenu (jours de retard, solde) peut avoir changé, et rejouer l'ancienne
// clé avec un autre contenu serait refusé (409) par l'outbox.
function reminderEmailKey(base: string, attempt: number): string {
  return attempt === 0 ? base : `${base}:a${attempt}`;
}

function reminderEventData(facture: { id: string; userId: string }, stage: number, occurredAt: Date) {
  return {
    userId: facture.userId,
    docType: "facture",
    devisId: null,
    factureId: facture.id,
    type: "REMINDER_SENT",
    source: "system",
    occurredAt,
    providerEventId: null,
    dedupeKey: `REMINDER_SENT:${facture.id}:${stage}`,
    metadata: { stage, stageLabel: reminderStageLabel(stage) },
  };
}

// `createMany … skipDuplicates` (ON CONFLICT DO NOTHING) plutôt qu'un create
// qui attrape P2002 : dans une transaction PostgreSQL, une violation d'unicité
// avorterait la transaction entière (et donc le passage à `sent`).
async function ensureReminderEvent(db: any, facture: { id: string; userId: string }, stage: number, occurredAt: Date) {
  await db.documentEvent.createMany({ data: [reminderEventData(facture, stage, occurredAt)], skipDuplicates: true });
}

// Passage atomique `sent` + REMINDER_SENT.
async function markReminderSent(
  prisma: any,
  args: { lease: ReminderLease; facture: { id: string; userId: string }; stage: number; email: any; sentAt: Date; countAttempt?: boolean },
) {
  return prisma.$transaction(async (tx: any) => {
    const changed = await tx.reminder.updateMany({
      where: args.lease,
      data: {
        status: "sent",
        sentAt: args.sentAt,
        providerId: args.email.providerId ?? null,
        emailMessageId: args.email.id,
        error: null,
        ...(args.countAttempt ? { attempts: { increment: 1 } } : {}),
      },
    });
    if (!changed.count) return false;
    await ensureReminderEvent(tx, args.facture, args.stage, args.sentAt);
    return true;
  });
}

type ReminderLease = { id: string; status: string; updatedAt: Date };

async function markReminderFailed(prisma: any, lease: ReminderLease, error: string, countAttempt: boolean) {
  await prisma.reminder.updateMany({
    where: lease,
    data: { status: "failed", error, ...(countAttempt ? { attempts: { increment: 1 } } : {}) },
  });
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
  return d.toLocaleDateString("fr-CH", { day: "2-digit", month: "long", year: "numeric", timeZone: BUSINESS_TIME_ZONE });
}

export type ExecuteReminderParams = {
  facture: { id: string; userId: string; number: string | null; amountCts: number; currency?: string | null; dueDate: Date | null; client?: { name?: string | null; email?: string | null } | null };
  user: any;
  stage: number;
  tone: ReminderTone;
  daysOverdue: number;
  now: Date;
};

export type ReminderOutcome = { status: "sent" | "skipped" | "failed"; reason?: string };

export async function executeReminder(prisma: any, mailer: Mailer, params: ExecuteReminderParams): Promise<ReminderOutcome> {
  const { facture, user, stage, tone, daysOverdue, now } = params;

  // 1. Réservation idempotente : une seule ligne (factureId, stage) possible,
  // puis prise exclusive par compare-and-swap sur (status, updatedAt) pour
  // qu'un seul worker reprenne une ligne failed / pending périmée.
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
    if (!reminder) return { status: "skipped", reason: "réservation introuvable" };
    if (reminder.status === "sent") {
      // Rejeu sûr : répare un REMINDER_SENT manquant (ancienne écriture non atomique).
      await ensureReminderEvent(prisma, facture, stage, reminder.sentAt ? new Date(reminder.sentAt) : now);
      return { status: "skipped", reason: "déjà envoyée" };
    }
    if (reminder.status === "pending") {
      const age = now.getTime() - new Date(reminder.updatedAt).getTime();
      if (age < STALE_PENDING_MS) return { status: "skipped", reason: "traitement concurrent en cours" };
    }
    const claimedAt = new Date(Math.max(Date.now(), reminder.updatedAt.getTime() + 1));
    const claim = await prisma.reminder.updateMany({
      where: { id: reminder.id, status: reminder.status, updatedAt: reminder.updatedAt },
      data: { status: "pending", updatedAt: claimedAt },
    });
    reminder = { ...reminder, updatedAt: claimedAt };
    if (claim.count !== 1) return { status: "skipped", reason: "traitement concurrent en cours" };
  }

  const lease = { id: reminder.id, status: "pending", updatedAt: reminder.updatedAt };

  // 2. Rapprochement avec l'outbox AVANT toute re-vérification métier : un
  // email déjà accepté par le provider doit marquer la relance `sent` même si
  // la facture a été payée depuis, et une issue incertaine ne doit jamais
  // entraîner de renvoi.
  const baseKey = reminderBaseKey(facture.id, stage);
  const priorEmails: any[] = await prisma.emailMessage.findMany({
    where: {
      userId: facture.userId,
      factureId: facture.id,
      OR: [{ idempotencyKey: baseKey }, { idempotencyKey: { startsWith: `${baseKey}:a` } }],
    },
    select: { id: true, status: true, providerId: true, idempotencyKey: true, lastAttemptAt: true, updatedAt: true },
  });
  const delivered = priorEmails.find((row) => row.status === "sent");
  if (delivered) {
    const sentAt = new Date(delivered.lastAttemptAt ?? delivered.updatedAt ?? now);
    await markReminderSent(prisma, { lease, facture, stage, email: delivered, sentAt, countAttempt: reminder.attempts === 0 });
    return { status: "sent", reason: "envoi déjà confirmé, relance rapprochée" };
  }
  if (priorEmails.some((row) => UNCERTAIN_EMAIL_STATUSES.has(row.status))) {
    await markReminderFailed(prisma, lease, "Résultat d'envoi inconnu : vérification requise avant tout renvoi.", false);
    return { status: "failed", reason: "résultat provider inconnu" };
  }

  // 3. Re-vérification à l'instant exact : la facture peut avoir été payée /
  // annulée entre la planification et l'exécution.
  const fresh = await prisma.facture.findUnique({ where: { id: facture.id }, select: { user: { select: { remindersEnabled: true } }, status: true, dueDate: true, userId: true, amountCts: true, paidAmountCts: true, avoirs: issuedCreditSelection } });
  const releaseReservation = async () => {
    // Rien n'est parti : on libère la réservation créée par cette passe pour ne
    // pas laisser de ligne « pending » orpheline.
    if (createdNow) await prisma.reminder.deleteMany({ where: lease });
    else await prisma.reminder.updateMany({ where: lease, data: { status: "failed", error: "Facture devenue non éligible." } });
  };
  if (!fresh || fresh.user?.remindersEnabled === false || fresh.userId !== facture.userId || !REMINDABLE_STATUSES.has(fresh.status) || !fresh.dueDate) {
    await releaseReservation();
    return { status: "skipped", reason: "facture devenue non éligible" };
  }

  const outstandingCts = invoiceBalance({ ...facture, ...fresh }).outstandingCts;
  if (outstandingCts <= 0) {
    await releaseReservation();
    return { status: "skipped", reason: "aucun solde à relancer" };
  }

  // 4. Destinataire.
  const to = (facture.client?.email || "").trim();
  if (!to) {
    await markReminderFailed(prisma, lease, "Client sans adresse email.", true);
    return { status: "failed", reason: "client sans email" };
  }

  // Chaque intention possède un accès public unique (EmailMessage.publicAccessId).
  const attempt = priorEmails.reduce((next, row) => {
    const suffix = row.idempotencyKey.slice(baseKey.length);
    const n = suffix === "" ? 0 : Number(suffix.slice(2));
    return Number.isSafeInteger(n) ? Math.max(next, n + 1) : next;
  }, 0);
  const emailKey = reminderEmailKey(baseKey, attempt);
  const token = derivePublicToken(config.publicLinkSecret, {
    userId: facture.userId,
    docType: "facture",
    docId: facture.id,
    idempotencyKey: emailKey,
  });
  const publicUrl = publicDocumentUrl(config.frontendUrl, token);


  // 6. Construction (déterministe) + envoi via l'identité commerciale existante.
  const identity = resolveCommercialEmailIdentity(user ?? {});
  const { subject, text } = buildReminderEmail(tone, {
    senderName: identity.senderName,
    clientName: facture.client?.name || "",
    // Une relance ne vise qu'une facture émise : elle a toujours un numéro.
    number: facture.number ?? "",
    amountLabel: formatMoney(outstandingCts, facture.currency || user?.defaultCurrency),
    dueDateLabel: formatDate(facture.dueDate),
    daysOverdue,
    publicUrl,
  });

  let result: Awaited<ReturnType<typeof sendDocumentEmail>>;
  try {
    result = await sendDocumentEmail(prisma, facture.userId, mailer, {
      docType: "facture",
      doc: { id: facture.id, number: facture.number ?? "", amountCts: facture.amountCts, currency: facture.currency },
      emitter: user ?? {},
      client: facture.client ?? {},
      body: { to, subject, message: text, ccSelf: false },
      idempotencyKey: emailKey,
      reminderLease: lease,
      publicUrl: null,
      publicAccess: { tokenHash: hashPublicToken(token) },
    });
  } catch (error) {
    // Une erreur de journalisation peut survenir après acceptation.
    const persisted = await prisma.emailMessage.findUnique({
      where: { userId_idempotencyKey: { userId: facture.userId, idempotencyKey: emailKey } },
    });
    if (persisted?.status === "sent" || persisted?.status === "sending") throw error;
    const message = error instanceof Error ? error.message : "Envoi de la relance impossible.";
    await markReminderFailed(prisma, lease, message, true);
    return { status: "failed", reason: message };
  }

  if (!result.sent) {
    const uncertain = UNCERTAIN_EMAIL_STATUSES.has(result.record.status);
    await markReminderFailed(prisma, lease, result.record.error || "Envoi de la relance impossible.", !uncertain);
    return { status: "failed", reason: uncertain ? "résultat provider inconnu" : "provider email" };
  }

  // 7. Succès réel : `sent` + REMINDER_SENT dans une transaction. Si elle
  // échoue, l'erreur remonte et la ligne reste « pending » : à la reprise, le
  // rapprochement (étape 2) la marque `sent` sans renvoyer d'email.
  await markReminderSent(prisma, { lease, facture, stage, email: result.record, sentAt: now, countAttempt: true });
  return { status: "sent" };
}

// Une facture payée ou passée au palier suivant quitte la sélection des
// envois. Réparer séparément les confirmations, sans appeler le fournisseur.
export async function reconcileDeliveredReminders(prisma: PrismaClient, now = new Date(), userId?: string) {
  let afterId = "";
  let repaired = 0;
  for (;;) {
    const rows = await prisma.reminder.findMany({
      where: {
        id: { gt: afterId }, userId,
        OR: [{ status: "failed" }, { status: "pending", updatedAt: { lt: new Date(now.getTime() - STALE_PENDING_MS) } }],
        facture: { emailMessages: { some: { status: "sent", idempotencyKey: { startsWith: "reminder:" } } } },
      },
      select: { id: true, stage: true, factureId: true, userId: true, updatedAt: true, status: true, attempts: true },
      orderBy: { id: "asc" },
      take: REMINDER_SCAN_PAGE_SIZE,
    });
    for (const row of rows) {
      const base = reminderBaseKey(row.factureId, row.stage);
      const email = await prisma.emailMessage.findFirst({
        where: {
          userId: row.userId, factureId: row.factureId, status: "sent",
          OR: [{ idempotencyKey: base }, { idempotencyKey: { startsWith: `${base}:a` } }],
        },
        select: { id: true, providerId: true, lastAttemptAt: true, updatedAt: true },
      });
      if (!email) continue;
      const changed = await markReminderSent(prisma, {
        lease: { id: row.id, updatedAt: row.updatedAt, status: row.status }, countAttempt: row.attempts === 0, facture: { id: row.factureId, userId: row.userId }, stage: row.stage,
        email, sentAt: email.lastAttemptAt ?? email.updatedAt,
      });
      if (changed) repaired++;
    }
    if (rows.length < REMINDER_SCAN_PAGE_SIZE) return repaired;
    afterId = rows[rows.length - 1].id;
  }
}

export type ProcessResult = { evaluated: number; sent: number; skipped: number; failed: number };

// Parcourt les factures éligibles (tenants ayant activé les relances) page par
// page (curseur sur id, ordre stable) et exécute la relance due le cas échéant.
// Déterministe et rejouable ; une erreur sur une facture n'interrompt pas la
// passe (elle est comptée en échec et retentée à la passe suivante).
export async function processDueReminders(
  prisma: any,
  mailer: Mailer,
  opts: { now?: Date; policy?: ReminderStageConfig[]; pageSize?: number; log?: { error: (obj: unknown, msg?: string) => void } } = {},
): Promise<ProcessResult> {
  const now = opts.now ?? new Date();
  const policy = opts.policy ?? DEFAULT_REMINDER_POLICY;
  const pageSize = Math.max(1, Math.floor(opts.pageSize ?? REMINDER_SCAN_PAGE_SIZE));

  const result: ProcessResult = { evaluated: 0, sent: 0, skipped: 0, failed: 0 };
  let cursor: string | null = null;
  for (;;) {
    const page: any[] = await prisma.facture.findMany({
      where: {
        ...(cursor ? { id: { gt: cursor } } : {}),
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
      orderBy: { id: "asc" },
      take: pageSize,
    });

    for (const facture of page) {
      result.evaluated += 1;
      const sentStages = facture.reminders.filter((r: any) => r.status === "sent").map((r: any) => r.stage);
      const evaluation = evaluateReminder({ status: facture.status, dueDate: facture.dueDate, now, sentStages, policy });
      if (!evaluation.eligible) {
        result.skipped += 1;
        continue;
      }
      try {
        const outcome = await executeReminder(prisma, mailer, {
          facture,
          user: facture.user,
          stage: evaluation.stage,
          tone: evaluation.tone,
          daysOverdue: evaluation.daysOverdue,
          now,
        });
        result[outcome.status] += 1;
      } catch (error) {
        result.failed += 1;
        opts.log?.error({ err: error, factureId: facture.id, stage: evaluation.stage }, "Relances : échec d'exécution");
      }
    }

    if (page.length < pageSize) break;
    cursor = page[page.length - 1].id;
  }
  return result;
}
