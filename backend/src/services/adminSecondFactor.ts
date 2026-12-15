import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import {
  hashRecoveryCode, isRecoveryCodeShape, matchTotp, newRecoveryCodes, newTotpSecret, otpauthUri,
} from "../domain/totp.js";

// Second facteur de l'administration (audit de décembre 2026, SEC-09).
//
// Le mot de passe (ou Google) ouvre le compte ; l'administration demande en
// plus un code d'une application d'authentification. Le code est validé pour
// une session et pour douze heures : une session volée ou un mot de passe
// connu ne suffisent pas à lire la liste des comptes ni à en suspendre un.
//
// Règles :
// - première configuration protégée par le mot de passe du compte ;
// - secret chiffré en base (clé dérivée du secret du serveur) ;
// - un code ne sert qu'une fois (dernier pas de temps accepté mémorisé) ;
// - cinq codes faux ferment la saisie pendant une heure ;
// - dix codes de secours à usage unique, gardés sous forme d'empreinte.

export const ADMIN_STEP_UP_MS = 12 * 60 * 60 * 1000;
export const SECOND_FACTOR_MAX_FAILURES = 5;
export const SECOND_FACTOR_LOCK_MS = 60 * 60 * 1000;
const ISSUER = "OtaBill administration";

type Db = PrismaClient | Prisma.TransactionClient;

const secretKey = () => Buffer.from(hkdfSync("sha256", config.publicLinkSecret, "otabill-admin-second-factor", "totp-secret", 32));

export function sealSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}

export function openSecret(sealed: string): string | null {
  try {
    const [iv, tag, body] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    // Secret du serveur changé depuis la configuration : à refaire.
    return null;
  }
}

export type SecondFactorState = {
  required: boolean;
  enrolled: boolean;
  verified: boolean;
  verifiedUntil: Date | null;
  recoveryCodesLeft: number;
};

export function stepUpEnd(adminVerifiedAt: Date | null | undefined): number {
  return adminVerifiedAt ? adminVerifiedAt.getTime() + ADMIN_STEP_UP_MS : 0;
}

export async function secondFactorState(db: Db, userId: string, sessionId: string | undefined, now = Date.now()): Promise<SecondFactorState> {
  if (!config.adminSecondFactorRequired) {
    return { required: false, enrolled: false, verified: true, verifiedUntil: null, recoveryCodesLeft: 0 };
  }
  const [factor, session] = await Promise.all([
    db.adminSecondFactor.findUnique({ where: { userId }, select: { enabledAt: true, recoveryHashes: true } }),
    sessionId ? db.session.findUnique({ where: { id: sessionId }, select: { userId: true, adminVerifiedAt: true } }) : null,
  ]);
  const enrolled = Boolean(factor?.enabledAt);
  const end = session?.userId === userId ? stepUpEnd(session.adminVerifiedAt) : 0;
  // Une validation plus ancienne que la configuration actuelle ne compte pas.
  const fresh = enrolled && end > now && (session?.adminVerifiedAt?.getTime() ?? 0) >= (factor?.enabledAt?.getTime() ?? 0);
  return {
    required: true,
    enrolled,
    verified: fresh,
    verifiedUntil: fresh ? new Date(end) : null,
    recoveryCodesLeft: enrolled ? factor!.recoveryHashes.length : 0,
  };
}

// Première étape : un secret en attente, tant que le premier code n'est pas validé.
export async function startSecondFactorSetup(db: Db, user: { id: string; email: string }) {
  const existing = await db.adminSecondFactor.findUnique({ where: { userId: user.id }, select: { enabledAt: true } });
  if (existing?.enabledAt) return null;
  const secret = newTotpSecret();
  const data = { secretCipher: sealSecret(secret), enabledAt: null, lastStep: null, recoveryHashes: [], failedCount: 0, lockedUntil: null };
  await db.adminSecondFactor.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  return { secret, otpauthUri: otpauthUri(secret, user.email, ISSUER) };
}

