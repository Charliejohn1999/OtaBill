import { createHash } from "node:crypto";

// Frein par adresse e-mail sur la connexion (audit de décembre 2026, SEC-02).
// La limite par adresse IP ne suffit pas : un attaquant qui change d'adresse
// pouvait essayer autant de mots de passe qu'il voulait sur un même compte.
//
// Après FREE_ATTEMPTS échecs d'affilée, chaque nouvel échec verrouille
// l'adresse pour un délai qui double, plafonné à MAX_LOCK_MS. Le verrou porte
// sur le hash de l'adresse, que le compte existe ou non : la réponse ne révèle
// rien. Une connexion réussie efface le compteur ; la réinitialisation du mot
// de passe et la connexion Google ne sont jamais bloquées.

export const FREE_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 15 * 60_000;
// Sans nouvel échec pendant ce délai, le compteur repart de zéro.
const FAILURE_MEMORY_MS = 60 * 60_000;
const CLEANUP_AFTER_MS = 24 * 60 * 60_000;

export function loginThrottleKey(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export function lockDurationMs(failures: number) {
  if (failures < FREE_ATTEMPTS) return 0;
  return Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** (failures - FREE_ATTEMPTS));
}

// Millisecondes restantes avant de pouvoir réessayer (0 = pas de verrou).
export async function loginLockRemainingMs(prisma: any, email: string, now = new Date()): Promise<number> {
  const row = await prisma.loginThrottle.findUnique({ where: { emailHash: loginThrottleKey(email) } });
  if (!row?.lockedUntil) return 0;
  return Math.max(0, row.lockedUntil.getTime() - now.getTime());
}

export async function recordLoginFailure(prisma: any, email: string, now = new Date()): Promise<void> {
  const emailHash = loginThrottleKey(email);
  const existing = await prisma.loginThrottle.findUnique({ where: { emailHash } });
  const remembered = existing && now.getTime() - existing.updatedAt.getTime() < FAILURE_MEMORY_MS;
  const failures = (remembered ? existing.failures : 0) + 1;
  const lockMs = lockDurationMs(failures);
  const lockedUntil = lockMs > 0 ? new Date(now.getTime() + lockMs) : null;
  await prisma.loginThrottle.upsert({
    where: { emailHash },
    create: { emailHash, failures, lockedUntil },
    update: { failures, lockedUntil },
  });
  // Ménage opportuniste : pas de tâche planifiée pour une table aussi petite.
  await prisma.loginThrottle.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - CLEANUP_AFTER_MS) } } });
}

export async function clearLoginFailures(prisma: any, email: string): Promise<void> {
  await prisma.loginThrottle.deleteMany({ where: { emailHash: loginThrottleKey(email) } });
}
