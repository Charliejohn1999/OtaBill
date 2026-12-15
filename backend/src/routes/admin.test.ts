import assert from "node:assert/strict";
import test from "node:test";
import { usageCounterFake } from "../testing/usageCounterFake.js";
import bcrypt from "bcryptjs";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { adminRoutes } from "./admin.js";
import { authRoutes } from "./auth.js";

type MockFn<T = unknown> = ((...args: any[]) => Promise<T>) & { calls: any[][] };

function mockFn<T = unknown>(implementation: (...args: any[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: any[]) => {
    fn.calls.push(args);
    return implementation(...args);
  }) as MockFn<T>;
  fn.calls = [];
  return fn;
}

async function withApp(app: FastifyInstance, run: (app: FastifyInstance) => Promise<void>) {
  try {
    await app.ready();
    await run(app);
  } finally {
    await app.close();
  }
}

async function buildAdminApp(prisma: any, userId = "admin-1") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", { usageCounter: usageCounterFake(), ...prisma });
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId };
  });
  await app.register(adminRoutes, { prefix: "/api/admin" });
  return app;
}

// Table LoginThrottle en mémoire (frein par adresse e-mail sur la connexion).
function fakeLoginThrottle() {
  const rows = new Map<string, any>();
  return {
    rows,
    findUnique: async ({ where }: any) => rows.get(where.emailHash) ?? null,
    upsert: async ({ where, create, update }: any) => {
      const row = { ...(rows.get(where.emailHash) ?? create), ...update, updatedAt: new Date() };
      rows.set(where.emailHash, row);
      return row;
    },
    deleteMany: async ({ where }: any) => {
      if (where?.emailHash) rows.delete(where.emailHash);
      return { count: 0 };
    },
  };
}

async function buildAuthApp(prisma: any) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", { loginThrottle: fakeLoginThrottle(), ...prisma });
  app.decorate("authenticate", async function () {});
  await app.register(authRoutes, { prefix: "/api/auth" });
  return app;
}

const adminUser = { id: "admin-1", role: "ADMIN", status: "ACTIVE" };

test("a normal user receives 403 on GET /api/admin/users", async () => {
  const findUnique = mockFn(async () => ({ id: "user-2", role: "USER", status: "ACTIVE" }));
  const findMany = mockFn(async () => {
    throw new Error("findMany should not be called for a non-admin");
  });
  const app = await buildAdminApp({ user: { findUnique, findMany } }, "user-2");

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/admin/users" });
    assert.equal(response.statusCode, 403);
    assert.equal(findMany.calls.length, 0);
  });
});

test("an admin can list users", async () => {
  const findUnique = mockFn(async () => adminUser);
  const count = mockFn(async () => 1);
  const findMany = mockFn(async () => [
    {
      id: "user-2",
      email: "client@example.com",
      name: "Client",
      initials: "CL",
      company: "Acme",
      role: "USER",
      status: "ACTIVE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      lastLoginAt: null,
      _count: { clients: 2, devis: 3, factures: 1, aiDrafts: 0 },
    },
  ]);
  const app = await buildAdminApp({ user: { findUnique, count, findMany } });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/admin/users" });
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.total, 1);
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].counts.devis, 3);
  });
});

test("the user list never leaks passwordHash, iban or bic", async () => {
  const findUnique = mockFn(async () => adminUser);
  const count = mockFn(async () => 1);
  // Le mock renvoie volontairement des champs sensibles : la route ne doit
  // jamais les propager dans sa réponse.
  const findMany = mockFn(async () => [
    {
      id: "user-2",
      email: "client@example.com",
      name: "Client",
      initials: "CL",
      company: "Acme",
      role: "USER",
      status: "ACTIVE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      lastLoginAt: null,
      passwordHash: "secret-hash",
      iban: "FR7600000000000000000000000",
      bic: "ABCDEFGH",
      _count: { clients: 0, devis: 0, factures: 0, aiDrafts: 0 },
    },
  ]);
  const app = await buildAdminApp({ user: { findUnique, count, findMany } });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/admin/users" });
    assert.equal(response.statusCode, 200);
    assert.doesNotMatch(response.body, /passwordHash|secret-hash/);
    assert.doesNotMatch(response.body, /iban|FR7600/i);
    assert.doesNotMatch(response.body, /\bbic\b|ABCDEFGH/i);
    // La sélection Prisma explicite ne demande aucun champ sensible.
    assert.equal(findMany.calls[0][0].select.passwordHash, undefined);
    assert.equal(findMany.calls[0][0].select.iban, undefined);
  });
});

