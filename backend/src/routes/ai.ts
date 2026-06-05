import type { FastifyPluginAsync } from "fastify";
import { registry } from "../tools/index.js";

type DraftDevisBody = {
  description: string;
};

const draftDevisBodySchema = {
  type: "object",
  required: ["description"],
  additionalProperties: false,
  properties: {
    description: { type: "string", minLength: 10, maxLength: 5000 },
  },
};

export const aiRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: DraftDevisBody }>(
    "/draft-devis",
    { schema: { body: draftDevisBodySchema } },
    async (request, reply) => {
      const { userId } = request.user;
      const result = await registry.execute("draft_devis", { description: request.body.description }, {
        userId,
        prisma: app.prisma,
      });

      if (!result.success) {
        return reply.code(400).send({ error: result.error || "Brouillon de devis impossible à générer." });
      }

      return { draft: result.data };
    },
  );
};
