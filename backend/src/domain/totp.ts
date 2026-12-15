import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Codes à usage unique fondés sur l'heure (TOTP, RFC 6238) pour le second
// facteur de l'administration : SHA-1, 6 chiffres, pas de 30 secondes. Ce
// sont les réglages que toutes les applications d'authentification
// comprennent sans configuration.

export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
// Un pas avant et un pas après : tolère une horloge décalée de 30 secondes.
const TOTP_WINDOW = 1;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(data: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error("invalid base32");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// 160 bits, la taille recommandée pour SHA-1.
export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export const totpStep = (nowMs: number) => Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

const sameText = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Le pas de temps du code présenté, ou null. Un pas déjà accepté (`lastStep`)
// ou plus ancien est refusé : un code vu par-dessus l'épaule ne resservira pas.
export function matchTotp(secret: string, code: string, nowMs: number, lastStep: number | null = null): number | null {
  const digits = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(digits)) return null;
  const current = totpStep(nowMs);
  let matched: number | null = null;
  for (let step = current - TOTP_WINDOW; step <= current + TOTP_WINDOW; step += 1) {
    // Toutes les comparaisons sont faites, quelle que soit celle qui réussit.
    if (sameText(totpCode(secret, step), digits) && (lastStep === null || step > lastStep) && matched === null) matched = step;
  }
  return matched;
}

// Adresse lue par les applications d'authentification (lien ou code QR).
export function otpauthUri(secret: string, account: string, issuer: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
}

// Codes de secours : 50 bits chacun, écrits « ABCDE-FGHIJ ». Seule leur
// empreinte est gardée ; un code sert une fois.
export const RECOVERY_CODE_COUNT = 10;

export function newRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const raw = base32Encode(randomBytes(7)).slice(0, 10);
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
}

export const normalizeRecoveryCode = (code: string) => code.toUpperCase().replace(/[^A-Z2-7]/g, "");

export function isRecoveryCodeShape(code: string): boolean {
  return normalizeRecoveryCode(code).length === 10 && !/^\d{6}$/.test(code.replace(/\s/g, ""));
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(`otabill-admin-recovery:${normalizeRecoveryCode(code)}`).digest("hex");
}
