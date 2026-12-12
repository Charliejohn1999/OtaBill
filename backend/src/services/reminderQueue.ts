import { PgBoss } from "pg-boss";
import { config } from "../config.js";
import { createMailer } from "./mailer.js";
import { processDueReminders, reconcileDeliveredReminders } from "../domain/reminders.js";

// File de relances via pg-boss (Postgres déjà présent — pas d'infra distribuée
// supplémentaire). Un job récurrent balaie les factures échues et délègue au
// moteur déterministe `processDueReminders`. L'idempotence métier (unicité
// Reminder(factureId, stage) + événement dédupliqué) reste la protection contre
// les doublons ; pg-boss n'apporte que la planification, le retry et le backoff.

const QUEUE = "reminders-scan";

let boss: PgBoss | null = null;

export async function startReminderQueue(prisma: any, log: any): Promise<PgBoss | null> {
  if (!config.remindersWorkerEnabled) {
    log.info("Relances : worker désactivé (REMINDERS_WORKER_ENABLED != 1)");
    return null;
  }
  if (!config.databaseUrl) {
    log.warn("Relances : DATABASE_URL absent, worker non démarré");
    return null;
  }

  boss = new PgBoss({ connectionString: config.databaseUrl, schema: "pgboss" });
  boss.on("error", (error: unknown) => log.error({ err: error }, "pg-boss error"));
  await boss.start();
  await boss.createQueue(QUEUE);

  const mailer = createMailer();
  // pg-boss rejoue les pannes globales. Les erreurs isolées sont journalisées
  // puis réévaluées à la prochaine passe.
  await boss.work(QUEUE, { batchSize: 1 }, async () => {
    const repaired = await reconcileDeliveredReminders(prisma);
    const result = await processDueReminders(prisma, mailer, { log });
    log.info({ ...result, repaired }, "Relances : passe terminée");
  });

  await boss.schedule(QUEUE, config.remindersCron, undefined, {
    retryLimit: 3,
    retryBackoff: true,
  });

  log.info({ cron: config.remindersCron }, "Relances : worker démarré");
  return boss;
}

export async function stopReminderQueue(): Promise<void> {
  if (boss) {
    await boss.stop({ graceful: true });
    boss = null;
  }
}
