import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import { aiRoutes } from "./ai.js";
import { clientRoutes } from "./clients.js";
import { documentSettingsRoutes } from "./documentSettings.js";
import { searchRoutes } from "./search.js";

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

async function buildRouteApp(route: FastifyPluginAsync, prefix: string, prisma: any, userId = "user-a") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId };
  });
  await app.register(route, { prefix });
  return app;
}

const draft = {
  id: "draft-a",
  intent: "draft_devis",
  prompt: "Build a quote",
  result: { quote: { lines: [] } },
  title: "Draft",
  totalAmount: 0,
  status: "draft",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  usedAt: null,
  devisId: null,
};

test("client list is scoped to the authenticated user", async () => {
  const findMany = mockFn(async () => []);
  const app = await buildRouteApp(clientRoutes, "/api/clients", {
    client: { findMany },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/clients" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(findMany.calls[0][0].where, { userId: "user-a" });
  });
});

test("client lookup is scoped to the authenticated user", async () => {
  const findFirst = mockFn(async () => null);
  const app = await buildRouteApp(clientRoutes, "/api/clients", {
    client: { findFirst },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/clients/client-other" });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, { id: "client-other", userId: "user-a" });
  });
});

test("client update refuses records outside the user scope", async () => {
  const findFirst = mockFn(async () => null);
  const update = mockFn(async () => {
    throw new Error("client.update should not be called");
  });
  const app = await buildRouteApp(clientRoutes, "/api/clients", {
    client: { findFirst, update },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/clients/client-other",
      payload: { name: "Outside client" },
    });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, { id: "client-other", userId: "user-a" });
    assert.equal(update.calls.length, 0);
  });
});

test("AI draft list is scoped to the authenticated user", async () => {
  const findMany = mockFn(async () => []);
  const app = await buildRouteApp(aiRoutes, "/api/ai", {
    aiDraft: { findMany },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/ai/drafts" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(findMany.calls[0][0].where, { userId: "user-a", status: { not: "deleted" } });
  });
});

test("AI draft lookup is scoped to the authenticated user", async () => {
  const findFirst = mockFn(async () => null);
  const app = await buildRouteApp(aiRoutes, "/api/ai", {
    aiDraft: { findFirst },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/ai/drafts/draft-other" });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, {
      id: "draft-other",
      userId: "user-a",
      status: { not: "deleted" },
    });
  });
});

test("AI draft use refuses a devis outside the user scope", async () => {
  const aiDraftFindFirst = mockFn(async () => draft);
  const aiDraftUpdate = mockFn(async () => {
    throw new Error("aiDraft.update should not be called");
  });
  const devisFindFirst = mockFn(async () => null);
  const app = await buildRouteApp(aiRoutes, "/api/ai", {
    aiDraft: { findFirst: aiDraftFindFirst, update: aiDraftUpdate },
    devis: { findFirst: devisFindFirst },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/ai/drafts/draft-a/use",
      payload: { devisId: "devis-other" },
    });

    assert.equal(response.statusCode, 400);
    assert.deepEqual(aiDraftFindFirst.calls[0][0].where, {
      id: "draft-a",
      userId: "user-a",
      status: { not: "deleted" },
    });
    assert.deepEqual(devisFindFirst.calls[0][0].where, { id: "devis-other", userId: "user-a" });
    assert.equal(aiDraftUpdate.calls.length, 0);
  });
});

test("AI draft delete refuses records outside the user scope", async () => {
  const findFirst = mockFn(async () => null);
  const update = mockFn(async () => {
    throw new Error("aiDraft.update should not be called");
  });
  const app = await buildRouteApp(aiRoutes, "/api/ai", {
    aiDraft: { findFirst, update },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "DELETE", url: "/api/ai/drafts/draft-other" });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, {
      id: "draft-other",
      userId: "user-a",
      status: { not: "deleted" },
    });
    assert.equal(update.calls.length, 0);
  });
});

test("document settings read is keyed by the authenticated user", async () => {
  const upsert = mockFn(async (args) => ({ id: "settings-a", userId: args.where.userId }));
  const app = await buildRouteApp(documentSettingsRoutes, "/api/settings", {
    documentSettings: { upsert },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/settings/documents" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(upsert.calls[0][0], {
      where: { userId: "user-a" },
      create: { userId: "user-a", pdfTheme: "default" },
      update: {},
    });
  });
});

test("document settings write cannot override the authenticated user", async () => {
  const upsert = mockFn(async (args) => ({ id: "settings-a", userId: args.where.userId, ...args.update }));
  const app = await buildRouteApp(documentSettingsRoutes, "/api/settings", {
    documentSettings: { upsert },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/settings/documents",
      payload: { primaryColor: "#C2410C", userId: "user-other" },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(upsert.calls[0][0].where, { userId: "user-a" });
    assert.equal(upsert.calls[0][0].create.userId, "user-a");
    assert.equal(upsert.calls[0][0].update.userId, undefined);
    assert.equal(upsert.calls[0][0].update.primaryColor, "#C2410C");
  });
});

test("document settings write is keyed by the authenticated user and active PDF theme", async () => {
  const upsert = mockFn(async (args) => ({ id: "settings-a", userId: args.where.userId, ...args.update }));
  const app = await buildRouteApp(documentSettingsRoutes, "/api/settings", {
    documentSettings: { upsert },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/settings/documents",
      payload: { primaryColor: "#C2410C" },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(upsert.calls[0][0].where, { userId: "user-a" });
    assert.equal(upsert.calls[0][0].create.userId, "user-a");
    assert.equal(upsert.calls[0][0].update.userId, undefined);
    assert.equal(upsert.calls[0][0].update.pdfTheme, "default");
    assert.equal(upsert.calls[0][0].update.primaryColor, "#C2410C");
  });
});

test("document settings reject a remote logo before Prisma is called", async () => {
  const upsert = mockFn(async () => ({}));
  const app = await buildRouteApp(documentSettingsRoutes, "/api/settings", {
    documentSettings: { upsert },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/settings/documents",
      payload: { logoImage: "http://169.254.169.254/latest/meta-data" },
    });
    assert.equal(response.statusCode, 422);
    assert.match(JSON.parse(response.body).error, /jamais une URL/);
    assert.equal(upsert.calls.length, 0);
  });
});

test("global search scopes every queried model to the authenticated user", async () => {
  const clientFindMany = mockFn(async () => [{ id: "client-a", name: "Acme" }]);
  const devisFindMany = mockFn(async () => []);
  const factureFindMany = mockFn(async () => []);
  const app = await buildRouteApp(searchRoutes, "/api/search", {
    client: { findMany: clientFindMany },
    devis: { findMany: devisFindMany },
    facture: { findMany: factureFindMany },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/search?q=acme" });

    assert.equal(response.statusCode, 200);
    assert.equal(clientFindMany.calls[0][0].where.userId, "user-a");
    assert.equal(devisFindMany.calls[0][0].where.userId, "user-a");
    assert.equal(factureFindMany.calls[0][0].where.userId, "user-a");
    assert.ok(devisFindMany.calls[0][0].where.OR.some((condition: any) => condition.clientId?.in?.includes("client-a")));
    assert.ok(factureFindMany.calls[0][0].where.OR.some((condition: any) => condition.clientId?.in?.includes("client-a")));
  });
});
