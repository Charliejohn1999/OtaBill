import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { config } from "../config.js";
import { accountCurrency } from "../countries/index.js";
import { anthropicTurn, OtarieTruncatedError, runOtarieTurn, type ChatEvent, type ModelTurn } from "../services/otarie/chat.js";
import type { OtarieProposal } from "../services/otarie/tools.js";
import { minimizeChatMessage } from "../services/aiPrivacy.js";
import { deepseekTurn, OtarieProviderError } from "../services/otarie/deepseek.js";
import { addModelUsage, aiBudgetSpent, emptyModelUsage, estimateCostMicros, modelPrice, modelUsageOf, recordAiUsage, takeQuota } from "../services/usage.js";

// Conversations avec Otarie IA. L'historique envoyé au modèle est celui des
// lignes AiMessage (rôles user / assistant), rejoué dans l'ordre exact ; les
// lignes « event » ne servent qu'à réafficher les cartes de proposition.

type IdParams = { id: string };
type ChatBody = { conversationId?: string; message: string };
type StoredMessage = { role: string; content: Prisma.JsonValue };

const MAX_USER_TURNS = 40;

// Plafonds d'Otarie par compte (audit de décembre 2026, IA-02). Blocage
// doux : le message dit quand la limite repart, rien d'autre n'est bloqué.
export const AI_QUOTA_MESSAGES = {
  day: (limit: number) => `Tu as atteint la limite de ${limit} message${limit > 1 ? "s" : ""} par jour avec Otarie. Elle repart demain.`,
  month: (limit: number) => `Tu as atteint la limite de ${limit} message${limit > 1 ? "s" : ""} par mois avec Otarie. Elle repart le 1er du mois prochain.`,
  budget: "Le budget mensuel d'Otarie est atteint pour ce compte. Il repart le 1er du mois prochain.",
};

let turnOverride: ModelTurn | null = null;
let defaultTurn: ModelTurn | null = null;

// Tests : remplace l'appel au modèle par une implémentation simulée.
export function overrideOtarieModelTurn(turn: ModelTurn | null) {
  turnOverride = turn;
}

function modelTurn(): ModelTurn | null {
  if (turnOverride) return turnOverride;
  if (config.aiChatProvider === "deepseek") {
    // Réservé aux essais : en production il faut l'avoir accepté (SEC-04).
    if (!config.deepseekApiKey || !config.deepseekAllowed) return null;
    defaultTurn ??= deepseekTurn({ apiKey: config.deepseekApiKey, baseUrl: config.deepseekBaseUrl });
    return defaultTurn;
  }
  if (!config.anthropicApiKey) return null;
  defaultTurn ??= anthropicTurn(new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 2, timeout: 120_000 }));
  return defaultTurn;
}

const chatBodySchema = {
  type: "object",
  required: ["message"],
  additionalProperties: false,
  properties: {
    conversationId: { type: "string", minLength: 1, maxLength: 100 },
    message: { type: "string", minLength: 1, maxLength: 4000 },
  },
};

type DisplayItem = { role: "user" | "assistant"; text: string; proposals: OtarieProposal[] };

// Vue de l'interface : texte utilisateur, texte d'Otarie et cartes, sans les
// blocs internes (réflexion, appels et résultats d'outils).
export function displayMessages(rows: StoredMessage[]): DisplayItem[] {
  const items: DisplayItem[] = [];
  const assistant = () => {
    const last = items[items.length - 1];
    if (last?.role === "assistant") return last;
    const created: DisplayItem = { role: "assistant", text: "", proposals: [] };
    items.push(created);
    return created;
  };
  for (const row of rows) {
    const blocks = Array.isArray(row.content) ? row.content as Array<Record<string, unknown>> : [];
    if (row.role === "event") {
      const proposals = (row.content as { proposals?: OtarieProposal[] } | null)?.proposals ?? [];
      if (proposals.length) assistant().proposals.push(...proposals);
      continue;
    }
    const text = blocks.filter((block) => block.type === "text").map((block) => String(block.text ?? "")).join("\n\n").trim();
    if (row.role === "user") {
      // Les résultats d'outils voyagent dans des messages « user » : invisibles.
      if (text) items.push({ role: "user", text, proposals: [] });
    } else if (row.role === "assistant" && text) {
      const item = assistant();
      item.text = item.text ? `${item.text}\n\n${text}` : text;
    }
  }
  return items;
}

