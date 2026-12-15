import type { FastifyBaseLogger } from "fastify";
import { backupAlertEmail, backupRecoveredEmail, isConfigurationProblem } from "../domain/backupAlertEmails.js";
import { readBackupStatus, type BackupProblem, type BackupStatus, type BackupWatchOptions } from "./backupStatus.js";
import type { Mailer } from "./mailer.js";

// Alerte des administrateurs quand une sauvegarde ne suit plus (audit de
// décembre 2026, INF-02). Appelée à chaque passage du ménage périodique.
//
// Règles :
// - un problème doit durer deux heures avant le premier message, pour ne pas
//   écrire pendant un déploiement ou un redémarrage ;
// - le message repart dès qu'un problème s'ajoute, sinon chaque jour (panne)
//   ou chaque semaine (copie hors site jamais configurée, ou en clair) ;
// - un message de fin part quand tout est rentré dans l'ordre.
// L'état vit en base (`OpsAlertState`) : un redémarrage ne fait pas repartir
// le message, et deux instances ne l'envoient pas deux fois.

export const BACKUP_ALERT_KEY = "backups";
const HOUR_MS = 60 * 60 * 1000;
export const BACKUP_ALERT_GRACE_MS = 2 * HOUR_MS;
export const BACKUP_ALERT_DAILY_MS = 24 * HOUR_MS;
export const BACKUP_ALERT_WEEKLY_MS = 7 * 24 * HOUR_MS;

export type BackupWatchOutcome = "off" | "ok" | "waiting" | "quiet" | "alerted" | "recovered";

type AlertRow = { key: string; signature: string; since: Date | null; sentSignature: string; lastSentAt: Date | null };

function lastSuccess(status: BackupStatus) {
  const at = (key: string) => status.checks.find((check) => check.key === key)?.at ?? null;
  return { local: at("local"), offsite: at("offsite"), restore: at("restore") };
}

async function adminAddresses(prisma: any): Promise<string[]> {
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { email: true } });
  return admins.map((admin: { email: string }) => admin.email).filter(Boolean);
}

async function sendToAdmins(prisma: any, mailer: Mailer, mail: { subject: string; text: string }, log?: FastifyBaseLogger) {
  const addresses = await adminAddresses(prisma);
  if (addresses.length === 0) log?.warn("Backup alert has no administrator to write to");
  for (const to of addresses) {
    try {
      await mailer.send({ to, ...mail });
    } catch (error) {
      log?.warn({ err: error instanceof Error ? error.message : "unknown" }, "Backup alert email failed");
    }
  }
}

export async function runBackupWatch(
  prisma: any,
  mailer: Mailer,
  options: BackupWatchOptions,
  now: Date = new Date(),
  log?: FastifyBaseLogger,
): Promise<BackupWatchOutcome> {
  const status = await readBackupStatus(options, now);
  if (!status.monitored) return "off";

  const problems = [...status.problems].sort();
  const signature = problems.join(",");
  const row: AlertRow | null = await prisma.opsAlertState.findUnique({ where: { key: BACKUP_ALERT_KEY } });

  if (problems.length === 0) {
    if (!row || (!row.signature && !row.sentSignature && !row.since)) return "ok";
    // La ligne n'est remise à zéro que par l'instance qui la trouve encore
    // dans l'état lu : c'est elle seule qui écrit le message de fin.
    const cleared = await prisma.opsAlertState.updateMany({
      where: { key: BACKUP_ALERT_KEY, sentSignature: row.sentSignature, signature: row.signature },
      data: { signature: "", since: null, sentSignature: "", lastSentAt: null },
    });
    if (cleared.count === 1 && row.sentSignature) {
      await sendToAdmins(prisma, mailer, backupRecoveredEmail(now), log);
      return "recovered";
    }
    return "ok";
  }

  const since = row?.since ?? now;
  if (!row) {
    await prisma.opsAlertState.upsert({
      where: { key: BACKUP_ALERT_KEY },
      create: { key: BACKUP_ALERT_KEY, signature, since },
      update: {},
    });
  } else if (row.signature !== signature || !row.since) {
    await prisma.opsAlertState.updateMany({ where: { key: BACKUP_ALERT_KEY }, data: { signature, since } });
  }
  if (now.getTime() - since.getTime() < BACKUP_ALERT_GRACE_MS) return "waiting";

  const alreadySent = new Set((row?.sentSignature ?? "").split(",").filter(Boolean));
  const grew = problems.some((problem) => !alreadySent.has(problem));
  const repeatMs = problems.every((problem) => isConfigurationProblem(problem as BackupProblem)) ? BACKUP_ALERT_WEEKLY_MS : BACKUP_ALERT_DAILY_MS;
  const lastSentAt = row?.lastSentAt ?? null;
  const due = grew || !lastSentAt || now.getTime() - lastSentAt.getTime() >= repeatMs;
  if (!due) return "quiet";

  const claimed = await prisma.opsAlertState.updateMany({
    where: { key: BACKUP_ALERT_KEY, lastSentAt, sentSignature: row?.sentSignature ?? "" },
    data: { lastSentAt: now, sentSignature: signature },
  });
  if (claimed.count !== 1) return "quiet";
  await sendToAdmins(prisma, mailer, backupAlertEmail({ problems: problems as BackupProblem[], lastSuccess: lastSuccess(status) }, now), log);
  return "alerted";
}
