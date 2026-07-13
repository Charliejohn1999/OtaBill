import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { devisRoutes } from "./devis.js";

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

async function buildApp(prisma: any, userId = "user-a") {
  const app = Fastify({ logger: false });
  const tx = {
    ...prisma,
    devis: { findFirst: mockFn(async () => ({ id: "d1" })), ...prisma.devis },
    devisAttachment: {
      aggregate: mockFn(async () => ({ _count: { _all: 0 }, _sum: { size: null } })),
      count: mockFn(async () => 0),
      ...prisma.devisAttachment,
    },
    $executeRaw: mockFn(async () => 1),
  };
  app.decorate("prisma", {
    ...tx,
    $transaction: async (callback: (transaction: any) => Promise<unknown>) => callback(tx),
  });
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId };
  });
  await app.register(devisRoutes, { prefix: "/api/devis" });
  return app;
}

// 1px PNG (base64). Decodes to a small valid binary payload.
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function storedAttachment(overrides: Record<string, unknown> = {}) {
  const data = new Uint8Array([1, 2, 3]);
  return {
    id: "a1",
    filename: "proof.png",
    mimeType: "image/png",
    size: data.length,
    data,
    sha256: null,
    storageBackend: "postgres",
    storageKey: "tenants/user-a/devis/d1/attachments/a1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

test("upload rejects SVG (script-capable type)", async () => {
  const create = mockFn(async () => ({}));
  const app = await buildApp({
    devis: { findFirst: mockFn(async () => ({ id: "d1" })) },
    devisAttachment: { create },
  });

  await withApp(app, async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/devis/d1/attachments",
      payload: { filename: "x.svg", mimeType: "image/svg+xml", data: PNG_BASE64 },
    });
    assert.equal(res.statusCode, 415);
    assert.equal(create.calls.length, 0);
  });
});

test("upload rejects HTML", async () => {
  const create = mockFn(async () => ({}));
  const app = await buildApp({
    devis: { findFirst: mockFn(async () => ({ id: "d1" })) },
    devisAttachment: { create },
  });

  await withApp(app, async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/devis/d1/attachments",
      payload: { filename: "x.html", mimeType: "text/html", data: PNG_BASE64 },
    });
    assert.equal(res.statusCode, 415);
    assert.equal(create.calls.length, 0);
  });
});

test("upload accepts PNG and stores decoded bytes", async () => {
  const expected = Buffer.from(PNG_BASE64, "base64");
  const create = mockFn(async () => ({
    id: "a1", filename: "x.png", mimeType: "image/png", size: expected.length, createdAt: new Date("2026-01-01T00:00:00.000Z"),
  }));
  const app = await buildApp({
    devis: { findFirst: mockFn(async () => ({ id: "d1" })) },
    devisAttachment: { create },
  });

  await withApp(app, async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/devis/d1/attachments",
      payload: { filename: "x.png", mimeType: "image/png", data: PNG_BASE64 },
    });
    assert.equal(res.statusCode, 201);
    assert.equal(create.calls.length, 1);
    const arg = create.calls[0][0];
    assert.equal(arg.data.size, expected.length, "size matches decoded length");
    assert.ok(arg.data.data instanceof Uint8Array, "binary stored as Uint8Array");
    assert.equal(arg.data.devisId, "d1");
    assert.match(arg.data.sha256, /^[0-9a-f]{64}$/);
    assert.match(arg.data.storageKey, /^tenants\/user-a\/devis\/d1\/attachments\//);
  });
});

test("upload is scoped to the owner (404 on someone else's devis)", async () => {
  const create = mockFn(async () => ({}));
  const findFirst = mockFn(async () => null);
  const app = await buildApp({
    devis: { findFirst },
    devisAttachment: { create },
  });

  await withApp(app, async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/devis/d1/attachments",
      payload: { filename: "x.png", mimeType: "image/png", data: PNG_BASE64 },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(create.calls.length, 0);
    assert.deepEqual(findFirst.calls[0][0].where, { id: "d1", userId: "user-a" });
  });
});

test("download serves a safe image inline with nosniff", async () => {
  const app = await buildApp({
    devisAttachment: {
      findFirst: mockFn(async () => storedAttachment()),
    },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["content-type"], "image/png");
    assert.match(String(res.headers["content-disposition"]), /^inline/);
  });
});

test("download forces attachment when ?download=1", async () => {
  const app = await buildApp({
    devisAttachment: {
      findFirst: mockFn(async () => storedAttachment()),
    },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1?download=1" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/octet-stream");
    assert.match(String(res.headers["content-disposition"]), /^attachment/);
  });
});

test("PDF attachments are never rendered inline", async () => {
  const data = new Uint8Array(Buffer.from("%PDF-1.4"));
  const app = await buildApp({
    devisAttachment: {
      findFirst: mockFn(async () => storedAttachment({
        filename: "preuve.pdf", mimeType: "application/pdf", size: data.length, data,
      })),
    },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/octet-stream");
    assert.match(String(res.headers["content-disposition"]), /^attachment/);
  });
});

test("download refuses bytes that do not match the stored SHA-256", async () => {
  const app = await buildApp({
    devisAttachment: {
      findFirst: mockFn(async () => storedAttachment({ sha256: "0".repeat(64) })),
    },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 500);
    assert.match(res.json().error, /intégrité/i);
  });
});

test("download never serves a non-safe stored type inline (defense in depth)", async () => {
  const app = await buildApp({
    devisAttachment: {
      findFirst: mockFn(async () => storedAttachment({
        filename: "x.html", mimeType: "text/html", size: 2, data: new Uint8Array([60, 33]),
      })),
    },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/octet-stream");
    assert.match(String(res.headers["content-disposition"]), /^attachment/);
  });
});

test("download is scoped to the owner", async () => {
  const findFirst = mockFn(async () => null);
  const app = await buildApp({ devisAttachment: { findFirst } });

  await withApp(app, async () => {
    const res = await app.inject({ method: "GET", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 404);
    assert.deepEqual(findFirst.calls[0][0].where, {
      id: "a1",
      devis: { id: "d1", userId: "user-a" },
    });
  });
});

test("delete is scoped to the owner and returns 204", async () => {
  const del = mockFn(async () => ({}));
  const findFirst = mockFn(async () => ({ id: "a1" }));
  const app = await buildApp({ devisAttachment: { findFirst, delete: del } });

  await withApp(app, async () => {
    const res = await app.inject({ method: "DELETE", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 204);
    assert.deepEqual(findFirst.calls[0][0].where, {
      id: "a1",
      devis: { id: "d1", userId: "user-a" },
    });
    assert.equal(del.calls.length, 1);
  });
});

test("delete returns 404 when the attachment is not found for this user", async () => {
  const del = mockFn(async () => ({}));
  const app = await buildApp({
    devisAttachment: { findFirst: mockFn(async () => null), delete: del },
  });

  await withApp(app, async () => {
    const res = await app.inject({ method: "DELETE", url: "/api/devis/d1/attachments/a1" });
    assert.equal(res.statusCode, 404);
    assert.equal(del.calls.length, 0);
  });
});
