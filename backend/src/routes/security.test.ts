import assert from "node:assert/strict";
import test from "node:test";
import jwt from "@fastify/jwt";
import bcrypt from "bcryptjs";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.js";
import { devisRoutes } from "./devis.js";
import { factureRoutes } from "./factures.js";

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

async function buildRouteApp(route: any, prefix: string, prisma: any, userId = "user-a") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId };
  });
  await app.register(route, { prefix });
  return app;
}

async function buildAuthApp(prisma: any) {
  const app = Fastify({ logger: false });
  await app.register(jwt, {
    secret: "test-secret",
    sign: { expiresIn: "7d" },
  });
  app.decorate("prisma", prisma);
  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      const session = request.headers.cookie?.match(/(?:^|; )otabill_session=([^;]+)/)?.[1];
      if (session) {
        request.user = await app.jwt.verify(decodeURIComponent(session));
        return;
      }
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Non authentifié." });
    }
  });
  await app.register(authRoutes, { prefix: "/api/auth" });
  return app;
}

const quoteLine = { label: "Audit", quantity: 2, unitPrice: 150 };

test("devis lookup is scoped to the authenticated user", async () => {
  const findFirst = mockFn(async () => null);
  const app = await buildRouteApp(devisRoutes, "/api/devis", {
    devis: { findFirst },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/devis/devis-other" });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, { id: "devis-other", userId: "user-a" });
  });
});

test("devis creation rejects a client that does not belong to the user", async () => {
  const clientFindFirst = mockFn(async () => null);
  const create = mockFn(async () => {
    throw new Error("devis.create should not be called");
  });
  const app = await buildRouteApp(devisRoutes, "/api/devis", {
    client: { findFirst: clientFindFirst },
    devis: { findFirst: mockFn(async () => null), create },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/devis",
      payload: {
        status: "brouillon",
        amount: 9999,
        clientId: "client-other",
        lines: [quoteLine],
      },
    });

    assert.equal(response.statusCode, 400);
    assert.deepEqual(clientFindFirst.calls[0][0].where, { id: "client-other", userId: "user-a" });
    assert.equal(create.calls.length, 0);
  });
});

test("devis creation recomputes amount from server-side lines", async () => {
  const create = mockFn(async (args) => ({
    id: "devis-1",
    number: args.data.number,
    status: args.data.status,
    amount: args.data.amount,
    clientId: args.data.clientId,
    userId: args.data.userId,
    client: { id: args.data.clientId },
    lines: args.data.lines.create,
  }));
  const app = await buildRouteApp(devisRoutes, "/api/devis", {
    client: { findFirst: mockFn(async () => ({ id: "client-a" })) },
    devis: { findFirst: mockFn(async () => null), create },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/devis",
      payload: {
        status: "brouillon",
        amount: 9999,
        clientId: "client-a",
        lines: [quoteLine, { label: "Support", quantity: 1, unitPrice: 50 }],
      },
    });

    assert.equal(response.statusCode, 201);
    assert.equal(create.calls[0][0].data.amount, 350);
    assert.equal(JSON.parse(response.body).amount, 350);
  });
});

test("facture creation rejects a source devis outside the user scope", async () => {
  const devisFindFirst = mockFn(async () => null);
  const factureCreate = mockFn(async () => {
    throw new Error("facture.create should not be called");
  });
  const app = await buildRouteApp(factureRoutes, "/api/factures", {
    client: { findFirst: mockFn(async () => ({ id: "client-a" })) },
    devis: { findFirst: devisFindFirst },
    facture: { findFirst: mockFn(async () => null), create: factureCreate },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures",
      payload: {
        status: "brouillon",
        amount: 9999,
        clientId: "client-a",
        devisId: "devis-other",
        lines: [quoteLine],
      },
    });

    assert.equal(response.statusCode, 400);
    assert.deepEqual(devisFindFirst.calls[0][0].where, { id: "devis-other", userId: "user-a" });
    assert.equal(factureCreate.calls.length, 0);
  });
});

