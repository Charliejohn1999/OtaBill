import type { FastifyBaseLogger } from "fastify";
import { config } from "../config.js";
import { runBackupWatch } from "./backupWatch.js";
import { createMailer, type Mailer } from "./mailer.js";
import { REFRESH_REPLAY_GRACE_MS } from "./oauth.js";

// Ménage périodique de la base (audit de décembre 2026, IA-07 et IA-04).
//
// Certaines lignes n'ont plus de raison d'être passé un délai, et rien ne les
// retirait : une conversation supprimée par l'utilisateur restait en base
// sans limite de durée, masquée seulement ; les sessions, jetons et codes
// périmés n'étaient retirés qu'au hasard d'une connexion ou d'une
// inscription d'application. Chaque tâche est une suppression bornée par une
// date, donc sans risque à rejouer ni à lancer depuis plusieurs instances à
// la fois.

const DAY_MS = 24 * 60 * 60 * 1000;

// Délai annoncé à l'utilisateur quand il supprime une conversation.
export const AI_CONVERSATION_PURGE_DAYS = 30;
// Compteurs d'usage : les fenêtres courtes (connexion MCP) ne servent plus au
// bout de deux jours, les jours et les mois gardent treize mois d'historique.
const SHORT_COUNTER_DAYS = 2;
const COUNTER_DAYS = 400;

// Sessions, liens de vérification et de réinitialisation : une semaine après
// leur fin, le temps de lire un journal qui les cite.
const EXPIRED_AUTH_DAYS = 7;
// Jeton d'application tourné ou périmé, code d'autorisation périmé : un jour.
const EXPIRED_OAUTH_DAYS = 1;
// Autorisation révoquée ou arrivée à son âge maximal, client jamais autorisé.
const REVOKED_GRANT_DAYS = 30;
const STALE_CLIENT_DAYS = 30;

export type MaintenanceReport = {
  conversations: number; usageCounters: number; sessions: number; authTokens: number;
  oauthGrantsExpired: number; oauthRows: number;
};

export async function runMaintenance(prisma: any, now: Date = new Date()): Promise<MaintenanceReport> {
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS);
  // Les messages partent avec leur conversation (suppression en cascade).
  const conversations = await prisma.aiConversation.deleteMany({
    where: { deletedAt: { lt: before(AI_CONVERSATION_PURGE_DAYS) } },
  });
  const shortCounters = await prisma.usageCounter.deleteMany({
    where: { period: { startsWith: "w:" }, updatedAt: { lt: before(SHORT_COUNTER_DAYS) } },
  });
  const oldCounters = await prisma.usageCounter.deleteMany({ where: { updatedAt: { lt: before(COUNTER_DAYS) } } });

  // Sessions mortes (échues ou révoquées) et liens à usage unique périmés.
  const authLimit = before(EXPIRED_AUTH_DAYS);
  const sessions = await prisma.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: authLimit } }, { revokedAt: { lt: authLimit } }, { createdAt: { lt: new Date(authLimit.getTime() - config.sessionMaxAgeSeconds * 1000) } }] },
  });
  const verifications = await prisma.emailVerificationToken.deleteMany({ where: { expiresAt: { lt: authLimit } } });
  const resets = await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: authLimit } } });

  // Applications connectées. Une autorisation qui a atteint son âge maximal
  // est fermée ici, même si l'application ne revient jamais se faire refuser.
  const grantLimit = before(config.oauthGrantMaxAgeDays);
  const expiredGrants = await prisma.oAuthGrant.updateMany({ where: { revokedAt: null, createdAt: { lt: grantLimit } }, data: { revokedAt: now } });
  const oauthLimit = before(EXPIRED_OAUTH_DAYS);
  const tokens = await prisma.oAuthToken.deleteMany({
    where: { OR: [{ refreshExpiresAt: { lt: oauthLimit } }, { rotatedAt: { lt: oauthLimit } }, { grant: { revokedAt: { not: null } } }] },
  });
  // La paire gardée pour le rejeu ne sert que pendant le délai de grâce.
  const sealed = await prisma.oAuthToken.updateMany({
    where: { replayCipher: { not: null }, rotatedAt: { lt: new Date(now.getTime() - 5 * REFRESH_REPLAY_GRACE_MS) } },
    data: { replayCipher: null },
  });
  const codes = await prisma.oAuthAuthorizationCode.deleteMany({ where: { expiresAt: { lt: oauthLimit } } });
  const grants = await prisma.oAuthGrant.deleteMany({ where: { revokedAt: { lt: before(REVOKED_GRANT_DAYS) } } });
  const clients = await prisma.oAuthClient.deleteMany({ where: { createdAt: { lt: before(STALE_CLIENT_DAYS) }, grants: { none: {} }, codes: { none: {} } } });

  return {
    conversations: conversations.count,
    usageCounters: shortCounters.count + oldCounters.count,
    sessions: sessions.count,
    authTokens: verifications.count + resets.count,
    oauthGrantsExpired: expiredGrants.count,
    oauthRows: tokens.count + sealed.count + codes.count + grants.count + clients.count,
  };
}

const FIRST_RUN_MS = 60_000;
const INTERVAL_MS = 60 * 60 * 1000;
let timers: Array<ReturnType<typeof setTimeout>> = [];

// Un passage une minute après le démarrage, puis un par heure. Un échec est
// journalisé et n'arrête rien : le passage suivant reprend le travail.
export function startMaintenance(prisma: any, log: FastifyBaseLogger) {
  stopMaintenance();
  let mailer: Mailer | undefined;
  const run = async () => {
    try {
      const report = await runMaintenance(prisma);
      if (Object.values(report).some((count) => count > 0)) log.info(report, "Maintenance done");
    } catch (error) {
      log.error({ err: error instanceof Error ? error.message : "unknown" }, "Maintenance failed");
    }
    // Sauvegardes : l'administrateur est prévenu quand l'une d'elles ne suit
    // plus (INF-02). Sans volume d'état (développement), rien n'est lu.
    try {
      mailer ??= createMailer();
      const outcome = await runBackupWatch(prisma, mailer, config.backupWatch, new Date(), log);
      if (outcome === "alerted" || outcome === "recovered") log.info({ outcome }, "Backup watch wrote to the administrators");
    } catch (error) {
      log.error({ err: error instanceof Error ? error.message : "unknown" }, "Backup watch failed");
    }
  };
  const first = setTimeout(run, FIRST_RUN_MS);
  const every = setInterval(run, INTERVAL_MS);
  first.unref();
  every.unref();
  timers = [first, every];
}

export function stopMaintenance() {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
}
