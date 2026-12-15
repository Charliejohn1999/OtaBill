import rateLimit from "@fastify/rate-limit";
import bcrypt from "bcryptjs";
import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { adminSecurityEmail, type AdminSecurityEvent } from "../domain/adminSecurityEmails.js";
import { auditEntry, requestOrigin } from "../services/adminAudit.js";
import {
  removeSecondFactor, secondFactorState, startSecondFactorSetup, submitSecondFactorCode, type CodeOutcome,
} from "../services/adminSecondFactor.js";
import { readBackupStatus } from "../services/backupStatus.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { readStorageUsage } from "../services/storageUsage.js";
import { config } from "../config.js";
import { notFound } from "../utils/http.js";
import { requireAdmin, requireAdminSecondFactor } from "../utils/requireAdmin.js";
import { usageSummaries, type UsageSummary } from "../services/usage.js";

type IdParams = { id: string };
type UsersQuery = { page?: number; limit?: number; search?: string; status?: "ACTIVE" | "SUSPENDED" };
type StatusBody = { status: "ACTIVE" | "SUSPENDED" };

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

const usersQuerySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    page: { type: "integer", minimum: 1, default: 1 },
    limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT },
    search: { type: "string", maxLength: 200 },
    status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
  },
};

const auditQuerySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    page: { type: "integer", minimum: 1, default: 1 },
    limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT },
  },
};

const passwordBodySchema = {
  type: "object",
  required: ["password"],
  additionalProperties: false,
  properties: { password: { type: "string", minLength: 1, maxLength: 200 } },
};

// Code à six chiffres, ou code de secours « ABCDE-FGHIJ ».
const codeBodySchema = {
  type: "object",
  required: ["code"],
  additionalProperties: false,
  properties: { code: { type: "string", minLength: 6, maxLength: 20 } },
};

const statusBodySchema = {
  type: "object",
  required: ["status"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
  },
};

// Sélection Prisma explicite : aucune donnée sensible (passwordHash, iban, bic,
// adresse, téléphone, mentions légales…) ne doit transiter par l'espace admin.
const userListSelect = {
  id: true,
  email: true,
  name: true,
  initials: true,
  company: true,
  role: true,
  status: true,
  createdAt: true,
  lastLoginAt: true,
  _count: {
    select: { clients: true, devis: true, factures: true, aiDrafts: true },
  },
} as const;

// `usage` : consommation du jour et du mois (e-mails, Otarie, recherches
// web), pour repérer un compte qui s'emballe et suivre le coût de l'IA.
function mapUserRow(row: any, usage?: UsageSummary) {
  return {
    ...(usage ? { usage } : {}),
    id: row.id,
    email: row.email,
    name: row.name,
    initials: row.initials,
    company: row.company || null,
    role: row.role,
    status: row.status,
    createdAt: row.createdAt,
    lastLoginAt: row.lastLoginAt || null,
    counts: {
      clients: row._count?.clients ?? 0,
      devis: row._count?.devis ?? 0,
      factures: row._count?.factures ?? 0,
      aiDrafts: row._count?.aiDrafts ?? 0,
    },
  };
}

type AuditQuery = { page?: number; limit?: number };

const adminIdOf = (request: FastifyRequest) => ((request as any).admin?.id ?? request.user.userId) as string;

