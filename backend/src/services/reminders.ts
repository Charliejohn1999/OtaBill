import type { PrismaClient } from "@prisma/client";
import { isMailerConfigured } from "./mailer.js";
import { sendFactureReminder } from "./documentEmail.js";

const PAID_STATUSES = ["payé", "payée", "paye", "réglée", "reglee", "paid"];
const MAX_REMINDERS = 3;
const SWEEP_BATCH = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

// Relance automatique : factures echues, impayees, du compte ayant active autoRemind.
// Premiere relance remindAfterDays apres l'echeance, puis une relance tous les
// remindAfterDays, avec un maximum de MAX_REMINDERS relances par facture.
export async function runReminderSweep(prisma: PrismaClient, log?: any) {
  if (!isMailerConfigured()) return { sent: 0, skipped: 0 };

  const now = new Date();
  const candidates = await prisma.facture.findMany({
    where: {
      dueDate: { lt: now },
      paidAt: null,
      status: { notIn: [...PAID_STATUSES, "brouillon"] },
      reminderCount: { lt: MAX_REMINDERS },
      user: { is: { autoRemind: true } },
      client: { is: { email: { not: null } } },
    },
    include: { client: true, user: true },
    take: SWEEP_BATCH,
    orderBy: { dueDate: "asc" },
  });

  let sent = 0;
  let skipped = 0;

  for (const facture of candidates) {
    const days = Math.max(1, facture.user.remindAfterDays || 7);
    const reference = facture.lastReminderAt || facture.dueDate;
    if (!reference || now.getTime() - reference.getTime() < days * DAY_MS) {
      skipped += 1;
      continue;
    }

    const result = await sendFactureReminder({
      prisma,
      facture,
      client: facture.client,
      user: facture.user,
      kind: "relance_auto",
      log,
    });

    if (result.ok) {
      sent += 1;
      log?.info({ factureId: facture.id, number: facture.number, to: facture.client.email }, "Relance automatique envoyée");
    } else {
      skipped += 1;
      log?.error({ factureId: facture.id, error: result.error }, "Relance automatique en échec");
    }
  }

  return { sent, skipped };
}

const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const SWEEP_INITIAL_DELAY_MS = 30 * 1000;

export function scheduleReminderSweeps(prisma: PrismaClient, log?: any) {
  const run = () => runReminderSweep(prisma, log).catch((err) => log?.error({ err }, "Échec du balayage de relances"));
  const initial = setTimeout(run, SWEEP_INITIAL_DELAY_MS);
  const interval = setInterval(run, SWEEP_INTERVAL_MS);
  initial.unref?.();
  interval.unref?.();
  return () => { clearTimeout(initial); clearInterval(interval); };
}
