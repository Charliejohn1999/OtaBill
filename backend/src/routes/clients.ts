import { clientActivity } from "../services/clientActivity.js";
import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync } from "fastify";
import { decodeUploadedLogo, findClientLogo, findClientSite } from "../services/clientLogo.js";
import { config } from "../config.js";
import { takeQuota } from "../services/usage.js";
import { TEXT_LIMITS } from "../domain/limits.js";
import { storedCountry } from "../countries/index.js";
import { created, notFound, prismaError } from "../utils/http.js";
import { clientFieldProperties } from "../utils/inputSchemas.js";
import { cursorWhere, decodeCursor, InvalidCursorError, pageDirection, pageQuerySchema, pageResult, type PageQuery } from "../utils/pagination.js";

type IdParams = { id: string };

type ClientBody = {
  name: string;
  companyName?: string | null;
  type?: string | null;
  contact?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
  siret?: string | null;
  registryNumber?: string | null;
  establishmentNumber?: string | null;
  vatNumber?: string | null;
  legalForm?: string | null;
  registrySource?: string | null;
  registryExternalId?: string | null;
  registryFetchedAt?: string | Date | null;
  color?: string | null;
  website?: string | null;
  isIndividual?: boolean;
};

const clientBodySchema = {
  type: "object",
  required: ["name"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1, maxLength: TEXT_LIMITS.name },
    ...clientFieldProperties,
  },
};

function clientData(body: ClientBody) {
  const registryFetchedAt = body.registryFetchedAt ? new Date(body.registryFetchedAt) : null;
  const safeFetchedAt = registryFetchedAt && Number.isFinite(registryFetchedAt.getTime()) ? registryFetchedAt : null;
  return {
    ...body,
    // Pays reconnu : on enregistre son code ISO (« Belgique » → « BE »).
    ...(body.country !== undefined ? { country: storedCountry(body.country) } : {}),
    companyName: body.companyName || body.name,
    address: body.address || body.addressLine1 || null,
    addressLine1: body.addressLine1 || body.address || null,
    siret: body.siret || body.establishmentNumber || null,
    registryFetchedAt: safeFetchedAt,
  };
}

type SiteSuggestion = { domain: string; title: string; logo: string | null } | { domain: null };
const SUGGESTION_DEADLINE_MS = 7000;
const SUGGESTION_CACHE_SIZE = 300;
const SUGGESTION_HIT_TTL_MS = 24 * 60 * 60 * 1000;
const SUGGESTION_MISS_TTL_MS = 10 * 60 * 1000;

