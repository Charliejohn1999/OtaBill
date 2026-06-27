import type { FastifyReply, FastifyRequest } from "fastify";

// Garde d'autorisation administrateur.
//
// Suppose que l'utilisateur a déjà été authentifié par le hook global de
// l'application (request.user.userId est donc disponible). Le rôle n'est JAMAIS
// lu depuis le jeton ni depuis le frontend : il est systématiquement relu en
// base afin qu'un retrait de droits ou une suspension prenne effet
// immédiatement, sans attendre l'expiration de la session.
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.user?.userId;
  if (!userId) {
    return reply.code(401).send({ error: "Non authentifié." });
  }

  const user = await request.server.prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, status: true },
  });

  if (!user) {
    return reply.code(401).send({ error: "Non authentifié." });
  }

  if (user.status !== "ACTIVE") {
    return reply.code(403).send({ error: "Accès refusé." });
  }

  if (user.role !== "ADMIN") {
    return reply.code(403).send({ error: "Accès réservé aux administrateurs." });
  }

  // Mémorise l'identité administrateur relue pour les handlers (journalisation,
  // protection anti auto-suspension) sans refaire la requête.
  (request as any).admin = user;
}
