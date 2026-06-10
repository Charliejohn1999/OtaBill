import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync } from "fastify";
import { registry } from "../tools/index.js";
import { generateLineSuggestion } from "../services/lineAssistant.js";

type DraftDevisBody = {
  description: string;
};

type LineSuggestionBody = {
  description: string;
};

type IdParams = { id: string };

type UseDraftBody = {
  devisId?: string | null;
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
  additionalProperties: false,
  properties: {
    devisId: { type: ["string", "null"] },
  },
};

function toNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function serializeDraft(draft: any) {
  const intent = draft.intent || "draft_devis";
  const lines = draft.result?.quote?.lines || draft.result?.lines || [];
  return {
    id: draft.id,
    intent,
    prompt: draft.prompt,
    result: draft.result,
    title: draft.title,
    totalAmount: intent === "draft_devis" ? toNumber(draft.totalAmount) : null,
    status: draft.status,
    createdAt: draft.createdAt,
    usedAt: draft.usedAt,
    devisId: draft.devisId,
    lineCount: intent === "draft_devis" && Array.isArray(lines) ? lines.length : 0,
  };
}

export const aiRoutes: FastifyPluginAsync = async (app) => {
  // Les generations Ollama sont couteuses : budget par utilisateur, pas par IP
  await app.register(rateLimit, {
    max: 15,
    timeWindow: "1 minute",
    keyGenerator: (request) => (request.user as { userId?: string } | undefined)?.userId || request.ip,
  });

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
    { schema: { body: draftDevisBodySchema } },
    async (request, reply) => {
      const { userId } = request.user;
      const prompt = request.body.description.trim();
      const result = await registry.execute("draft_devis", { description: prompt }, {
        userId,
        prisma: app.prisma,
      });

      if (!result.success) {
        return reply.code(400).send({ error: result.error || "Brouillon de devis impossible à générer." });
      }

      const generated = result.data as any;
      const draft = await app.prisma.aiDraft.create({
        data: {
          userId,
          intent: "draft_devis",
          prompt,
          result: generated,
          title: generated.quote?.title || generated.title || "Brief structuré",
          totalAmount: toNumber(generated.quote?.total ?? generated.total),
          status: "draft",
        },
      });

      return { draft: serializeDraft(draft) };
    },
  );

  app.post<{ Body: LineSuggestionBody }>(
    "/line",
    { schema: { body: lineSuggestionBodySchema } },
    async (request, reply) => {
      const prompt = request.body.description.trim();
      if (prompt.length < 3) {
        return reply.code(400).send({ error: "Décris une prestation en quelques mots." });
      }

      try {
        return await generateLineSuggestion(prompt);
      } catch (error) {
        request.log.error({ error }, "Failed to generate AI line suggestion");
        return reply.code(400).send({
          error: "Otarie n’a pas réussi à rédiger cette ligne. Essaie avec une prestation un peu plus précise.",
        });
      }
    },
  );

  app.patch<{ Params: IdParams; Body: UseDraftBody }>(
    "/drafts/:id/use",
    { schema: { body: useDraftBodySchema } },
    async (request, reply) => {
      const { userId } = request.user;
      const existing = await app.prisma.aiDraft.findFirst({
        where: { id: request.params.id, userId, status: { not: "deleted" } },
      });

      if (!existing) return reply.code(404).send({ error: "Brouillon IA introuvable" });

      const intent = (existing as any).intent || "draft_devis";
      let devisId = request.body?.devisId || null;
      if (intent !== "draft_devis") {
        devisId = null;
      }
      if (devisId) {
        const devis = await app.prisma.devis.findFirst({ where: { id: devisId, userId } });
        if (!devis) return reply.code(400).send({ error: "Devis introuvable pour ce brouillon" });
      }

      const draft = await app.prisma.aiDraft.update({
        where: { id: existing.id },
        data: {
          status: "used",
          usedAt: existing.usedAt || new Date(),
          ...(devisId !== null && { devisId }),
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
