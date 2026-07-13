import type { FastifyReply, FastifyRequest } from "fastify";

// Toutes les réponses API peuvent contenir une identité, des données métier,
// un document ou un jeton public. On préfère une politique uniforme et
// vérifiable à une liste fragile de routes à protéger.
export async function setSensitiveResponseHeaders(request: FastifyRequest, reply: FastifyReply) {
  if (!request.url.startsWith("/api/")) return;
  reply.header("Cache-Control", "private, no-store, max-age=0");
  reply.header("Pragma", "no-cache");
  reply.header("Expires", "0");
  reply.header("X-Content-Type-Options", "nosniff");
}
