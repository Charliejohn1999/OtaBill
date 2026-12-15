import { config } from "../config.js";

export const SESSION_COOKIE_NAME = "otabill_session";
// Durée d'un cookie neuf : la plus courte des deux échéances de la session.
const SESSION_TTL_SECONDS = Math.min(config.sessionTtlSeconds, config.sessionMaxAgeSeconds);

function secureCookiePart() {
  return config.nodeEnv === "production" ? "; Secure" : "";
}

// `maxAgeSeconds` : ce qu'il reste à vivre à la session quand elle est
// renouvelée ; le navigateur n'a pas à garder le cookie plus longtemps.
export function createSessionCookie(token: string, maxAgeSeconds: number = SESSION_TTL_SECONDS) {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(1, Math.floor(maxAgeSeconds))}`,
  ].join("; ") + secureCookiePart();
}

export function clearSessionCookie() {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ].join("; ") + secureCookiePart();
}

export function readSessionCookie(cookieHeader: string | undefined) {
  if (!cookieHeader) return null;

  for (const item of cookieHeader.split(";")) {
    const [rawName, ...rawValue] = item.trim().split("=");
    if (rawName !== SESSION_COOKIE_NAME) continue;

    try {
      return decodeURIComponent(rawValue.join("="));
    } catch {
      return null;
    }
  }

  return null;
}
