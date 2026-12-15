import { initSentry } from "./utils/sentry.js";

// Sentry doit être initialisé avant la construction de l'app pour
// instrumenter http/fastify.
initSentry();

const { buildApp } = await import("./app.js");
const { config } = await import("./config.js");

const app = buildApp();
const { startReminderQueue, stopReminderQueue } = await import("./services/reminderQueue.js");
const { startMaintenance, stopMaintenance } = await import("./services/maintenance.js");

try {
  await app.listen({ host: config.host, port: config.port });
  // Worker de relances (pg-boss), après que l'app est prête (app.prisma décoré).
  await startReminderQueue((app as any).prisma, app.log);
  // Ménage périodique : conversations supprimées, compteurs périmés.
  startMaintenance((app as any).prisma, app.log);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

// Arrêt gracieux : on ferme la file de jobs puis le serveur.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    app.log.info({ signal }, "Arrêt en cours…");
    try {
      stopMaintenance();
      await stopReminderQueue();
      await app.close();
    } finally {
      process.exit(0);
    }
  });
}
