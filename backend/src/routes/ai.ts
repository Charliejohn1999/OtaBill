import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { AiDraft } from "@prisma/client";
import { registry } from "../tools/index.js";
import { briefSchema } from "../tools/definitions/draftDevis.js";
import { generateLineSuggestion } from "../services/lineAssistant.js";
import { config } from "../config.js";
import { registerAiChatRoutes } from "./aiChat.js";

type DraftDevisBody = {
  description: string;
};

type LineSuggestionBody = {
  description: string;
};

type IdParams = { id: string };

type UseDraftBody = {
  devisId: string;
};

const draftDevisBodySchema = {
  type: "object",
  required: ["description"],
  additionalProperties: false,
  properties: {
    description: { type: "string", minLength: 10, maxLength: 5000 },
  },
};

const lineSuggestionBodySchema = {
  type: "object",
  required: ["description"],
  additionalProperties: false,
  properties: {
    description: { type: "string", minLength: 3, maxLength: 2000 },
  },
};

const useDraftBodySchema = {
  type: "object",
  required: ["devisId"],
  additionalProperties: false,
  properties: {
    devisId: { type: "string", minLength: 1, maxLength: 100 },
  },
};

function rejectUnknownBodyKeys(allowed: readonly string[]) {
  const accepted = new Set(allowed);
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) return;
    const unknown = Object.keys(body).filter((key) => !accepted.has(key));
    if (unknown.length) {
      return reply.code(400).send({ error: `Champs IA non autorisés : ${unknown.join(", ")}` });
    }
  };
}

function toNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function validatedDraftResult(result: unknown) {
  const object = result && typeof result === "object" && !Array.isArray(result)
    ? result as Record<string, unknown>
    : {};
  // Avant le contrat devise, l'Assistant produisait exclusivement des euros.
  // On adapte la lecture sans réécrire silencieusement le JSON historique.
  return briefSchema.safeParse({ ...object, currency: object.currency || "EUR" });
}

function serializeDraft(draft: AiDraft) {
  const validation = validatedDraftResult(draft.result);
  if (!validation.success) {
    return {
      id: draft.id,
      intent: "draft_devis",
      prompt: draft.prompt,
      result: null,
      title: draft.title,
      totalAmount: null,
      status: "invalid",
      createdAt: draft.createdAt,
      usedAt: draft.usedAt,
      devisId: draft.devisId,
      lineCount: 0,
      validationError: "Ce brouillon historique n'est plus compatible. Régénère-le avant utilisation.",
    };
  }
  const result = validation.data;
  return {
    id: draft.id,
    intent: "draft_devis",
    prompt: draft.prompt,
    result,
    title: draft.title,
    totalAmount: toNumber(draft.totalAmount),
    status: draft.status,
    createdAt: draft.createdAt,
    usedAt: draft.usedAt,
    devisId: draft.devisId,
    lineCount: result.quote.lines.length,
  };
}

// Ollama n'est pas démarré sur ce serveur (OLLAMA_ENABLED=0) : les deux
// routes qui en dépendent répondent tout de suite, sans attendre un délai.
const BRIEF_DISABLED = {
  error: "Le générateur de brief n'est pas activé sur cette installation.",
  code: "AI_BRIEF_DISABLED",
};

