import * as Sentry from "@sentry/node";

// Sentry est activé uniquement quand SENTRY_DSN est défini : en local et en CI,
// tout est no-op. init() doit être appelé avant la construction de l'app.
const dsn = process.env.SENTRY_DSN ?? "";

export const sentryEnabled = Boolean(dsn);

type SentryEventLike = {
  request?: {
    url?: unknown;
    data?: unknown;
    cookies?: unknown;
    query_string?: unknown;
    headers?: Record<string, unknown>;
  };
};

export function sanitizeSentryEvent<T extends SentryEventLike>(event: T): T {
  if (!event.request) return event;
  // L'URL et sa query peuvent contenir un token de document public.
  delete event.request.url;
  delete event.request.data;
  delete event.request.cookies;
  delete event.request.query_string;
  if (event.request.headers) {
    for (const key of Object.keys(event.request.headers)) {
      if (["authorization", "cookie", "set-cookie"].includes(key.toLowerCase())) delete event.request.headers[key];
    }
  }
  return event;
}

export function initSentry() {
  if (!sentryEnabled) return;
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? "development",
    release: process.env.APP_VERSION || undefined,
    sendDefaultPii: false,
    beforeSend: sanitizeSentryEvent,
    // Pas de tracing pour l'instant : on veut les erreurs, pas la facture APM.
    tracesSampleRate: 0,
  });
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (!sentryEnabled) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}
