import assert from "node:assert/strict";
import test from "node:test";
import jwt from "@fastify/jwt";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { createAuthenticate } from "./authenticate.js";
import { createSessionCookie } from "./sessionCookie.js";

type MockFn<T = unknown> = ((...args: any[]) => Promise<T>) & { calls: any[][] };

function mockFn<T = unknown>(implementation: (...args: any[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: any[]) => {
    fn.calls.push(args);
    return implementation(...args);
  }) as MockFn<T>;
  fn.calls = [];
  return fn;
}

async function buildApp(findUnique: MockFn) {
  const app = Fastify({ logger: false });
  await app.register(jwt, { secret: "test-secret", sign: { expiresIn: "30d" } });
  app.decorate("prisma", { user: { findUnique } } as any);
  app.decorate("authenticate", createAuthenticate(app));
  app.get("/protected", { preHandler: [(app as any).authenticate] }, async (request: any) => ({
    userId: request.user.userId,
  }));
  await app.ready();
  return app;
}

async function withApp(app: FastifyInstance, run: () => Promise<void>) {
  try {
    await run();
  } finally {
    await app.close();
  }
}

test("authenticate accepts an active account", async () => {
  const findUnique = mockFn(async () => ({ status: "ACTIVE" }));
  const app = await buildApp(findUnique);

  await withApp(app, async () => {
    const token = (app as any).jwt.sign({ userId: "user-a" });
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(token) },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).userId, "user-a");
    assert.equal(findUnique.calls[0][0].where.id, "user-a");
  });
});

test("authenticate rejects a suspended account and clears the session cookie", async () => {
  const findUnique = mockFn(async () => ({ status: "SUSPENDED" }));
  const app = await buildApp(findUnique);

  await withApp(app, async () => {
    const token = (app as any).jwt.sign({ userId: "user-a" });
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(token) },
    });

    assert.equal(response.statusCode, 403);
    const setCookie = String(response.headers["set-cookie"]);
    assert.match(setCookie, /otabill_session=;/);
    assert.match(setCookie, /Max-Age=0/);
  });
});

test("authenticate rejects a deleted account with 401", async () => {
  const findUnique = mockFn(async () => null);
  const app = await buildApp(findUnique);

  await withApp(app, async () => {
    const token = (app as any).jwt.sign({ userId: "user-gone" });
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(token) },
    });

    assert.equal(response.statusCode, 401);
  });
});

test("authenticate rejects a request without session cookie before touching the database", async () => {
  const findUnique = mockFn(async () => ({ status: "ACTIVE" }));
  const app = await buildApp(findUnique);

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/protected" });

    assert.equal(response.statusCode, 401);
    assert.equal(findUnique.calls.length, 0);
  });
});

test("authenticate renews the session cookie past half of its lifetime", async () => {
  const findUnique = mockFn(async () => ({ status: "ACTIVE" }));
  const app = await buildApp(findUnique);

  await withApp(app, async () => {
    // Jeton signé avec une expiration proche : reste 10 % de la durée de vie.
    const now = Math.floor(Date.now() / 1000);
    const shortLived = (app as any).jwt.sign({ userId: "user-a", exp: now + 60 }, { noTimestamp: false });
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(shortLived) },
    });

    assert.equal(response.statusCode, 200);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=/);
  });
});
