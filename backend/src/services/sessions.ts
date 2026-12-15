import { createHash, randomBytes } from "node:crypto";
import { config } from "../config.js";

// Sessions opaques stockées en base (hash SHA-256 uniquement). Contrairement
// au JWT qu'elles remplacent : révocables (logout, suspension, reset de mot
// de passe) et sans secret de signature à protéger/faire tourner.

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Deux échéances (audit de décembre 2026, SEC-05) : l'inactivité, que chaque
// usage repousse, et l'âge de la session, que rien ne repousse. Un cookie
// volé ne vaut donc jamais plus longtemps que la durée maximale, même si le
// voleur s'en sert tous les jours.
export function sessionDeadline(createdAt: Date, now: number = Date.now()) {
  return new Date(Math.min(now + config.sessionTtlSeconds * 1000, sessionMaxAgeEnd(createdAt)));
}

export function sessionMaxAgeEnd(createdAt: Date) {
  return createdAt.getTime() + config.sessionMaxAgeSeconds * 1000;
}

type RequestMeta = { ip?: string; headers?: Record<string, unknown> };

export async function createSession(prisma: any, userId: string, request?: RequestMeta) {
  // Ménage opportuniste : les sessions mortes de cet utilisateur sont
  // purgées à chaque nouvelle connexion, pas besoin de tâche planifiée.
  await prisma.session.deleteMany({
    where: {
      userId,
      OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }],
    },
  });

  const token = randomBytes(32).toString("base64url");
  const userAgent = typeof request?.headers?.["user-agent"] === "string"
    ? (request.headers["user-agent"] as string).slice(0, 255)
    : null;

  await prisma.session.create({
    data: {
      tokenHash: hashSessionToken(token),
      userId,
      expiresAt: sessionDeadline(new Date()),
      ip: request?.ip ?? null,
      userAgent,
    },
  });

  return token;
}

export async function revokeSessionByToken(prisma: any, token: string) {
  await prisma.session.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

// Prisma call non exécuté : à inclure dans un $transaction (utilisé par le
// reset de mot de passe pour déconnecter tous les appareils atomiquement).
export function revokeAllUserSessionsOp(prisma: any, userId: string) {
  return prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