export const clientRoutes: FastifyPluginAsync = async (app) => {
  const suggestionCache = new Map<string, { value: SiteSuggestion; expires: number }>();
  await app.register(rateLimit, { global: false, keyGenerator: (request) => request.user?.userId ?? request.ip });

  // Plafonds par compte (audit de décembre 2026, IA-02). Une recherche de
  // site charge jusqu'à 24 pages depuis le serveur, et le moteur de recherche
  // est payant : la limite par minute seule laissait un compte en lancer des
  // dizaines de milliers par jour.
  type Log = Parameters<typeof takeQuota>[4];
  const lookupAllowed = async (userId: string, log: Log) =>
    (await takeQuota(app.prisma, { userId, kind: "site_lookup" }, { day: config.siteLookupDailyLimit }, new Date(), log)).allowed;
  const searchAllowed = async (userId: string, log: Log) =>
    (await takeQuota(app.prisma, { userId, kind: "web_search" }, { day: config.webSearchDailyLimit, month: config.webSearchMonthlyLimit }, new Date(), log)).allowed;

  app.post<{ Body: { clientIds: string[] } }>("/activity", { schema: { body: {
    type: "object", required: ["clientIds"], additionalProperties: false,
    properties: { clientIds: { type: "array", minItems: 1, maxItems: 100, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 100 } } },
  } } }, async (request) => clientActivity(app.prisma, request.user.userId, request.body.clientIds));
  app.get<{ Querystring: PageQuery }>("/page", { schema: { querystring: pageQuerySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const limit = request.query.limit ?? 50;
    const direction = pageDirection(request.query.sort);
    try {
      const cursor = decodeCursor(request.query.cursor, direction);
      const search = request.query.search?.trim();
      const clients = await app.prisma.client.findMany({
        where: {
          userId,
          ...cursorWhere(cursor, direction),
          ...(search ? {
            AND: [{ OR: ["name", "companyName", "email", "contact", "phone", "city", "postalCode"].map((field) => ({
              [field]: { contains: search, mode: "insensitive" },
            })) }],
          } : {}),
        },
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: limit + 1,
      });
      return pageResult(clients, limit, direction, (client) => client);
    } catch (error) {
      if (error instanceof InvalidCursorError) return reply.code(400).send({ error: error.message });
      throw error;
    }
  });

  app.get("/", async (request) => {
    const { userId } = request.user;
    return app.prisma.client.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  });

  app.post("/", { schema: { body: clientBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as ClientBody;
    const client = await app.prisma.client.create({ data: { ...clientData(body), userId } });
    return created(reply, client);
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    const client = await app.prisma.client.findFirst({
      where: { id: request.params.id, userId },
    });
    return client ?? notFound(reply, "Client");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: clientBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.client.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Client");

      const data = clientData(request.body as ClientBody);
      // Nom, email ou site modifié : le logo trouvé automatiquement ne vaut
      // plus, on le cherchera de nouveau. Un logo importé ou retiré reste.
      const identityChanged = data.name !== existing.name || (data.email ?? null) !== existing.email || (data.website ?? null) !== existing.website;
      const resetLogo = identityChanged && existing.logoSource !== "upload" && existing.logoSource !== "off" && existing.logoSource !== null;
      if (resetLogo) await app.prisma.clientLogo.deleteMany({ where: { clientId: existing.id } });
      // Fiche créée par un assistant connecté : l'utilisateur qui la corrige
      // dans OtaBill l'a vérifiée (audit de décembre 2026, IA-01).
      const reviewed = existing.assistantCreatedAt && !existing.assistantReviewedAt ? { assistantReviewedAt: new Date() } : {};
      const client = await app.prisma.client.update({
        where: { id: existing.id },
        data: { ...data, ...reviewed, ...(resetLogo ? { logoSource: null, logoDomain: null, logoUpdatedAt: null } : {}) },
      });
      return client;
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  // Fiche créée par un assistant connecté : l'utilisateur confirme qu'il l'a
  // vérifiée (audit de décembre 2026, IA-01). Seule une session OtaBill
  // atteint cette route : une connexion MCP ne lève pas sa propre garde.
  app.post<{ Params: IdParams }>("/:id/review", async (request, reply) => {
    const { userId } = request.user;
    const existing = await app.prisma.client.findFirst({ where: { id: request.params.id, userId } });
    if (!existing) return notFound(reply, "Client");
    if (!existing.assistantCreatedAt || existing.assistantReviewedAt) return existing;
    return app.prisma.client.update({ where: { id: existing.id }, data: { assistantReviewedAt: new Date() } });
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.client.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Client");

      await app.prisma.client.delete({ where: { id: existing.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  // Logo du client. L'image n'est servie qu'à son propriétaire, avec son vrai
  // type (vérifié à l'enregistrement) et sans interprétation par le navigateur.
  app.get<{ Params: IdParams }>("/:id/logo", async (request, reply) => {
    const { userId } = request.user;
    const logo = await app.prisma.clientLogo.findFirst({ where: { clientId: request.params.id, client: { userId } } });
    if (!logo) return notFound(reply, "Logo");
    return reply
      .header("content-type", logo.mime)
      .header("x-content-type-options", "nosniff")
      .header("content-security-policy", "default-src 'none'; sandbox")
      .header("cache-control", "private, max-age=31536000, immutable")
      .send(Buffer.from(logo.data));
  });

  const saveLogo = (clientId: string, source: string, image: { mime: string; data: Buffer } | null, domain: string | null = null) => app.prisma.$transaction(async (tx) => {
    if (image) {
      const data = new Uint8Array(image.data);
      await tx.clientLogo.upsert({ where: { clientId }, create: { clientId, mime: image.mime, data }, update: { mime: image.mime, data } });
    } else {
      await tx.clientLogo.deleteMany({ where: { clientId } });
    }
    return tx.client.update({ where: { id: clientId }, data: { logoSource: source, logoDomain: domain, logoUpdatedAt: new Date() } });
  });

  // Cherche le logo : site renseigné, domaine de l'email, puis domaines
  // déduits du nom. Le serveur interroge ces sites lui-même : aucun service
  // tiers n'est appelé.
  app.post<{ Params: IdParams }>("/:id/logo/fetch", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    const { userId } = request.user;
    const existing = await app.prisma.client.findFirst({ where: { id: request.params.id, userId } });
    if (!existing) return notFound(reply, "Client");
    // Un logo déposé à la main n'est jamais remplacé par une recherche.
    if (existing.logoSource === "upload") return existing;
    // Personne privée : son nom ne part ni vers des sites devinés ni vers le
    // moteur de recherche (audit de décembre 2026, SEC-04).
    if (existing.isIndividual) return existing;
    // Plafond du jour atteint : rien n'est cherché ni noté, la fiche reste
    // telle quelle et la recherche reprendra demain.
    if (!(await lookupAllowed(userId, request.log))) return existing;
    const found = await findClientLogo(existing, { allowSearch: () => searchAllowed(userId, request.log) }).catch(() => null);
    const saved = await saveLogo(existing.id, found ? "site" : "none", found, found?.domain ?? null);
    // Le site deviné à partir du nom complète la fiche quand elle n'en a pas.
    if (found && !existing.website) return app.prisma.client.update({ where: { id: existing.id }, data: { website: found.domain } });
    return saved;
  });

  // Suggestion pendant la saisie d'un client : le site (et son logo) que le
  // serveur trouve pour ce nom. Rien n'est enregistré, l'utilisateur confirme.
  app.post<{ Body: { name: string; email?: string | null; country?: string | null; isIndividual?: boolean } }>("/site-suggestion", {
    config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
    schema: { body: {
      type: "object", required: ["name"], additionalProperties: false,
      properties: {
        name: { type: "string", minLength: 3, maxLength: 200 },
        email: { type: ["string", "null"], maxLength: 200 },
        country: { type: ["string", "null"], maxLength: 100 },
        isIndividual: { type: "boolean" },
      },
    } },
  }, async (request) => {
    // Personne privée : aucune recherche, donc rien ne sort d'OtaBill (SEC-04).
    if (request.body.isIndividual) return { domain: null };
    // Mémoire courte par compte : retaper ou corriger un nom ne relance rien.
    const { name, email, country } = request.body;
    const key = [request.user.userId, name.trim().toLowerCase(), (country ?? "").trim().toLowerCase(), (email ?? "").trim().toLowerCase().split("@")[1] ?? ""].join("|");
    const cached = suggestionCache.get(key);
    if (cached && cached.expires > Date.now()) return cached.value;
    const { userId } = request.user;
    if (!(await lookupAllowed(userId, request.log))) return { domain: null };
    const site = await Promise.race([
      findClientSite(request.body, false, { allowSearch: () => searchAllowed(userId, request.log) }).catch(() => null),
      new Promise<undefined>((resolve) => { setTimeout(() => resolve(undefined), SUGGESTION_DEADLINE_MS).unref(); }),
    ]);
    // Délai dépassé : on répond « rien » sans le retenir, le prochain essai repartira.
    if (site === undefined) return { domain: null };
    const value: SiteSuggestion = site
      ? { domain: site.domain, title: site.title, logo: site.logo ? `data:${site.logo.mime};base64,${site.logo.data.toString("base64")}` : null }
      : { domain: null };
    if (suggestionCache.size >= SUGGESTION_CACHE_SIZE) suggestionCache.delete(suggestionCache.keys().next().value as string);
    suggestionCache.set(key, { value, expires: Date.now() + (site ? SUGGESTION_HIT_TTL_MS : SUGGESTION_MISS_TTL_MS) });
    return value;
  });

  app.put<{ Params: IdParams; Body: { data: string } }>("/:id/logo", { schema: { body: {
    type: "object", required: ["data"], additionalProperties: false,
    properties: { data: { type: "string", minLength: 1, maxLength: 360000 } },
  } } }, async (request, reply) => {
    const { userId } = request.user;
    const existing = await app.prisma.client.findFirst({ where: { id: request.params.id, userId } });
    if (!existing) return notFound(reply, "Client");
    const image = decodeUploadedLogo(request.body.data);
    if (!image) return reply.code(400).send({ error: "Le logo doit être une image PNG, JPEG ou WebP de 256 Ko au plus." });
    return saveLogo(existing.id, "upload", image);
  });

  // Retirer le logo : la tuile générique revient et OtaBill ne le cherche plus.
  app.delete<{ Params: IdParams }>("/:id/logo", async (request, reply) => {
    const { userId } = request.user;
    const existing = await app.prisma.client.findFirst({ where: { id: request.params.id, userId } });
    if (!existing) return notFound(reply, "Client");
    return saveLogo(existing.id, "off", null);
  });
};
