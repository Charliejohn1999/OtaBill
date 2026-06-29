import { createPublicKey, createVerify } from "node:crypto";
import { config } from "../config.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
const CLOCK_SKEW_SECONDS = 60;

type Fetcher = typeof fetch;

type GoogleTokenResponse = {
  id_token?: string;
  access_token?: string;
  expires_in?: number;
  token_type?: string;
};

type GoogleJwk = {
  kid?: string;
  alg?: string;
  kty?: string;
  use?: string;
  n?: string;
  e?: string;
};

export type GoogleProfile = {
  providerUserId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
};

export class GoogleOAuthConfigError extends Error {
  constructor(message = "Google OAuth is not configured") {
    super(message);
    this.name = "GoogleOAuthConfigError";
  }
}

export class GoogleOAuthError extends Error {
  constructor(message = "Google OAuth failed") {
    super(message);
    this.name = "GoogleOAuthError";
  }
}

function requiredConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? config.googleClientId;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? config.googleClientSecret;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? config.googleRedirectUri;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new GoogleOAuthConfigError();
  }
  return { clientId, clientSecret, redirectUri };
}

function parseJsonObject(value: string) {
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new GoogleOAuthError("Invalid Google token payload");
  return parsed as Record<string, unknown>;
}

function base64UrlJson(segment: string) {
  return parseJsonObject(Buffer.from(segment, "base64url").toString("utf8"));
}

function stringClaim(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function booleanClaim(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value === "true";
  return false;
}

function numberClaim(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function safeProfileFromPayload(payload: Record<string, unknown>, clientId: string): GoogleProfile {
  const now = Math.floor(Date.now() / 1000);
  const issuer = stringClaim(payload, "iss");
  const audience = payload.aud;
  const expiresAt = numberClaim(payload, "exp");
  const notBefore = numberClaim(payload, "nbf");
  const providerUserId = stringClaim(payload, "sub");
  const email = stringClaim(payload, "email").toLowerCase();
  const emailVerified = booleanClaim(payload, "email_verified");
  const name = stringClaim(payload, "name") || email.split("@")[0] || "Utilisateur Google";
  const picture = stringClaim(payload, "picture");

  const validAudience = Array.isArray(audience) ? audience.includes(clientId) : audience === clientId;
  if (!GOOGLE_ISSUERS.has(issuer)) throw new GoogleOAuthError("Invalid Google issuer");
  if (!validAudience) throw new GoogleOAuthError("Invalid Google audience");
  if (!providerUserId || !email) throw new GoogleOAuthError("Missing Google identity claims");
  if (expiresAt <= now - CLOCK_SKEW_SECONDS) throw new GoogleOAuthError("Expired Google id token");
  if (notBefore && notBefore > now + CLOCK_SKEW_SECONDS) throw new GoogleOAuthError("Google id token not active yet");

  return { providerUserId, email, emailVerified, name, ...(picture && { picture }) };
}

async function fetchJson(fetcher: Fetcher, url: string, options: RequestInit) {
  const response = await fetcher(url, options);
  if (!response.ok) throw new GoogleOAuthError("Google endpoint returned an error");
  return response.json() as Promise<unknown>;
}

export function buildGoogleAuthorizationUrl(state: string) {
  const { clientId, redirectUri } = requiredConfig();
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export async function verifyGoogleIdToken(idToken: string, fetcher: Fetcher = fetch): Promise<GoogleProfile> {
  const { clientId } = requiredConfig();
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleOAuthError("Invalid Google id token");

  const header = base64UrlJson(parts[0]);
  const payload = base64UrlJson(parts[1]);
  const kid = stringClaim(header, "kid");
  const alg = stringClaim(header, "alg");
  if (!kid || alg !== "RS256") throw new GoogleOAuthError("Unsupported Google id token");

  const jwks = await fetchJson(fetcher, GOOGLE_JWKS_URL, { method: "GET" });
  const keys = Array.isArray((jwks as Record<string, unknown>).keys) ? (jwks as Record<string, unknown>).keys as GoogleJwk[] : [];
  const jwk = keys.find((key) => key.kid === kid);
  if (!jwk) throw new GoogleOAuthError("Google signing key not found");

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const valid = verifier.verify(publicKey, parts[2], "base64url");
  if (!valid) throw new GoogleOAuthError("Invalid Google id token signature");

  return safeProfileFromPayload(payload, clientId);
}

export class GoogleOAuthService {
  constructor(private readonly fetcher: Fetcher = fetch) {}

  authorizationUrl(state: string) {
    return buildGoogleAuthorizationUrl(state);
  }

  async profileFromCode(code: string) {
    const { clientId, clientSecret, redirectUri } = requiredConfig();
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    });
    const tokenResponse = await fetchJson(this.fetcher, GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    }) as GoogleTokenResponse;

    if (!tokenResponse.id_token) throw new GoogleOAuthError("Google did not return an id token");
    return verifyGoogleIdToken(tokenResponse.id_token, this.fetcher);
  }
}
