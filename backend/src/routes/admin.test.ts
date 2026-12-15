import assert from "node:assert/strict";
import test from "node:test";
import { usageCounterFake } from "../testing/usageCounterFake.js";
import bcrypt from "bcryptjs";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { adminRoutes, makeAdminRoutes } from "./admin.js";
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

// Par défaut : second facteur configuré et validé sur la session, pour que
// les tests du reste de l'administration portent sur leur sujet. Les routes
// du second facteur lui-même sont rejouées sur la vraie base
// (integration/audit2026Lot4Admin.integration.ts).
const secondFactorDone = () => ({
  adminSecondFactor: { findUnique: async () => ({ enabledAt: new Date(Date.now() - 60_000), recoveryHashes: [] }) },
  session: { findUnique: async ({ where }: any) => ({ userId: where.id === "session-other" ? "someone-else" : "admin-1", adminVerifiedAt: new Date() }) },
});

async function buildAdminApp(prisma: any, userId = "admin-1", options: { sessionId?: string; mailer?: any } = {}) {
  const app = Fastify({ logger: false });
  const fake: any = { usageCounter: usageCounterFake(), ...secondFactorDone(), ...prisma };
  // Faux de transaction : la fonction reçoit le même client (l'atomicité
  // réelle est vérifiée en intégration).
  fake.$transaction = async (run: any) => run(fake);
  app.decorate("prisma", fake);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId, sessionId: options.sessionId ?? "session-1" };
  });
  await app.register(options.mailer ? makeAdminRoutes(options.mailer) : adminRoutes, { prefix: "/api/admin" });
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

// --- Audit de décembre 2026, SEC-09 : second facteur de l'administration.

test("SEC-09 without a second factor on this session no admin data is read or changed", async () => {
  const findUnique = mockFn(async () => adminUser);
  const untouched = mockFn(async () => { throw new Error("must not be reached"); });
  const cases: Array<[string, Record<string, unknown>, string | undefined]> = [
    // Jamais configuré.
    ["ADMIN_SECOND_FACTOR_SETUP", { adminSecondFactor: { findUnique: async () => null } }, undefined],
    // Configuration commencée, premier code jamais validé.
    ["ADMIN_SECOND_FACTOR_SETUP", { adminSecondFactor: { findUnique: async () => ({ enabledAt: null, recoveryHashes: [] }) } }, undefined],
    // Configuré, mais cette session n'a rien validé.
    ["ADMIN_SECOND_FACTOR_REQUIRED", { session: { findUnique: async () => ({ userId: "admin-1", adminVerifiedAt: null }) } }, undefined],
    // Validé il y a plus de douze heures.
    ["ADMIN_SECOND_FACTOR_REQUIRED", { session: { findUnique: async () => ({ userId: "admin-1", adminVerifiedAt: new Date(Date.now() - 13 * 60 * 60 * 1000) }) } }, undefined],
    // Validé avant la configuration actuelle (second facteur refait depuis).
    ["ADMIN_SECOND_FACTOR_REQUIRED", {
      adminSecondFactor: { findUnique: async () => ({ enabledAt: new Date(), recoveryHashes: [] }) },
      session: { findUnique: async () => ({ userId: "admin-1", adminVerifiedAt: new Date(Date.now() - 60_000) }) },
    }, undefined],
    // La session validée appartient à quelqu'un d'autre.
    ["ADMIN_SECOND_FACTOR_REQUIRED", {}, "session-other"],
  ];
  for (const [code, overrides, sessionId] of cases) {
    const app = await buildAdminApp({
      user: { findUnique, count: untouched, findMany: untouched, update: untouched },
      client: { count: untouched }, adminAuditLog: { create: untouched, count: untouched, findMany: untouched },
      ...overrides,
    }, "admin-1", { sessionId });
    await withApp(app, async () => {
      for (const [method, url, payload] of [
        ["GET", "/api/admin/stats"], ["GET", "/api/admin/users"], ["GET", "/api/admin/users/user-2"], ["GET", "/api/admin/audit-log"],
        ["PATCH", "/api/admin/users/user-2/status", { status: "SUSPENDED" }], ["DELETE", "/api/admin/second-factor", { password: "x" }],
      ] as const) {
        const response = await app.inject({ method, url, payload: payload as any });
        assert.equal(response.statusCode, 403, `${code} ${method} ${url}`);
        assert.equal(response.json().code, code, `${method} ${url}`);
      }
    });
  }
  assert.equal(untouched.calls.length, 0);
});

test("SEC-09 the admin is told by e-mail when the second factor is removed, and reading a user leaves a log line", async () => {
  const passwordHash = await bcrypt.hash("Bon-mot-de-passe-1", 4);
  const sent: any[] = [];
  const auditCreate = mockFn(async () => ({ id: "log" }));
  const removed = mockFn(async () => ({ count: 1 }));
  const app = await buildAdminApp({
    user: {
      findUnique: mockFn(async (args: any) => (args.select?.passwordHash
        ? { email: "chef@otabill.test", passwordHash }
        : args.where.id === "admin-1" ? adminUser : {
          id: "user-2", email: "client@example.com", name: "Client", initials: "CL", company: null, role: "USER", status: "ACTIVE",
          createdAt: new Date(), updatedAt: new Date(), lastLoginAt: null, _count: { clients: 0, devis: 0, factures: 0, aiDrafts: 0 },
        })),
    },
    devis: { findFirst: async () => null }, facture: { findFirst: async () => null },
    adminAuditLog: { create: auditCreate },
    adminSecondFactor: { findUnique: async () => ({ enabledAt: new Date(Date.now() - 60_000), recoveryHashes: [] }), deleteMany: removed },
    session: { findUnique: async () => ({ userId: "admin-1", adminVerifiedAt: new Date() }), updateMany: async () => ({ count: 1 }) },
  }, "admin-1", { mailer: { send: async (mail: any) => { sent.push(mail); return { id: null }; } } });

  await withApp(app, async () => {
    const view = await app.inject({ method: "GET", url: "/api/admin/users/user-2", headers: { "user-agent": "Navigateur de test" } });
    assert.equal(view.statusCode, 200);
    assert.equal(auditCreate.calls[0][0].data.action, "user.view");
    assert.equal(auditCreate.calls[0][0].data.targetId, "user-2");
    assert.equal(auditCreate.calls[0][0].data.metadata.userAgent, "Navigateur de test");

    const wrong = await app.inject({ method: "DELETE", url: "/api/admin/second-factor", payload: { password: "mauvais" } });
    assert.equal(wrong.statusCode, 403);
    assert.equal(removed.calls.length, 0);
    assert.equal(sent.length, 0);

    const done = await app.inject({ method: "DELETE", url: "/api/admin/second-factor", payload: { password: "Bon-mot-de-passe-1" } });
    assert.equal(done.statusCode, 200);
    assert.equal(removed.calls.length, 1);
    assert.equal(auditCreate.calls.at(-1)![0].data.action, "second_factor.removed");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "chef@otabill.test");
    assert.equal(sent[0].subject, "Double authentification de l'administration retirée");
    assert.match(sent[0].text, /Ce n'est pas vous : quelqu'un connaît votre mot de passe/);
  });
});
