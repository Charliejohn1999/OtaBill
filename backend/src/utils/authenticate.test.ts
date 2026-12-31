import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import { hashSessionToken } from "../services/sessions.js";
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

async function buildApp(session: { findUnique: MockFn; update?: MockFn }) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", { session: { update: mockFn(async () => ({})), ...session } } as any);
  app.decorate("authenticate", createAuthenticate(app));
  app.get("/protected", { preHandler: [(app as any).authenticate] }, async (request: any) => ({
    userId: request.user.userId,
    sessionId: request.user.sessionId,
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

const TOKEN = "opaque-session-token-for-tests";

function liveSession(overrides: Record<string, unknown> = {}) {
  return {
    id: "sess-1",
    tokenHash: hashSessionToken(TOKEN),
    userId: "user-a",
    expiresAt: new Date(Date.now() + config.sessionTtlSeconds * 1000),
    createdAt: new Date(),
    revokedAt: null,
    user: { status: "ACTIVE", emailVerified: true },
    ...overrides,
  };
}

test("authenticate accepts a valid session and looks it up by token hash", async () => {
  const findUnique = mockFn(async () => liveSession());
  const app = await buildApp({ findUnique });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.userId, "user-a");
    assert.equal(body.sessionId, "sess-1");
    assert.equal(findUnique.calls[0][0].where.tokenHash, hashSessionToken(TOKEN));
  });
});

test("authenticate rejects an unknown session and clears the cookie", async () => {
  const findUnique = mockFn(async () => null);
  const app = await buildApp({ findUnique });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 401);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=;.*Max-Age=0/);
  });
});

test("authenticate rejects a revoked session", async () => {
  const findUnique = mockFn(async () => liveSession({ revokedAt: new Date() }));
  const app = await buildApp({ findUnique });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 401);
  });
});

test("authenticate rejects an expired session", async () => {
  const findUnique = mockFn(async () => liveSession({ expiresAt: new Date(Date.now() - 1000) }));
  const app = await buildApp({ findUnique });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 401);
  });
});

test("authenticate rejects a suspended account, revokes its session and clears the cookie", async () => {
  const findUnique = mockFn(async () => liveSession({ user: { status: "SUSPENDED", emailVerified: true } }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 403);
    assert.equal(update.calls[0][0].where.id, "sess-1");
    assert.ok(update.calls[0][0].data.revokedAt instanceof Date);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=;.*Max-Age=0/);
  });
});

test("authenticate rejects an unverified account and revokes its legacy session", async () => {
  const findUnique = mockFn(async () => liveSession({ user: { status: "ACTIVE", emailVerified: false } }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 403);
    assert.equal(JSON.parse(response.body).code, "EMAIL_NOT_VERIFIED");
    assert.equal(update.calls[0][0].where.id, "sess-1");
    assert.ok(update.calls[0][0].data.revokedAt instanceof Date);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=;.*Max-Age=0/);
  });
});

test("authenticate rejects a request without session cookie before touching the database", async () => {
  const findUnique = mockFn(async () => liveSession());
  const app = await buildApp({ findUnique });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/protected" });

    assert.equal(response.statusCode, 401);
    assert.equal(findUnique.calls.length, 0);
  });
});

test("authenticate extends the session past half of its lifetime and re-sends the cookie", async () => {
  // Il reste 10 % de la durée de vie : le glissement doit se déclencher.
  const nearlyExpired = new Date(Date.now() + config.sessionTtlSeconds * 0.1 * 1000);
  const findUnique = mockFn(async () => liveSession({ expiresAt: nearlyExpired }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(update.calls[0][0].where.id, "sess-1");
    assert.ok(update.calls[0][0].data.expiresAt > nearlyExpired);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=/);
  });
});

test("authenticate does not touch the database for a fresh session", async () => {
  const findUnique = mockFn(async () => liveSession());
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/protected",
      headers: { cookie: createSessionCookie(TOKEN) },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(update.calls.length, 0);
    assert.equal(response.headers["set-cookie"], undefined);
  });
});

// Audit de décembre 2026, SEC-05 : une session a aussi un âge maximal.
const DAY_MS = 24 * 60 * 60 * 1000;
const maxAgeMs = config.sessionMaxAgeSeconds * 1000;

test("SEC-05 a session older than the maximum age is refused even though activity kept pushing its expiry", async () => {
  const findUnique = mockFn(async () => liveSession({
    createdAt: new Date(Date.now() - maxAgeMs - 60_000),
    // Échéance repoussée par l'ancien glissement, bien au-delà de l'âge maximal.
    expiresAt: new Date(Date.now() + 10 * DAY_MS),
  }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/protected", headers: { cookie: createSessionCookie(TOKEN) } });
    assert.equal(response.statusCode, 401);
    assert.match(String(response.headers["set-cookie"]), /otabill_session=;.*Max-Age=0/);
    assert.equal(update.calls.length, 0);
  });
});

test("SEC-05 the renewal stops at the maximum age and the cookie lives no longer than the session", async () => {
  const createdAt = new Date(Date.now() - maxAgeMs + 2 * DAY_MS);
  const findUnique = mockFn(async () => liveSession({ createdAt, expiresAt: new Date(Date.now() + DAY_MS) }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/protected", headers: { cookie: createSessionCookie(TOKEN) } });
    assert.equal(response.statusCode, 200);
    assert.equal(update.calls.length, 1);
    assert.equal(update.calls[0][0].data.expiresAt.getTime(), createdAt.getTime() + maxAgeMs);
    const maxAge = Number(String(response.headers["set-cookie"]).match(/Max-Age=(\d+)/)?.[1]);
    assert.ok(maxAge <= 2 * 24 * 60 * 60 && maxAge > 2 * 24 * 60 * 60 - 60, `cookie Max-Age ${maxAge}`);
  });
});

test("SEC-05 a session already at its maximum age is neither rewritten nor given a new cookie", async () => {
  const createdAt = new Date(Date.now() - maxAgeMs + DAY_MS);
  const findUnique = mockFn(async () => liveSession({ createdAt, expiresAt: new Date(createdAt.getTime() + maxAgeMs) }));
  const update = mockFn(async () => ({}));
  const app = await buildApp({ findUnique, update });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/protected", headers: { cookie: createSessionCookie(TOKEN) } });
    assert.equal(response.statusCode, 200);
    assert.equal(update.calls.length, 0);
    assert.equal(response.headers["set-cookie"], undefined);
  });
});

test("SEC-05 a new cookie never outlives the shorter of the two limits", () => {
  const maxAge = Number(createSessionCookie(TOKEN).match(/Max-Age=(\d+)/)?.[1]);
  assert.equal(maxAge, Math.min(config.sessionTtlSeconds, config.sessionMaxAgeSeconds));
});
