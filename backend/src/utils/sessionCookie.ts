import { config } from "../config.js";

export const SESSION_COOKIE_NAME = "otabill_session";
const SESSION_TTL_SECONDS = config.sessionTtlSeconds;

function secureCookiePart() {
  return config.nodeEnv === "production" ? "; Secure" : "";
}

export function createSessionCookie(token: string) {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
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