test("an admin can suspend another user and an audit log is recorded", async () => {
  const findUnique = mockFn(async (args: any) =>
    args.where.id === "admin-1" ? adminUser : { id: "user-2", status: "ACTIVE" },
  );
  const update = mockFn(async () => ({
    id: "user-2",
    email: "client@example.com",
    name: "Client",
    initials: "CL",
    company: null,
    role: "USER",
    status: "SUSPENDED",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    lastLoginAt: null,
    _count: { clients: 0, devis: 0, factures: 0, aiDrafts: 0 },
  }));
  const auditCreate = mockFn(async () => ({ id: "log-1" }));
  const app = await buildAdminApp({
    user: { findUnique, update },
    adminAuditLog: { create: auditCreate },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/admin/users/user-2/status",
      payload: { status: "SUSPENDED" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).status, "SUSPENDED");
    assert.equal(update.calls[0][0].data.status, "SUSPENDED");
    assert.equal(auditCreate.calls.length, 1);
    assert.equal(auditCreate.calls[0][0].data.action, "user.suspend");
    assert.equal(auditCreate.calls[0][0].data.targetId, "user-2");
    assert.equal(auditCreate.calls[0][0].data.adminId, "admin-1");
  });
});

test("an admin cannot suspend their own account", async () => {
  const findUnique = mockFn(async () => adminUser);
  const update = mockFn(async () => {
    throw new Error("update should not be called");
  });
  const auditCreate = mockFn(async () => ({ id: "log-1" }));
  const app = await buildAdminApp({
    user: { findUnique, update },
    adminAuditLog: { create: auditCreate },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/admin/users/admin-1/status",
      payload: { status: "SUSPENDED" },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(update.calls.length, 0);
    assert.equal(auditCreate.calls.length, 0);
  });
});

test("the status endpoint rejects invalid values and never trusts extra properties", async () => {
  const findUnique = mockFn(async (args: any) =>
    args.where.id === "admin-1" ? adminUser : { id: "user-2", status: "ACTIVE" },
  );
  const update = mockFn(async () => ({
    id: "user-2",
    email: "client@example.com",
    name: "Client",
    initials: "CL",
    company: null,
    role: "USER",
    status: "SUSPENDED",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    lastLoginAt: null,
    _count: { clients: 0, devis: 0, factures: 0, aiDrafts: 0 },
  }));
  const auditCreate = mockFn(async () => ({ id: "log-1" }));
  const app = await buildAdminApp({ user: { findUnique, update }, adminAuditLog: { create: auditCreate } });

  await withApp(app, async () => {
    // Une valeur de statut hors enum est refusée par la validation.
    const bad = await app.inject({
      method: "PATCH",
      url: "/api/admin/users/user-2/status",
      payload: { status: "DELETED" },
    });
    assert.equal(bad.statusCode, 400);

    // Les propriétés supplémentaires (role, iban…) sont neutralisées : la
    // mise à jour ne porte que sur le statut, jamais sur un champ injecté.
    const extra = await app.inject({
      method: "PATCH",
      url: "/api/admin/users/user-2/status",
      payload: { status: "SUSPENDED", role: "ADMIN", iban: "FR76" },
    });
    assert.equal(extra.statusCode, 200);
    assert.deepEqual(update.calls[0][0].data, { status: "SUSPENDED" });
  });
});

test("pagination and search build the expected Prisma query", async () => {
  const findUnique = mockFn(async () => adminUser);
  const count = mockFn(async () => 42);
  const findMany = mockFn(async () => []);
  const app = await buildAdminApp({ user: { findUnique, count, findMany } });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/admin/users?page=2&limit=10&search=charlie&status=ACTIVE",
    });
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.page, 2);
    assert.equal(body.limit, 10);
    assert.equal(body.total, 42);
    assert.equal(body.totalPages, 5);

    const args = findMany.calls[0][0];
    assert.equal(args.skip, 10);
    assert.equal(args.take, 10);
    assert.equal(args.where.status, "ACTIVE");
    assert.ok(args.where.OR.some((c: any) => c.email?.contains === "charlie"));
  });
});

test("a suspended user can no longer log in", async () => {
  const passwordHash = await bcrypt.hash("correct horse", 4);
  const user = {
    id: "user-2",
    email: "client@example.com",
    passwordHash,
    name: "Client",
    initials: "CL",
    role: "USER",
    status: "SUSPENDED",
    defaultCurrency: "EUR",
  };
  const findUnique = mockFn(async () => user);
  const update = mockFn(async () => {
    throw new Error("lastLoginAt update should not run for a suspended user");
  });
  const app = await buildAuthApp({ user: { findUnique, update } });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "client@example.com", password: "correct horse" },
    });
    assert.equal(response.statusCode, 403);
    assert.equal(update.calls.length, 0);
  });
});
