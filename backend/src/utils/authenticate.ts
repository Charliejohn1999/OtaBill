import { config } from "../config.js";
import { hashSessionToken } from "../services/sessions.js";
import { clearSessionCookie, createSessionCookie, readSessionCookie } from "./sessionCookie.js";

// Renouvelle la session quand elle a dépassé la moitié de sa durée de vie :
// un utilisateur actif reste connecté indéfiniment, sans écriture en base à
// chaque requête.
const SESSION_RENEW_AFTER_RATIO = 0.5;

// Fabrique le handler d'authentification partagé (hook global + preHandler).
// Une seule requête SQL par appel (session + statut du compte via jointure) ;
// une écriture supplémentaire uniquement lors du renouvellement glissant.
export function createAuthenticate(app: any) {
  return async function authenticate(request: any, reply: any) {
    const token = readSessionCookie(request.headers.cookie);
    if (!token) {
      request.log.warn(
        { hasAuthorization: Boolean(request.headers.authorization) },
        "Authentication failed: missing session cookie",
      );
      return reply.code(401).send({ error: "Non authentifié." });
    }

    const session = await app.prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      include: { user: { select: { status: true, emailVerified: true } } },
    });

    const now = Date.now();
    if (!session || session.revokedAt || session.expiresAt.getTime() <= now) {
      request.log.warn(
        { reason: !session ? "unknown" : session.revokedAt ? "revoked" : "expired" },
        "Authentication failed: invalid session",
      );
      return reply
        .header("Set-Cookie", clearSessionCookie())
        .code(401)
        .send({ error: "Non authentifié." });
    }

    // Un compte suspendu perd l'accès immédiatement : la session est révoquée
    // pour que même une course entre requêtes ne la réutilise pas.
    if (session.user.status === "SUSPENDED") {
      request.log.warn({ userId: session.userId }, "Rejected request from suspended account");
      await app.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      return reply
        .header("Set-Cookie", clearSessionCookie())
        .code(403)
        .send({ error: "Ce compte a été suspendu. Contacte le support pour le réactiver." });
    }

    // Défense en profondeur pour les sessions créées avant cette règle : un
    // compte non vérifié ne peut consommer aucune route métier.
    if (!session.user.emailVerified) {
      request.log.warn({ userId: session.userId }, "Rejected request from unverified account");
      await app.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      return reply
        .header("Set-Cookie", clearSessionCookie())
        .code(403)
        .send({ error: "Confirme ton adresse email avant d'accéder à OtaBill.", code: "EMAIL_NOT_VERIFIED" });
    }

    request.user = { userId: session.userId, sessionId: session.id };

    const remainingSeconds = (session.expiresAt.getTime() - now) / 1000;
    if (remainingSeconds < config.sessionTtlSeconds * SESSION_RENEW_AFTER_RATIO) {
      await app.prisma.session.update({
        where: { id: session.id },
        data: { expiresAt: new Date(now + config.sessionTtlSeconds * 1000) },
      });
      reply.header("Set-Cookie", createSessionCookie(token));
    }
  };
}