export type CodeOutcome =
  | { ok: true; method: "totp" | "recovery"; recoveryCodes?: string[]; recoveryCodesLeft: number }
  | { ok: false; reason: "not_configured" | "locked" | "invalid"; lockedUntil?: Date; justLocked?: boolean };

async function recordFailure(db: Db, userId: string, now: number): Promise<CodeOutcome> {
  const row = await db.adminSecondFactor.update({ where: { userId }, data: { failedCount: { increment: 1 } }, select: { failedCount: true } });
  if (row.failedCount < SECOND_FACTOR_MAX_FAILURES) return { ok: false, reason: "invalid" };
  const lockedUntil = new Date(now + SECOND_FACTOR_LOCK_MS);
  await db.adminSecondFactor.update({ where: { userId }, data: { failedCount: 0, lockedUntil } });
  return { ok: false, reason: "locked", lockedUntil, justLocked: true };
}

// Valide un code et marque la session. `enable` : premier code d'une
// configuration en attente, qui l'active et crée les codes de secours.
export async function submitSecondFactorCode(
  db: Db,
  input: { userId: string; sessionId: string; code: string; mode: "enable" | "verify"; now?: number },
): Promise<CodeOutcome> {
  const now = input.now ?? Date.now();
  const factor = await db.adminSecondFactor.findUnique({ where: { userId: input.userId } });
  if (!factor || (input.mode === "verify") !== Boolean(factor.enabledAt)) return { ok: false, reason: "not_configured" };
  if (factor.lockedUntil && factor.lockedUntil.getTime() > now) return { ok: false, reason: "locked", lockedUntil: factor.lockedUntil };
  const secret = openSecret(factor.secretCipher);
  if (!secret) return { ok: false, reason: "not_configured" };

  const verifiedAt = new Date(now);
  const markSession = () => db.session.updateMany({ where: { id: input.sessionId, userId: input.userId }, data: { adminVerifiedAt: verifiedAt } });

  const step = matchTotp(secret, input.code, now, factor.lastStep);
  if (step !== null) {
    // Le pas est pris sous condition : deux requêtes avec le même code n'en valident qu'une.
    const taken = await db.adminSecondFactor.updateMany({
      where: { userId: input.userId, OR: [{ lastStep: null }, { lastStep: { lt: step } }] },
      data: { lastStep: step, failedCount: 0, lockedUntil: null },
    });
    if (taken.count !== 1) return recordFailure(db, input.userId, now);
    if (input.mode === "enable") {
      const recoveryCodes = newRecoveryCodes();
      await db.adminSecondFactor.update({
        where: { userId: input.userId },
        data: { enabledAt: verifiedAt, recoveryHashes: recoveryCodes.map(hashRecoveryCode) },
      });
      await markSession();
      return { ok: true, method: "totp", recoveryCodes, recoveryCodesLeft: recoveryCodes.length };
    }
    await markSession();
    return { ok: true, method: "totp", recoveryCodesLeft: factor.recoveryHashes.length };
  }

  if (input.mode === "verify" && isRecoveryCodeShape(input.code)) {
    const hash = hashRecoveryCode(input.code);
    if (factor.recoveryHashes.includes(hash)) {
      const left = factor.recoveryHashes.filter((entry) => entry !== hash);
      // Retiré sous condition : un code de secours ne sert qu'une fois.
      const used = await db.adminSecondFactor.updateMany({
        where: { userId: input.userId, recoveryHashes: { has: hash } },
        data: { recoveryHashes: left, failedCount: 0, lockedUntil: null },
      });
      if (used.count === 1) {
        await markSession();
        return { ok: true, method: "recovery", recoveryCodesLeft: left.length };
      }
    }
  }
  return recordFailure(db, input.userId, now);
}

// Retire le second facteur : les validations en cours tombent avec lui.
export async function removeSecondFactor(db: Db, userId: string) {
  await db.adminSecondFactor.deleteMany({ where: { userId } });
  await db.session.updateMany({ where: { userId, adminVerifiedAt: { not: null } }, data: { adminVerifiedAt: null } });
}
