import type { FastifyReply, FastifyRequest } from "fastify";
import { secondFactorState } from "../services/adminSecondFactor.js";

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

// Second facteur (audit de décembre 2026, SEC-09). À poser après requireAdmin
// sur tout ce qui lit ou modifie des comptes : la session doit avoir validé
// un code d'application d'authentification depuis moins de douze heures. Les
// routes qui servent à configurer et à saisir ce code n'y passent pas.
export async function requireAdminSecondFactor(request: FastifyRequest, reply: FastifyReply) {
  const adminId = (request as any).admin?.id as string | undefined;
  if (!adminId) return reply.code(401).send({ error: "Non authentifié." });
  const state = await secondFactorState(request.server.prisma, adminId, request.user?.sessionId);
  if (state.verified) return;
  if (!state.enrolled) {
    return reply.code(403).send({
      error: "Configurez la double authentification pour ouvrir l'administration.",
      code: "ADMIN_SECOND_FACTOR_SETUP",
    });
  }
  return reply.code(403).send({
    error: "Saisissez un code de votre application d'authentification pour ouvrir l'administration.",
    code: "ADMIN_SECOND_FACTOR_REQUIRED",
  });
}
