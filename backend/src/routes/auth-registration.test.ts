import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import bcrypt from "bcryptjs";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { makeAuthRoutes } from "./auth.js";

type MockFn<T = unknown> = ((...args: any[]) => Promise<T>) & { calls: any[][] };

function mockFn<T = unknown>(implementation: (...args: any[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: any[]) => {
    fn.calls.push(args);
    return implementation(...args);
  }) as MockFn<T>;
  fn.calls = [];
  return fn;
}

const googleStub = {
  authorizationUrl: () => "https://example.test/oauth",
  profileFromCode: async () => { throw new Error("not used"); },
};

function mailer() {
  const sent: any[] = [];
  return {
    sent,
    send: async (message: any) => {
      sent.push(message);
      return { id: "mail-test" };
    },
  };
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

async function buildApp(prisma: any, mode: "open" | "closed", testMailer = mailer()) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", { loginThrottle: fakeLoginThrottle(), ...prisma });
  app.decorate("authenticate", async () => {});
  await app.register(makeAuthRoutes(googleStub, testMailer as any, mode), { prefix: "/api/auth" });
  return { app, testMailer };
}

async function withApp(app: FastifyInstance, run: () => Promise<void>) {
  try {
    await app.ready();
    await run();
  } finally {
    await app.close();
  }
}

const registrationPayload = {
  email: "new@example.test",
  password: "correct horse battery staple",
  name: "New User",
  initials: "NU",
};

test("backend registration is denied before any database work when closed", async () => {
  const findUnique = mockFn(async () => { throw new Error("database must not be queried"); });
  const { app } = await buildApp({ user: { findUnique } }, "closed");

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/register", payload: registrationPayload });
    assert.equal(response.statusCode, 403);
    assert.equal(JSON.parse(response.body).code, "REGISTRATION_CLOSED");
    assert.equal(findUnique.calls.length, 0);
    assert.equal(response.headers["set-cookie"], undefined);
  });
});

test("open registration creates an unverified account but no authenticated session", async () => {
  const createdUser = { id: "user-new", ...registrationPayload, passwordHash: "hash", emailVerified: false, status: "ACTIVE" };
  const tokenCreate = mockFn(async (args: any) => ({ id: "verify-1", ...args.data }));
  const sessionCreate = mockFn(async () => { throw new Error("session must not be created"); });
  const prisma = {
    user: {
      findUnique: mockFn(async () => null),
      create: mockFn(async () => createdUser),
    },
    emailVerificationToken: {
      deleteMany: mockFn(async () => ({ count: 0 })),
      create: tokenCreate,
    },
    session: { create: sessionCreate },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const { app, testMailer } = await buildApp(prisma, "open");

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/register", payload: registrationPayload });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(JSON.parse(response.body), { verificationRequired: true });
    assert.equal(response.headers["set-cookie"], undefined);
    assert.equal(sessionCreate.calls.length, 0);
    assert.equal(testMailer.sent.length, 1);
    const token = testMailer.sent[0].text.match(/verify_token=([A-Za-z0-9_-]+)/)?.[1];
    assert.ok(token);
    assert.equal(tokenCreate.calls[0][0].data.tokenHash, createHash("sha256").update(token!).digest("hex"));
  });
});

test("password login rejects an unverified account without creating a session", async () => {
  const passwordHash = await bcrypt.hash("correct horse", 4);
  const sessionCreate = mockFn(async () => { throw new Error("session must not be created"); });
  const { app } = await buildApp({
    user: { findUnique: mockFn(async () => ({
      id: "user-unverified", email: "pending@example.test", passwordHash,
      name: "Pending", initials: "PE", status: "ACTIVE", emailVerified: false,
    })) },
    session: { create: sessionCreate },
  }, "closed");

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "pending@example.test", password: "correct horse" },
    });
    assert.equal(response.statusCode, 403);
    assert.equal(JSON.parse(response.body).code, "EMAIL_NOT_VERIFIED");
    assert.equal(sessionCreate.calls.length, 0);
    assert.equal(response.headers["set-cookie"], undefined);
  });
});

test("resend verification has a uniform 204 response and rotates the active token", async () => {
  const user = { id: "user-pending", email: "pending@example.test", name: "Pending", status: "ACTIVE", emailVerified: false };
  const deleteMany = mockFn(async () => ({ count: 1 }));
  const create = mockFn(async () => ({}));
  const prisma = {
    user: { findUnique: mockFn(async () => user) },
    emailVerificationToken: { deleteMany, create },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const { app, testMailer } = await buildApp(prisma, "closed");

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/resend-verification",
      payload: { email: "pending@example.test" },
    });
    assert.equal(response.statusCode, 204);
    assert.equal(testMailer.sent.length, 1);
    assert.deepEqual(deleteMany.calls[0][0].where, { userId: user.id, usedAt: null });
  });
});

// Audit de décembre 2026, SEC-07 : l'inscription ne révèle plus qu'une
// adresse possède déjà un compte.
test("open registration answers the same for an existing address and warns its owner by email", async () => {
  const existingUser = { id: "user-existing", email: "new@example.test", name: "Déjà Client", passwordHash: "hash", emailVerified: true, status: "ACTIVE" };
  const create = mockFn(async () => { throw new Error("user must not be created twice"); });
  const { app, testMailer } = await buildApp({
    user: { findUnique: mockFn(async () => existingUser), create },
  }, "open");

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/register", payload: registrationPayload });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(JSON.parse(response.body), { verificationRequired: true });
    assert.equal(create.calls.length, 0);
    assert.equal(response.headers["set-cookie"], undefined);
    assert.equal(testMailer.sent.length, 1);
    assert.equal(testMailer.sent[0].to, "new@example.test");
    assert.match(testMailer.sent[0].subject, /déjà un compte/);
    assert.doesNotMatch(testMailer.sent[0].text, /verify_token/);
  });
});

test("registration and login refuse oversized passwords before hashing", async () => {
  const findUnique = mockFn(async () => { throw new Error("database must not be queried"); });
  const { app } = await buildApp({ user: { findUnique } }, "open");

  await withApp(app, async () => {
    const huge = "x".repeat(201);
    const register = await app.inject({ method: "POST", url: "/api/auth/register", payload: { ...registrationPayload, password: huge } });
    assert.equal(register.statusCode, 400);
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "new@example.test", password: huge } });
    assert.equal(login.statusCode, 400);
    assert.equal(findUnique.calls.length, 0);
  });
});
