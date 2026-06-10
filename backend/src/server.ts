import { buildApp } from "./app.js";
import { config } from "./config.js";
import { scheduleReminderSweeps } from "./services/reminders.js";

const app = buildApp();

try {
  await app.listen({ host: config.host, port: config.port });
  if (config.remindersEnabled) {
    scheduleReminderSweeps(app.prisma, app.log);
  }
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