test("facture creation rejects a source devis attached to another client", async () => {
  const app = await buildRouteApp(factureRoutes, "/api/factures", {
    client: { findFirst: mockFn(async () => ({ id: "client-a" })) },
    devis: {
      findFirst: mockFn(async () => ({
        id: "devis-a",
        clientId: "client-other",
        facture: null,
      })),
    },
    facture: {
      findFirst: mockFn(async () => null),
      create: mockFn(async () => {
        throw new Error("facture.create should not be called");
      }),
    },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures",
      payload: {
        status: "brouillon",
        amount: 9999,
        clientId: "client-a",
        devisId: "devis-a",
        lines: [quoteLine],
      },
    });

    assert.equal(response.statusCode, 400);
    assert.match(JSON.parse(response.body).error, /client de la facture/i);
  });
});

test("an issued facture cannot be edited", async () => {
  const update = mockFn(async () => {
    throw new Error("facture.update should not be called");
  });
  const app = await buildRouteApp(factureRoutes, "/api/factures", {
    facture: {
      findFirst: mockFn(async () => ({ id: "facture-1", status: "envoyée" })),
      update,
    },
    client: { findFirst: mockFn(async () => ({ id: "client-a" })) },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/factures/facture-1",
      payload: {
        status: "envoyée",
        amount: 100,
        clientId: "client-a",
        lines: [quoteLine],
      },
    });

    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /ne peut plus être modifiée/i);
    assert.equal(update.calls.length, 0);
  });
});

test("an issued facture cannot be deleted", async () => {
  const deleteFn = mockFn(async () => {
    throw new Error("facture.delete should not be called");
  });
  const app = await buildRouteApp(factureRoutes, "/api/factures", {
    facture: {
      findFirst: mockFn(async () => ({ id: "facture-1", status: "payée" })),
      delete: deleteFn,
    },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "DELETE", url: "/api/factures/facture-1" });

    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /ne peut plus être supprimée/i);
    assert.equal(deleteFn.calls.length, 0);
  });
});

test("bulk delete only removes draft factures and reports skipped ones", async () => {
  let deletedIds: string[] = [];
  const app = await buildRouteApp(factureRoutes, "/api/factures", {
    facture: {
      findMany: mockFn(async () => [
        { id: "f-draft", status: "brouillon" },
        { id: "f-sent", status: "envoyée" },
      ]),
    },
    factureLine: { deleteMany: mockFn(async () => ({ count: 0 })) },
    $transaction: mockFn(async (fn: any) =>
      fn({
        factureLine: { deleteMany: mockFn(async () => ({ count: 0 })) },
        facture: { deleteMany: mockFn(async (args: any) => { deletedIds = args.where.id.in; return { count: deletedIds.length }; }) },
      }),
    ),
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures/bulk/delete",
      payload: { ids: ["f-draft", "f-sent"] },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body), { deleted: 1, skipped: 1 });
    assert.deepEqual(deletedIds, ["f-draft"]);
  });
});

test("login returns an httpOnly session cookie instead of a JSON token", async () => {
  const passwordHash = await bcrypt.hash("correct horse", 4);
  const user = {
    id: "user-a",
    email: "hello@example.com",
    passwordHash,
    name: "Hello",
    initials: "HE",
    defaultCurrency: "EUR",
  };
  const findUnique = mockFn(async () => user);
  const app = await buildAuthApp({ user: { findUnique } });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: " Hello@Example.com ", password: "correct horse" },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).token, undefined);
    assert.deepEqual(findUnique.calls[0][0], { where: { email: "hello@example.com" } });
    assert.match(String(response.headers["set-cookie"]), /otabill_session=.*HttpOnly.*SameSite=Lax/);
  });
});

test("auth/me accepts the httpOnly session cookie", async () => {
  const user = {
    id: "user-a",
    email: "hello@example.com",
    name: "Hello",
    initials: "HE",
    defaultCurrency: "EUR",
  };
  const app = await buildAuthApp({ user: { findUnique: mockFn(async () => user) } });

  await withApp(app, async () => {
    const token = app.jwt.sign({ userId: "user-a" });
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: `otabill_session=${encodeURIComponent(token)}` },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).id, "user-a");
  });
});

test("logout clears the session cookie", async () => {
  const app = await buildAuthApp({ user: { findUnique: mockFn(async () => null) } });

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/logout" });

    assert.equal(response.statusCode, 204);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=.*Max-Age=0/);
  });
});
