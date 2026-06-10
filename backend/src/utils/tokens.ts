import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export type AuthTokenType = "verify_email" | "reset_password";

export function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function newRawToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

// Cree un token a usage unique ; les tokens precedents du meme type sont invalides.
export async function createAuthToken(prisma: PrismaClient, userId: string, type: AuthTokenType, ttlMs: number) {
  const raw = newRawToken();
  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, type, usedAt: null } }),
    prisma.authToken.create({
      data: { userId, type, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + ttlMs) },
    }),
  ]);
  return raw;
}

export async function consumeAuthToken(prisma: PrismaClient, type: AuthTokenType, raw: string) {
  const token = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.type !== type || token.usedAt || token.expiresAt < new Date()) return null;
  await prisma.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
  return token;
}

type ShareDelegate = {
  update: (args: { where: { id: string }; data: { shareToken: string } }) => Promise<unknown>;
};

// Garantit qu'un document a un token de partage public et le retourne.
export async function ensureShareToken(delegate: ShareDelegate, doc: { id: string; shareToken: string | null }) {
  if (doc.shareToken) return doc.shareToken;
  const token = newRawToken(24);
  await delegate.update({ where: { id: doc.id }, data: { shareToken: token } });
  return token;
}

export function shareUrl(appBaseUrl: string, token: string) {
  return `${appBaseUrl}/?doc=${token}`;
}
