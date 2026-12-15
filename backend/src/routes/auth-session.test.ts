import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.js";
import { createAuthenticate } from "../utils/authenticate.js";
import { hashSessionToken } from "../services/sessions.js";
import { createSessionCookie } from "../utils/sessionCookie.js";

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
  app.decorate("prisma", prisma);
  app.decorate("authenticate", createAuthenticate(app));
  await app.register(authRoutes, { prefix: "/api/auth" });
  return app;
}

const TOKEN = "opaque-route-session-token";
const user = {
  id: "user-a",
  email: "hello@example.com",
  emailVerified: true,
  name: "Hello",
  initials: "HE",
  defaultCurrency: "EUR",
};

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "session-a",
    userId: user.id,
    tokenHash: hashSessionToken(TOKEN),
    expiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date(),
    revokedAt: null,
    user: { status: "ACTIVE", emailVerified: true },
    ...overrides,
  };
}

function prismaFor(foundSession: unknown) {
  return {
    session: {
      findUnique: mockFn(async () => foundSession),
      update: mockFn(async () => ({})),
    },
    user: { findUnique: mockFn(async () => user) },
  };
}

test("auth/me authenticates with an opaque httpOnly session cookie", async () => {
  const prisma = prismaFor(session());
  const app = await buildAuthApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).id, "user-a");
    assert.equal(prisma.session.findUnique.calls[0][0].where.tokenHash, hashSessionToken(TOKEN));
    assert.deepEqual(prisma.user.findUnique.calls[0][0], { where: { id: "user-a" } });
  });
});

test("auth/me rejects a legacy bearer token without reading the database", async () => {
  const prisma = prismaFor(session());
  const app = await buildAuthApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: "Bearer legacy.jwt.value" },
    });

    assert.equal(response.statusCode, 401);
    assert.equal(prisma.session.findUnique.calls.length, 0);
    assert.equal(prisma.user.findUnique.calls.length, 0);
  });
});

test("auth/me rejects an unknown opaque session", async () => {
  const prisma = prismaFor(null);
  const app = await buildAuthApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: createSessionCookie(TOKEN) },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(prisma.user.findUnique.calls.length, 0);
  });
});

test("auth/me rejects an expired opaque session", async () => {
  const prisma = prismaFor(session({ expiresAt: new Date(Date.now() - 1_000) }));
  const app = await buildAuthApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: createSessionCookie(TOKEN) },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(prisma.user.findUnique.calls.length, 0);
  });
});
