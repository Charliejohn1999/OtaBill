import { createHmac, timingSafeEqual } from "node:crypto";

// Comparaison en temps constant de deux chaînes (évite les timing attacks sur
// les jetons de webhook).
export function safeCompare(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

type SvixInput = {
  secret: string; // "whsec_<base64>"
  id: string;
  timestamp: string;
  body: string;
  signatureHeader: string; // "v1,<b64> v1,<b64> …"
  toleranceSeconds?: number;
};

// Vérifie une signature de webhook au format Svix (utilisé par Resend).
// Le contenu signé est `${id}.${timestamp}.${body}`, HMAC-SHA256 avec le secret
// décodé en base64. Tolérance anti-rejeu sur le timestamp.
export function verifySvixSignature(input: SvixInput): boolean {
  const { secret, id, timestamp, body, signatureHeader } = input;
  if (!secret || !id || !timestamp || !signatureHeader) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const tolerance = input.toleranceSeconds ?? 300;
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > tolerance) return false;

  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", secretBytes).update(`${id}.${timestamp}.${body}`).digest();

  return signatureHeader.split(" ").some((part) => {
    const comma = part.indexOf(",");
    const encoded = comma >= 0 ? part.slice(comma + 1) : part;
    if (!encoded) return false;
    const provided = Buffer.from(encoded, "base64");
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
}
