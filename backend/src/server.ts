import { initSentry } from "./utils/sentry.js";

// Sentry doit être initialisé avant la construction de l'app pour
// instrumenter http/fastify.
initSentry();

const { buildApp } = await import("./app.js");
const { config } = await import("./config.js");

const app = buildApp();

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