function friendlyError(error: unknown) {
  if (error instanceof Anthropic.RateLimitError) return "Otarie reçoit trop de demandes en ce moment. Réessaie dans une minute.";
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "Otarie n'est pas correctement configurée (clé d'API). Préviens l'administrateur.";
  if (error instanceof Anthropic.APIConnectionError) return "Impossible de joindre le service d'IA. Réessaie dans un instant.";
  if (error instanceof Anthropic.APIError && (error.status ?? 0) >= 500) return "Le service d'IA est momentanément indisponible. Réessaie dans un instant.";
  if (error instanceof OtarieTruncatedError) return "La réponse a été coupée. Reformule ta demande plus simplement.";
  if (error instanceof OtarieProviderError) {
    if (error.status === 401 || error.status === 403) return "Otarie n'est pas correctement configurée (clé d'API). Préviens l'administrateur.";
    if (error.status === 402) return "Le crédit du service d'IA est épuisé. Préviens l'administrateur.";
    if (error.status === 429) return "Otarie reçoit trop de demandes en ce moment. Réessaie dans une minute.";
    return "Le service d'IA est momentanément indisponible. Réessaie dans un instant.";
  }
  return "Otarie n'a pas pu répondre. Réessaie.";
}

export function registerAiChatRoutes(app: FastifyInstance) {
  const noRateLimit = { config: { rateLimit: false as const } };

  // `brief` : le générateur de brief de secours (Ollama) est-il démarré sur
  // ce serveur ? Sans lui ni fournisseur hébergé, l'écran le dit au lieu de
  // proposer un formulaire qui échouerait.
  app.get("/chat/status", noRateLimit, async () => ({ enabled: Boolean(modelTurn()), brief: config.ollamaEnabled }));

  app.get("/conversations", noRateLimit, async (request) => {
    const rows = await app.prisma.aiConversation.findMany({
      where: { userId: request.user.userId, deletedAt: null },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 30,
      select: { id: true, title: true, updatedAt: true },
    });
    return rows;
  });

  app.get<{ Params: IdParams }>("/conversations/:id", noRateLimit, async (request, reply) => {
    const conversation = await app.prisma.aiConversation.findFirst({
      where: { id: request.params.id, userId: request.user.userId, deletedAt: null },
      select: { id: true, title: true, updatedAt: true, messages: { orderBy: { seq: "asc" }, select: { role: true, content: true } } },
    });
    if (!conversation) return reply.code(404).send({ error: "Conversation introuvable" });
    return { id: conversation.id, title: conversation.title, updatedAt: conversation.updatedAt, messages: displayMessages(conversation.messages) };
  });

  app.delete<{ Params: IdParams }>("/conversations/:id", noRateLimit, async (request, reply) => {
    const updated = await app.prisma.aiConversation.updateMany({
      where: { id: request.params.id, userId: request.user.userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (updated.count === 0) return reply.code(404).send({ error: "Conversation introuvable" });
    return reply.code(204).send();
  });

  // Envoi d'un message : réponse en Server-Sent Events (texte au fil de l'eau,
  // outils consultés, cartes de proposition), puis persistance du tour.
  app.post<{ Body: ChatBody }>("/chat", { schema: { body: chatBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const turn = modelTurn();
    if (!turn) return reply.code(503).send({ error: "Otarie IA n'est pas encore activée sur ce serveur." });

    const userText = minimizeChatMessage(request.body.message);
    if (!userText) return reply.code(400).send({ error: "Écris un message." });

    const user = await app.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { company: true, name: true, defaultCurrency: true, countryCode: true, vatRegime: true, paymentTerms: true },
    });

    let conversation = request.body.conversationId
      ? await app.prisma.aiConversation.findFirst({
        where: { id: request.body.conversationId, userId, deletedAt: null },
        select: { id: true, title: true, messages: { orderBy: { seq: "asc" }, select: { role: true, content: true, seq: true } } },
      })
      : null;
    if (request.body.conversationId && !conversation) return reply.code(404).send({ error: "Conversation introuvable" });
    const createdHere = !conversation;
    if (!conversation) {
      const created = await app.prisma.aiConversation.create({
        data: { userId, title: userText.replace(/\s+/g, " ").slice(0, 60) },
        select: { id: true, title: true },
      });
      conversation = { ...created, messages: [] };
    }

    const turnToken = randomUUID();
    const turnStartedAt = new Date();
    const leaseMs = 11 * 60 * 1000;
    const claimed = await app.prisma.aiConversation.updateMany({
      where: { id: conversation.id, userId, deletedAt: null, OR: [
        { turnToken: null }, { turnStartedAt: { lt: new Date(turnStartedAt.getTime() - leaseMs) } },
      ] },
      data: { turnToken, turnStartedAt },
    });
    if (claimed.count !== 1) return reply.code(409).send({ error: "Otarie répond déjà dans cette conversation. Attends la fin de sa réponse." });
    const conversationId = conversation.id;
    let streaming = false;
    try {
      // Read history only after acquiring the cross-process lease.
      conversation = await app.prisma.aiConversation.findFirstOrThrow({
        where: { id: conversationId, userId, deletedAt: null, turnToken },
        select: { id: true, title: true, messages: { orderBy: { seq: "asc" }, select: { role: true, content: true, seq: true } } },
      });
      const userTurns = conversation.messages.filter((row) => row.role === "user" && displayMessages([row]).length > 0).length;
      if (userTurns >= MAX_USER_TURNS) return reply.code(409).send({ error: "Cette conversation est longue : démarre-en une nouvelle pour continuer." });
      const history = conversation.messages
        .filter((row) => row.role === "user" || row.role === "assistant")
        .map((row) => ({ role: row.role as "user" | "assistant", content: row.content as unknown as Anthropic.Beta.BetaContentBlockParam[] }));
      const nextSeq = (conversation.messages.at(-1)?.seq ?? -1) + 1;

      // Budget du mois (coût estimé), puis nombre de messages du jour et du
      // mois. L'unité est prise ici, une fois le tour certain de démarrer.
      const quotaNow = new Date();
      // Un message refusé ne laisse pas de conversation vide dans la liste.
      const dropIfNew = async () => {
        if (createdHere) await app.prisma.aiConversation.deleteMany({ where: { id: conversationId, userId, turnToken } });
      };
      if (await aiBudgetSpent(app.prisma, userId, quotaNow, config.aiChatMonthlyBudgetUsd)) {
        request.log.warn({ userId, budgetUsd: config.aiChatMonthlyBudgetUsd }, "Otarie monthly budget spent");
        await dropIfNew();
        return reply.code(429).send({ error: AI_QUOTA_MESSAGES.budget, code: "AI_MONTHLY_BUDGET" });
      }
      const quota = await takeQuota(app.prisma, { userId, kind: "ai_chat" }, { day: config.aiChatDailyLimit, month: config.aiChatMonthlyLimit }, quotaNow, request.log);
      if (!quota.allowed) {
        await dropIfNew();
        return reply.code(429).send({
          error: AI_QUOTA_MESSAGES[quota.window](quota.limit),
          code: quota.window === "day" ? "AI_DAILY_LIMIT" : "AI_MONTHLY_LIMIT",
        });
      }

      // Le flux SSE est écrit directement : on reprend les en-têtes déjà posés
      // (CORS, sécurité) et on désactive la mise en tampon de Nginx.
      reply.hijack();
      streaming = true;
      const headers: Record<string, string | number | string[]> = {};
      for (const [name, value] of Object.entries(reply.getHeaders())) {
        if (value !== undefined) headers[name] = value;
      }
      reply.raw.writeHead(200, {
        ...headers,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      const send = (event: ChatEvent | Record<string, unknown>) => {
        if (!reply.raw.writableEnded) reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
      };
      const abort = new AbortController();
      reply.raw.on("close", () => { if (!reply.raw.writableEnded) abort.abort(); });
      const deadline = setTimeout(() => abort.abort(), 10 * 60 * 1000);
      // Commentaire SSE périodique : Nginx et Cloudflare ne coupent pas une
      // réponse silencieuse pendant que le modèle réfléchit ou lit le compte.
      const heartbeat = setInterval(() => { if (!reply.raw.writableEnded) reply.raw.write(": ping\n\n"); }, 15_000);

      send({ type: "conversation", id: conversation.id, title: conversation.title });
      const spent = emptyModelUsage();
      try {
        const currency = accountCurrency(user);
        const result = await runOtarieTurn({
          history,
          userText,
          model: config.aiChatModel,
          effort: config.aiChatEffort,
          account: { company: user.company || user.name || "", currency, country: user.countryCode, vatRegime: user.vatRegime, now: new Date() },
          toolContext: { prisma: app.prisma, userId, currency, paymentTerms: user.paymentTerms, prompt: userText, now: new Date() },
          turn,
          emit: send,
          signal: abort.signal,
          onUsage: (usage) => addModelUsage(spent, modelUsageOf(usage)),
        });
        const rows: Array<{ conversationId: string; seq: number; role: string; content: Prisma.InputJsonValue }> = result.appended.map((message, index) => ({
          conversationId,
          seq: nextSeq + index,
          role: message.role,
          content: message.content as unknown as Prisma.InputJsonValue,
        }));
        if (result.proposals.length) {
          rows.push({ conversationId, seq: nextSeq + rows.length, role: "event", content: { proposals: result.proposals } as unknown as Prisma.InputJsonValue });
        }
        await app.prisma.$transaction(async (tx) => {
          const owned = await tx.aiConversation.updateMany({
            where: { id: conversationId, userId, deletedAt: null, turnToken,
              turnStartedAt: { gt: new Date(Date.now() - leaseMs) } },
            data: { updatedAt: new Date(), turnToken: null, turnStartedAt: null },
          });
          if (owned.count !== 1 || abort.signal.aborted) throw new Error("Conversation turn lease expired");
          await tx.aiMessage.createMany({ data: rows });
        });
        send({ type: "done" });
      } catch (error) {
        // Rien n'est enregistré pour un tour en échec : l'historique reste
        // valide et l'utilisateur peut renvoyer son message.
        if (!abort.signal.aborted) {
          request.log.error({ err: error instanceof Error ? { name: error.name, message: error.message } : "unknown" }, "Otarie chat turn failed");
          send({ type: "error", message: friendlyError(error) });
        }
      } finally {
        clearTimeout(deadline);
        clearInterval(heartbeat);
        // Jetons et coût estimé du tour, réussi ou non : ce qui a été
        // consommé chez le fournisseur est débité du mois du compte.
        const price = modelPrice(config.aiChatModel, { input: config.aiChatPriceInputUsdPerMTok, output: config.aiChatPriceOutputUsdPerMTok });
        await recordAiUsage(app.prisma, userId, quotaNow, spent, estimateCostMicros(spent, price)).catch((error) => {
          request.log.error({ err: error instanceof Error ? error.message : "unknown" }, "Otarie usage not recorded");
        });
      }
    } finally {
      try {
        await app.prisma.aiConversation.updateMany({
          where: { id: conversationId, userId, turnToken },
          data: { turnToken: null, turnStartedAt: null },
        });
      } finally {
        if (streaming) reply.raw.end();
      }
    }
  });
}

