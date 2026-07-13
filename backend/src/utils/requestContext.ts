import { randomUUID } from "node:crypto";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { captureException } from "./sentry.js";

const REQUEST_ID_HEADER = "x-request-id";
const PUBLIC_REQUEST_ID_HEADER = "X-Request-Id";

export function buildLoggerOptions(nodeEnv: string) {
  if (nodeEnv === "test") return false;

  return {
    // Le logger Fastify reçoit l'URL avant le matching de route. Ne jamais la
    // sérialiser : elle peut contenir IDs, recherches ou tokens publics.
    serializers: {
      req(request: { method?: unknown }) {
        return { method: typeof request.method === "string" ? request.method : "UNKNOWN" };
      },
    },
    redact: {
      censor: "[redacted]",
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "request.headers.authorization",
        "request.headers.cookie",
        "headers.authorization",
        "headers.cookie",
        "body.password",
        "password",
      ],
    },
  };
}

export function requestIdFromHeader(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;

  const requestId = raw.trim();
  if (!requestId || requestId.length > 128) return null;
  if (!/^[A-Za-z0-9._:-]+$/.test(requestId)) return null;

  return requestId;
}

export function requestIdFromRequest(request: { headers: Record<string, string | string[] | undefined> }) {
  return requestIdFromHeader(request.headers[REQUEST_ID_HEADER]) ?? randomUUID();
}

export async function setRequestIdHeader(request: FastifyRequest, reply: FastifyReply) {
  reply.header(PUBLIC_REQUEST_ID_HEADER, request.id);
}

function errorStatusCode(error: FastifyError) {
  const statusCode = Number(error.statusCode ?? 500);
  return Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
}

function publicErrorMessage(error: FastifyError, statusCode: number) {
  if (statusCode >= 500) return "Erreur interne.";
  return error.message || "Requete invalide.";
}

export function handleRequestError(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const statusCode = errorStatusCode(error);
  const logPayload = { err: error, requestId: request.id, statusCode };

  if (statusCode >= 500) {
    request.log.error(logPayload, "Unhandled request error");
    captureException(error, {
      requestId: request.id,
      method: request.method,
      route: request.routeOptions?.url || "unmatched",
    });
  } else {
    request.log.warn(logPayload, "Request failed");
  }

  return reply.code(statusCode).send({
    error: publicErrorMessage(error, statusCode),
    requestId: request.id,
  });
}
