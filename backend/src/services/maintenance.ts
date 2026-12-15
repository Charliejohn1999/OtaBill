import type { FastifyBaseLogger } from "fastify";

// Ménage périodique de la base (audit de décembre 2026, IA-07).
//
// Certaines lignes n'ont plus de raison d'être passé un délai, et rien ne les
// retirait : une conversation supprimée par l'utilisateur restait en base
// sans limite de durée, masquée seulement. Chaque tâche est une suppression
// bornée par une date, donc sans risque à rejouer ni à lancer depuis
// plusieurs instances à la fois.

const DAY_MS = 24 * 60 * 60 * 1000;

// Délai annoncé à l'utilisateur quand il supprime une conversation.
export const AI_CONVERSATION_PURGE_DAYS = 30;
// Compteurs d'usage : les fenêtres courtes (connexion MCP) ne servent plus au
// bout de deux jours, les jours et les mois gardent treize mois d'historique.
const SHORT_COUNTER_DAYS = 2;
const COUNTER_DAYS = 400;

export type MaintenanceReport = { conversations: number; usageCounters: number };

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
  return { conversations: conversations.count, usageCounters: shortCounters.count + oldCounters.count };
}

const FIRST_RUN_MS = 60_000;
const INTERVAL_MS = 60 * 60 * 1000;
let timers: Array<ReturnType<typeof setTimeout>> = [];

// Un passage une minute après le démarrage, puis un par heure. Un échec est
// journalisé et n'arrête rien : le passage suivant reprend le travail.
export function startMaintenance(prisma: any, log: FastifyBaseLogger) {
  stopMaintenance();
  const run = async () => {
    try {
      const report = await runMaintenance(prisma);
      if (Object.values(report).some((count) => count > 0)) log.info(report, "Maintenance done");
    } catch (error) {
      log.error({ err: error instanceof Error ? error.message : "unknown" }, "Maintenance failed");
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
