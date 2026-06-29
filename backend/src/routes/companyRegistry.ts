import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import { config } from "../config.js";
import { CompanyRegistryService, CompanyRegistryUnavailableError } from "../services/companyRegistry.js";

const countrySchema = z.enum(["FR", "CH"]);
const searchQuerySchema = z.object({
  country: countrySchema,
  q: z.string().trim().min(2).max(120),
});
const detailParamsSchema = z.object({
  country: countrySchema,
  externalId: z.string().trim().min(2).max(120),
});

type Bucket = { count: number; resetAt: number };

function rateLimit(buckets: Map<string, Bucket>, key: string) {
  const now = Date.now();
  const current = buckets.get(key);
  const max = config.companyRegistryRateLimitMax;
  const windowMs = config.companyRegistryRateLimitWindowMs;

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, retryAfter: 0 };
  }

  if (current.count >= max) {
    return { limited: true, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }

  current.count += 1;
  return { limited: false, retryAfter: 0 };
}

function validationError(reply: FastifyReply, message = "Paramètres de recherche invalides.") {
  return reply.code(400).send({ error: message });
}

function registryError(reply: FastifyReply, error: unknown) {
  if (error instanceof CompanyRegistryUnavailableError) {
    return reply.code(503).send({ error: "Le registre d’entreprises est temporairement indisponible. Vous pouvez saisir le client manuellement." });
  }
  throw error;
}

type CompanyRegistryLookup = Pick<CompanyRegistryService, "search" | "get">;

export function makeCompanyRegistryRoutes(service: CompanyRegistryLookup = new CompanyRegistryService()): FastifyPluginAsync {
  const buckets = new Map<string, Bucket>();

  return async (app) => {
    app.get("/search", async (request, reply) => {
      const parsed = searchQuerySchema.safeParse(request.query);
      if (!parsed.success) return validationError(reply);

      const key = request.user.userId;
      const limit = rateLimit(buckets, key);
      if (limit.limited) {
        reply.header("Retry-After", String(limit.retryAfter));
        return reply.code(429).send({ error: "Trop de recherches. Réessaie dans un instant." });
      }

      try {
        return { results: await service.search(parsed.data.country, parsed.data.q, 8) };
      } catch (error) {
        request.log.warn({ country: parsed.data.country }, "Company registry search failed");
        return registryError(reply, error);
      }
    });

    app.get("/:country/:externalId", async (request, reply) => {
      const parsed = detailParamsSchema.safeParse(request.params);
      if (!parsed.success) return validationError(reply);

      const key = request.user.userId;
      const limit = rateLimit(buckets, key);
      if (limit.limited) {
        reply.header("Retry-After", String(limit.retryAfter));
        return reply.code(429).send({ error: "Trop de recherches. Réessaie dans un instant." });
      }

      try {
        const result = await service.get(parsed.data.country, parsed.data.externalId);
        if (!result) return reply.code(404).send({ error: "Entreprise introuvable." });
        return result;
      } catch (error) {
        request.log.warn({ country: parsed.data.country }, "Company registry detail failed");
        return registryError(reply, error);
      }
    });
  };
}

export const companyRegistryRoutes = makeCompanyRegistryRoutes();