export const aiRoutes: FastifyPluginAsync = async (app) => {
  await app.register(rateLimit, {
    max: config.aiRateLimitMax,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.user?.userId || request.ip,
  });

  registerAiChatRoutes(app);

  app.get("/drafts", async (request) => {
    const { userId } = request.user;
    const drafts = await app.prisma.aiDraft.findMany({
      where: { userId, status: { not: "deleted" } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return drafts.map(serializeDraft);
  });

  app.get<{ Params: IdParams }>("/drafts/:id", async (request, reply) => {
    const { userId } = request.user;
    const draft = await app.prisma.aiDraft.findFirst({
      where: { id: request.params.id, userId, status: { not: "deleted" } },
    });

    if (!draft) return reply.code(404).send({ error: "Brouillon IA introuvable" });
    return serializeDraft(draft);
  });

  app.post<{ Body: DraftDevisBody }>(
    "/draft-devis",
    { schema: { body: draftDevisBodySchema }, preValidation: rejectUnknownBodyKeys(["description"]) },
    async (request, reply) => {
      if (!config.ollamaEnabled) return reply.code(503).send(BRIEF_DISABLED);
      const { userId } = request.user;
      const prompt = request.body.description.trim();
      const result = await registry.execute("draft_devis", { description: prompt }, {
        userId,
        prisma: app.prisma,
      });

      if (!result.success) {
        return reply.code(400).send({ error: result.error || "Brouillon de devis impossible à générer." });
      }

      const parsed = briefSchema.safeParse(result.data);
      if (!parsed.success) {
        request.log.error({ issues: parsed.error.issues.map((issue) => issue.path.join(".")) }, "Invalid AI draft output");
        return reply.code(502).send({ error: "Le modèle a renvoyé un brouillon invalide." });
      }
      const generated = parsed.data;
      const draft = await app.prisma.aiDraft.create({
        data: {
          userId,
          intent: "draft_devis",
          prompt,
          result: generated,
          title: generated.quote.title,
          totalAmount: generated.quote.total,
          status: "draft",
        },
      });

      return { draft: serializeDraft(draft) };
    },
  );

  app.post<{ Body: LineSuggestionBody }>(
    "/line",
    { schema: { body: lineSuggestionBodySchema }, preValidation: rejectUnknownBodyKeys(["description"]) },
    async (request, reply) => {
      if (!config.ollamaEnabled) return reply.code(503).send(BRIEF_DISABLED);
      const prompt = request.body.description.trim();
      if (prompt.length < 3) {
        return reply.code(400).send({ error: "Décris une prestation en quelques mots." });
      }

      try {
        return await generateLineSuggestion(prompt);
      } catch (error) {
        request.log.error({ error }, "Failed to generate AI line suggestion");
        return reply.code(400).send({
          error: "Ota n’a pas réussi à rédiger ces lignes. Essaie avec des prestations un peu plus précises.",
        });
      }
    },
  );

  app.patch<{ Params: IdParams; Body: UseDraftBody }>(
    "/drafts/:id/use",
    { schema: { body: useDraftBodySchema }, preValidation: rejectUnknownBodyKeys(["devisId"]) },
    async (request, reply) => {
      const { userId } = request.user;
      const existing = await app.prisma.aiDraft.findFirst({
        where: { id: request.params.id, userId, status: { not: "deleted" } },
      });

      if (!existing) return reply.code(404).send({ error: "Brouillon IA introuvable" });

      if (existing.intent !== "draft_devis") return reply.code(409).send({ error: "Ce type de brouillon n'est plus pris en charge." });
      const { devisId } = request.body;
      const devis = await app.prisma.devis.findFirst({ where: { id: devisId, userId } });
      if (!devis) return reply.code(400).send({ error: "Devis introuvable pour ce brouillon" });

      const draft = await app.prisma.aiDraft.update({
        where: { id: existing.id },
        data: {
          status: "used",
          usedAt: existing.usedAt || new Date(),
          devisId,
        },
      });

      return serializeDraft(draft);
    },
  );

  app.delete<{ Params: IdParams }>("/drafts/:id", async (request, reply) => {
    const { userId } = request.user;
    const existing = await app.prisma.aiDraft.findFirst({
      where: { id: request.params.id, userId, status: { not: "deleted" } },
    });

    if (!existing) return reply.code(404).send({ error: "Brouillon IA introuvable" });

    await app.prisma.aiDraft.update({
      where: { id: existing.id },
      data: { status: "deleted" },
    });

    return reply.code(204).send();
  });
};
