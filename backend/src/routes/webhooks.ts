import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { recordDocumentEvent, type DocumentEventType } from "../domain/documentEvents.js";
import { verifySvixSignature, safeCompare } from "../utils/webhookVerify.js";

// Webhooks d'événements email (delivered/opened/bounced). Ces routes ne passent
// pas par l'auth de session : elles portent leur propre vérification (signature
// Svix pour Resend, jeton partagé pour Postmark). On ne fabrique JAMAIS un
// événement que le provider ne fournit pas réellement.

const RESEND_EVENT_MAP: Record<string, DocumentEventType> = {
  "email.delivered": "DELIVERED",
  "email.opened": "OPENED",
  "email.bounced": "BOUNCED",
};

const POSTMARK_EVENT_MAP: Record<string, DocumentEventType> = {
  Delivery: "DELIVERED",
  Open: "OPENED",
  Bounce: "BOUNCED",
};

type CorrelatedMessage = {
  id: string;
  userId: string;
  docType: string;
  devisId: string | null;
  factureId: string | null;
  toEmail: string;
};

function extractPostmarkToken(request: FastifyRequest): string | null {
  const auth = request.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) return auth.slice(7);
  return null;
}

type WebhookSecrets = { resendSecret?: string; postmarkToken?: string };

export function makeWebhookRoutes(opts: WebhookSecrets = {}): FastifyPluginAsync {
  const resendSecret = opts.resendSecret ?? config.resendWebhookSecret;
  const postmarkToken = opts.postmarkToken ?? config.postmarkWebhookToken;

  return async (app) => {
  // Corps brut requis pour vérifier la signature (encapsulé à ce plugin).
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as any).rawBody = typeof body === "string" ? body : String(body ?? "");
    try {
      done(null, body ? JSON.parse(body as string) : {});
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  async function correlate(provider: "resend" | "postmark", providerMessageId: string | null): Promise<CorrelatedMessage | null> {
    if (!providerMessageId) return null;
    const current = await app.prisma.emailMessage.findUnique({
      where: { provider_providerId: { provider, providerId: providerMessageId } },
      select: { id: true, userId: true, docType: true, devisId: true, factureId: true, toEmail: true },
    });
    if (current) return current;
    // Les lignes antérieures au lot 3 n'avaient pas de provider fiable.
    return app.prisma.emailMessage.findFirst({
      where: { providerId: providerMessageId, provider: { startsWith: "legacy:" } },
      select: { id: true, userId: true, docType: true, devisId: true, factureId: true, toEmail: true },
    });
  }

  // dedupeKey = `${type}:${emailMessageId}` : un seul événement de ce type par
  // envoi, quel que soit le nombre de rejeux du webhook (ou d'ouvertures).
  async function emit(type: DocumentEventType, msg: CorrelatedMessage, providerEventId: string, occurredAt: Date) {
    const docId = msg.docType === "devis" ? msg.devisId : msg.factureId;
    if (!docId) return;
    await recordDocumentEvent(app.prisma, {
      userId: msg.userId,
      docType: msg.docType as "devis" | "facture",
      docId,
      type,
      source: "provider",
      providerEventId,
      dedupeKey: `${type}:${msg.id}`,
      occurredAt,
      // Un rejet nomme l'adresse : c'est elle que l'utilisateur doit corriger.
      metadata: type === "BOUNCED" ? { emailMessageId: msg.id, toEmail: msg.toEmail } : { emailMessageId: msg.id },
    });
  }

  app.post("/email/resend", async (request, reply) => {
    if (!resendSecret) {
      return reply.code(503).send({ error: "Webhook Resend non configuré." });
    }
    const headers = request.headers;
    const valid = verifySvixSignature({
      secret: resendSecret,
      id: String(headers["svix-id"] ?? ""),
      timestamp: String(headers["svix-timestamp"] ?? ""),
      body: (request as any).rawBody ?? "",
      signatureHeader: String(headers["svix-signature"] ?? ""),
    });
    if (!valid) return reply.code(401).send({ error: "Signature invalide." });

    const payload = request.body as any;
    const type = RESEND_EVENT_MAP[payload?.type];
    if (!type) return reply.code(200).send({ ignored: true });

    const msg = await correlate("resend", payload?.data?.email_id ?? null);
    if (!msg) return reply.code(200).send({ correlated: false });

    const parsed = payload?.created_at ? new Date(payload.created_at) : new Date();
    const occurredAt = Number.isFinite(parsed.getTime()) ? parsed : new Date();
    // svix-id est stable sur les rejeux : bon identifiant d'événement provider.
    await emit(type, msg, String(headers["svix-id"] ?? ""), occurredAt);
    return reply.code(200).send({ ok: true });
  });

  app.post("/email/postmark", async (request, reply) => {
    if (!postmarkToken) {
      return reply.code(503).send({ error: "Webhook Postmark non configuré." });
    }
    const provided = extractPostmarkToken(request);
    if (!provided || !safeCompare(provided, postmarkToken)) {
      return reply.code(401).send({ error: "Jeton invalide." });
    }

    const payload = request.body as any;
    const type = POSTMARK_EVENT_MAP[payload?.RecordType];
    if (!type) return reply.code(200).send({ ignored: true });

    const msg = await correlate("postmark", payload?.MessageID ?? null);
    if (!msg) return reply.code(200).send({ correlated: false });

    await emit(type, msg, `${payload.RecordType}:${payload.MessageID}`, new Date());
    return reply.code(200).send({ ok: true });
  });
  };
}

export const webhookRoutes = makeWebhookRoutes();
