import * as Sentry from "@sentry/node";

// Sentry est activé uniquement quand SENTRY_DSN est défini : en local et en CI,
// tout est no-op. init() doit être appelé avant la construction de l'app.
const dsn = process.env.SENTRY_DSN ?? "";

export const sentryEnabled = Boolean(dsn);

export function initSentry() {
  if (!sentryEnabled) return;
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? "development",
    // Pas de tracing pour l'instant : on veut les erreurs, pas la facture APM.
    tracesSampleRate: 0,
  });
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (!sentryEnabled) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}
