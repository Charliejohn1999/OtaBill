import type { FastifyPluginAsync } from "fastify";
import { registry } from "../tools/index.js";

type NameParams = { name: string };

export const toolRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => {
    return registry.list();
  });

  app.get<{ Params: NameParams }>("/:name", async (request, reply) => {
    const tool = registry.get(request.params.name);
    if (!tool) {
      return reply.code(404).send({ error: `Tool "${request.params.name}" not found` });
    }
    return tool.definition;
  });

  app.post<{ Params: NameParams }>("/:name/execute", async (request, reply) => {
    const { userId } = request.user;
    const input = (request.body as Record<string, unknown>) || {};
    const result = await registry.execute(request.params.name, input, {
      userId,
      prisma: app.prisma,
    });

    if (!result.success) {
      return reply.code(400).send(result);
    }

    return result;
  });
};
