import { config } from "../config.js";
import { clearSessionCookie, createSessionCookie, readSessionCookie } from "./sessionCookie.js";

// Renouvelle le cookie de session quand il a dépassé la moitié de sa durée de
// vie : un utilisateur actif reste connecté indéfiniment, sans Set-Cookie à
// chaque requête.
const SESSION_RENEW_AFTER_RATIO = 0.5;

// Fabrique le handler d'authentification partagé (hook global + preHandler).
// Extrait de buildApp pour être testable avec un prisma mocké.
export function createAuthenticate(app: any) {
  return async function authenticate(request: any, reply: any) {
    try {
      const sessionToken = readSessionCookie(request.headers.cookie);
      if (!sessionToken) throw new Error("Missing session cookie");

      request.user = await app.jwt.verify(sessionToken);
    } catch (error) {
      request.log.warn(
        {
          errorName: error instanceof Error ? error.name : "UnknownAuthError",
          hasAuthorization: Boolean(request.headers.authorization),
          hasSessionCookie: Boolean(readSessionCookie(request.headers.cookie)),
        },
        "Authentication failed",
      );
      return reply.code(401).send({ error: "Non authentifié." });
    }

    // Un compte suspendu ou supprimé perd l'accès immédiatement, même avec un
    // cookie encore valide — sinon la suspension admin resterait sans effet
    // jusqu'à l'expiration de la session (30 jours, glissants).
    // Coût : un SELECT par clé primaire par requête, acceptable tant que les
    // sessions ne sont pas stockées en base.
    const account = await app.prisma.user.findUnique({
      where: { id: request.user.userId },
      select: { status: true },
    });

    if (!account) {
      return reply
        .header("Set-Cookie", clearSessionCookie())
        .code(401)
        .send({ error: "Non authentifié." });
    }

    if (account.status === "SUSPENDED") {
      request.log.warn({ userId: request.user.userId }, "Rejected request from suspended account");
      return reply
        .header("Set-Cookie", clearSessionCookie())
        .code(403)
        .send({ error: "Ce compte a été suspendu. Contacte le support pour le réactiver." });
    }

    // Session glissante : si le jeton a dépassé la moitié de sa durée de vie,
    // on en émet un neuf pour repousser l'expiration tant que l'utilisateur
    // est actif.
    const exp = (request.user as any)?.exp;
    if (typeof exp === "number") {
      const remaining = exp - Math.floor(Date.now() / 1000);
      if (remaining < config.sessionTtlSeconds * SESSION_RENEW_AFTER_RATIO) {
        const fresh = app.jwt.sign({ userId: request.user.userId });
        reply.header("Set-Cookie", createSessionCookie(fresh));
      }
    }
  };
}
