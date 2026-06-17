import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import jwt from "@fastify/jwt";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.js";
import { createSessionCookie, readSessionCookie } from "../utils/sessionCookie.js";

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

async function buildAuthApp(prisma: any) {
  const app = Fastify({ logger: false });
  await app.register(jwt, {
    secret: "test-secret",
    sign: { expiresIn: "7d" },
  });
  app.decorate("prisma", prisma);
  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      const sessionToken = readSessionCookie(request.headers.cookie);
      if (!sessionToken) throw new Error("Missing session cookie");

      request.user = await app.jwt.verify(sessionToken);
    } catch {
      return reply.code(401).send({ error: "Non authentifie." });
    }
  });
  await app.register(authRoutes, { prefix: "/api/auth" });
  return app;
}

const user = {
  id: "user-a",
  email: "hello@example.com",
  name: "Hello",
  initials: "HE",
  defaultCurrency: "EUR",
};

function signedToken(payload: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const data = `${header}.${body}`;
  const signature = createHmac("sha256", "test-secret").update(data).digest("base64url");
  return `${data}.${signature}`;
}

test("auth/me authenticates with an httpOnly session cookie", async () => {
  const findUnique = mockFn(async () => user);
  const app = await buildAuthApp({ user: { findUnique } });

  await withApp(app, async () => {
    const token = app.jwt.sign({ userId: "user-a" });
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: createSessionCookie(token) },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).id, "user-a");
    assert.deepEqual(findUnique.calls[0][0], { where: { id: "user-a" } });
    assert.equal(response.headers["set-cookie"], undefined);
  });
});

test("auth/me rejects a legacy bearer token without a session cookie", async () => {
  const findUnique = mockFn(async () => user);
  const app = await buildAuthApp({ user: { findUnique } });

  await withApp(app, async () => {
    const token = app.jwt.sign({ userId: "user-a" });
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });

    assert.equal(response.statusCode, 401);
    assert.equal(response.headers["set-cookie"], undefined);
    assert.equal(findUnique.calls.length, 0);
  });
});

test("auth/me rejects an invalid session cookie", async () => {
  const findUnique = mockFn(async () => user);
  const app = await buildAuthApp({ user: { findUnique } });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: "otabill_session=not-a-jwt" },
    });

    assert.equal(response.statusCode, 401);
    assert.equal(findUnique.calls.length, 0);
  });
});

test("auth/me rejects an expired session cookie", async () => {
  const findUnique = mockFn(async () => user);
  const app = await buildAuthApp({ user: { findUnique } });

  await withApp(app, async () => {
    const expiredToken = signedToken({ userId: "user-a", exp: Math.floor(Date.now() / 1000) - 60 });
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: `otabill_session=${encodeURIComponent(expiredToken)}` },
    });

    assert.equal(response.statusCode, 401);
    assert.equal(findUnique.calls.length, 0);
  });
});