async function passwordMatches(app: FastifyInstance, userId: string, password: string) {
  const user = await app.prisma.user.findUnique({ where: { id: userId }, select: { email: true, passwordHash: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return user;
}

const wrongPassword = (reply: FastifyReply) => reply.code(403).send({ error: "Mot de passe incorrect.", code: "INVALID_PASSWORD" });

function refusedCode(reply: FastifyReply, outcome: Extract<CodeOutcome, { ok: false }>) {
  if (outcome.reason === "locked") {
    const minutes = Math.max(1, Math.ceil(((outcome.lockedUntil?.getTime() ?? Date.now()) - Date.now()) / 60_000));
    return reply.code(429).send({
      error: `Trop de codes erronés. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      code: "SECOND_FACTOR_LOCKED",
    });
  }
  if (outcome.reason === "not_configured") {
    return reply.code(409).send({ error: "La double authentification n'est pas dans l'état attendu. Rechargez la page.", code: "SECOND_FACTOR_STATE" });
  }
  return reply.code(403).send({ error: "Code incorrect.", code: "INVALID_CODE" });
}

export function makeAdminRoutes(injectedMailer?: Mailer): FastifyPluginAsync {
  return async (app) => {
    const mailer = injectedMailer ?? createMailer();

    // Toutes les routes /api/admin/* relisent le rôle ADMIN depuis la base.
    app.addHook("preHandler", requireAdmin);
    await app.register(rateLimit, {
      global: false,
      keyGenerator: (request) => request.user?.userId ?? request.ip,
      errorResponseBuilder: (_request, context) => ({
        statusCode: context.statusCode,
        error: "Trop d'essais en une minute. Patientez un instant avant de recommencer.",
        code: "RATE_LIMITED",
      }),
    });
    const limit = (max: number) => ({ rateLimit: { max, timeWindow: "1 minute" } });

    // L'avis ne conditionne jamais le geste : un échec d'envoi est journalisé.
    const notify = (request: FastifyRequest, event: AdminSecurityEvent, email: string) => {
      mailer.send({ to: email, ...adminSecurityEmail(event, new Date()) })
        .catch((error) => request.log.warn({ err: error, event }, "admin security notice failed"));
    };
    const adminEmail = async (userId: string) =>
      (await app.prisma.user.findUnique({ where: { id: userId }, select: { email: true } }))?.email ?? null;

    // --- Second facteur : ces routes servent à le configurer et à saisir le
    // code, elles ne passent donc pas par lui.
    app.get("/second-factor", async (request, reply) => {
      reply.header("cache-control", "no-store");
      return secondFactorState(app.prisma, adminIdOf(request), request.user.sessionId);
    });

    app.post<{ Body: { password: string } }>(
      "/second-factor/setup",
      { schema: { body: passwordBodySchema }, config: limit(5) },
      async (request, reply) => {
        const adminId = adminIdOf(request);
        const user = await passwordMatches(app, adminId, request.body.password);
        if (!user) return wrongPassword(reply);
        const setup = await app.prisma.$transaction(async (tx) => {
          const started = await startSecondFactorSetup(tx, { id: adminId, email: user.email });
          if (started) {
            await tx.adminAuditLog.create({
              data: auditEntry(adminId, "second_factor.setup_started", { type: "AdminSecondFactor", id: adminId }, requestOrigin(request)),
            });
          }
          return started;
        });
        if (!setup) return reply.code(409).send({ error: "La double authentification est déjà configurée.", code: "SECOND_FACTOR_STATE" });
        reply.header("cache-control", "no-store");
        return setup;
      },
    );

    const submitCode = async (request: FastifyRequest<{ Body: { code: string } }>, reply: FastifyReply, mode: "enable" | "verify") => {
      const adminId = adminIdOf(request);
      const sessionId = request.user.sessionId;
      if (!sessionId) return reply.code(403).send({ error: "Session requise." });
      // Le compteur de codes faux et sa ligne de journal sont écrits ensemble.
      const outcome = await app.prisma.$transaction(async (tx) => {
        const result = await submitSecondFactorCode(tx, { userId: adminId, sessionId, code: request.body.code, mode });
        const action = result.ok
          ? (mode === "enable" ? "second_factor.enabled" : result.method === "recovery" ? "second_factor.recovery_code_used" : "second_factor.verified")
          : result.reason === "locked" && result.justLocked ? "second_factor.locked"
            : result.reason === "invalid" ? "second_factor.failed" : null;
        if (action) {
          await tx.adminAuditLog.create({
            data: auditEntry(adminId, action, { type: "AdminSecondFactor", id: adminId }, {
              ...requestOrigin(request),
              ...(result.ok ? { recoveryCodesLeft: result.recoveryCodesLeft } : {}),
            }),
          });
        }
        return result;
      });
      if (!outcome.ok) {
        if (outcome.reason === "locked" && outcome.justLocked) {
          const email = await adminEmail(adminId);
          if (email) notify(request, "locked", email);
        }
        return refusedCode(reply, outcome);
      }
      if (mode === "enable") {
        const email = await adminEmail(adminId);
        if (email) notify(request, "enabled", email);
      }
      reply.header("cache-control", "no-store");
      return {
        ...(outcome.recoveryCodes ? { recoveryCodes: outcome.recoveryCodes } : {}),
        usedRecoveryCode: outcome.method === "recovery",
        state: await secondFactorState(app.prisma, adminId, sessionId),
      };
    };

    app.post<{ Body: { code: string } }>(
      "/second-factor/enable",
      { schema: { body: codeBodySchema }, config: limit(10) },
      (request, reply) => submitCode(request, reply, "enable"),
    );

    app.post<{ Body: { code: string } }>(
      "/second-factor/verify",
      { schema: { body: codeBodySchema }, config: limit(10) },
      (request, reply) => submitCode(request, reply, "verify"),
    );

    // --- Tout le reste exige un second facteur validé sur cette session.
    await app.register(async (secured) => {
      secured.addHook("preHandler", requireAdminSecondFactor);
      securedRoutes(secured, { limit, notify });
    });
  };
}

export const adminRoutes: FastifyPluginAsync = (app, options) => makeAdminRoutes()(app, options);

type SecuredDeps = {
  limit: (max: number) => { rateLimit: { max: number; timeWindow: string } };
  notify: (request: FastifyRequest, event: AdminSecurityEvent, email: string) => void;
};

function securedRoutes(app: FastifyInstance, { limit, notify }: SecuredDeps) {
  // Retirer le second facteur (changement de téléphone) : session validée et
  // mot de passe. L'administration se referme jusqu'à la nouvelle configuration.
  app.delete<{ Body: { password: string } }>(
    "/second-factor",
    { schema: { body: passwordBodySchema }, config: limit(5) },
    async (request, reply) => {
      const adminId = adminIdOf(request);
      const user = await passwordMatches(app, adminId, request.body.password);
      if (!user) return wrongPassword(reply);
      await app.prisma.$transaction(async (tx) => {
        await removeSecondFactor(tx, adminId);
        await tx.adminAuditLog.create({
          data: auditEntry(adminId, "second_factor.removed", { type: "AdminSecondFactor", id: adminId }, requestOrigin(request)),
        });
      });
      notify(request, "removed", user.email);
      return secondFactorState(app.prisma, adminId, request.user.sessionId);
    },
  );

  // Journal : les lignes les plus récentes d'abord, avec l'adresse de
  // l'administrateur et celle du compte visé.
  app.get<{ Querystring: AuditQuery }>("/audit-log", { schema: { querystring: auditQuerySchema } }, async (request) => {
    const page = request.query.page ?? 1;
    const take = Math.min(request.query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    const [total, rows] = await Promise.all([
      app.prisma.adminAuditLog.count(),
      app.prisma.adminAuditLog.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * take,
        take,
        select: { id: true, action: true, targetType: true, targetId: true, metadata: true, createdAt: true, admin: { select: { email: true } } },
      }),
    ]);
    const targetIds = [...new Set(rows.filter((row) => row.targetType === "User" && row.targetId).map((row) => row.targetId as string))];
    const targets = targetIds.length
      ? await app.prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true, email: true } })
      : [];
    const emailOf = new Map(targets.map((target) => [target.id, target.email]));
    return {
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        adminEmail: row.admin.email,
        targetEmail: row.targetType === "User" && row.targetId ? emailOf.get(row.targetId) ?? null : null,
        metadata: row.metadata ?? null,
        createdAt: row.createdAt,
      })),
      page,
      limit: take,
      total,
      totalPages: Math.ceil(total / take),
    };
  });

  // Sauvegardes et place prise par les fichiers (INF-02, MAIL-05) : ce que
  // l'administrateur doit pouvoir lire sans ouvrir une session sur le serveur.
  app.get("/system", async () => {
    const [backups, storage] = await Promise.all([
      readBackupStatus(config.backupWatch),
      readStorageUsage(app.prisma, config.fileStorageAlertBytes),
    ]);
    return {
      backups: {
        monitored: backups.monitored,
        checks: backups.checks.map((check) => ({
          key: check.key,
          state: check.state,
          at: check.at ? check.at.toISOString() : null,
          maxAgeHours: Math.round(check.maxAgeSeconds / 3600),
        })),
        offsiteEncrypted: backups.offsiteRemoteType ? backups.offsiteRemoteType === "crypt" : null,
      },
      storage,
    };
  });

  app.get("/stats", async () => {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [totalUsers, newUsers, activeUsers, suspendedUsers, totalClients, totalDevis, totalFactures, totalAiDrafts] =
      await Promise.all([
        app.prisma.user.count(),
        app.prisma.user.count({ where: { createdAt: { gte: since } } }),
        app.prisma.user.count({ where: { status: "ACTIVE" } }),
        app.prisma.user.count({ where: { status: "SUSPENDED" } }),
        app.prisma.client.count(),
        app.prisma.devis.count(),
        app.prisma.facture.count(),
        app.prisma.aiDraft.count(),
      ]);

    return {
      totalUsers,
      newUsers,
      activeUsers,
      suspendedUsers,
      totalClients,
      totalDevis,
      totalFactures,
      totalAiDrafts,
    };
  });

  app.get<{ Querystring: UsersQuery }>("/users", { schema: { querystring: usersQuerySchema } }, async (request) => {
    const page = request.query.page ?? 1;
    const limit = Math.min(request.query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    const search = request.query.search?.trim();
    const status = request.query.status;

    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, rows] = await Promise.all([
      app.prisma.user.count({ where }),
      app.prisma.user.findMany({
        where,
        select: userListSelect,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const usage = await usageSummaries(app.prisma, rows.map((row) => row.id), new Date());
    return {
      items: rows.map((row) => mapUserRow(row, usage.get(row.id))),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  });

  app.get<{ Params: IdParams }>("/users/:id", async (request, reply) => {
    const user = await app.prisma.user.findUnique({
      where: { id: request.params.id },
      select: { ...userListSelect, updatedAt: true },
    });
    if (!user) return notFound(reply, "User");

    // Activité documentaire : dernières dates utiles, sans exposer le contenu.
    const [lastDevis, lastFacture] = await Promise.all([
      app.prisma.devis.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      app.prisma.facture.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    ]);

    // Consulter un compte laisse une ligne : pas de lecture sans trace.
    await app.prisma.adminAuditLog.create({
      data: auditEntry(adminIdOf(request), "user.view", { type: "User", id: user.id }, requestOrigin(request)),
    });

    const usage = await usageSummaries(app.prisma, [user.id], new Date());
    return {
      ...mapUserRow(user, usage.get(user.id)),
      updatedAt: user.updatedAt,
      activity: {
        lastDevisAt: lastDevis?.createdAt || null,
        lastFactureAt: lastFacture?.createdAt || null,
      },
    };
  });

  app.patch<{ Params: IdParams; Body: StatusBody }>(
    "/users/:id/status",
    { schema: { body: statusBodySchema } },
    async (request, reply) => {
      const adminId = adminIdOf(request);
      const targetId = request.params.id;
      const { status } = request.body;

      if (targetId === adminId) {
        return reply.code(400).send({ error: "Un administrateur ne peut pas modifier le statut de son propre compte." });
      }

      const target = await app.prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, status: true },
      });
      if (!target) return notFound(reply, "User");

      // Le changement et sa ligne de journal sont écrits ensemble : si l'un
      // échoue, l'autre n'a pas lieu.
      const updated = await app.prisma.$transaction(async (tx) => {
        const row = await tx.user.update({
          where: { id: targetId },
          data: { status },
          select: userListSelect,
        });
        await tx.adminAuditLog.create({
          data: auditEntry(adminId, status === "SUSPENDED" ? "user.suspend" : "user.reactivate", { type: "User", id: targetId }, {
            previousStatus: target.status,
            newStatus: status,
            ...requestOrigin(request),
          }),
        });
        return row;
      });

      return mapUserRow(updated);
    },
  );
}
