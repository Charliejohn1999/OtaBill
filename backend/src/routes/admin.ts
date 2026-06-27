import type { FastifyPluginAsync } from "fastify";
import { notFound } from "../utils/http.js";
import { requireAdmin } from "../utils/requireAdmin.js";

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

function mapUserRow(row: any) {
  return {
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

export const adminRoutes: FastifyPluginAsync = async (app) => {
  // Toutes les routes /api/admin/* relisent le rôle ADMIN depuis la base.
  app.addHook("preHandler", requireAdmin);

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

    return {
      items: rows.map(mapUserRow),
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

    return {
      ...mapUserRow(user),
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
      const adminId = (request as any).admin?.id ?? request.user.userId;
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

      const updated = await app.prisma.user.update({
        where: { id: targetId },
        data: { status },
        select: userListSelect,
      });

      await app.prisma.adminAuditLog.create({
        data: {
          adminId,
          action: status === "SUSPENDED" ? "user.suspend" : "user.reactivate",
          targetType: "User",
          targetId,
          metadata: { previousStatus: target.status, newStatus: status },
        },
      });

      return mapUserRow(updated);
    },
  );
};
