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

async function withApp(app: FastifyInstance, run: () => Promise<void>) {
  try {
    await app.ready();
    await run();
  } finally {
    await app.close();
  }
}

function makeMailer() {
  const sent: any[] = [];
  return {
    sent,
    send: async (mail: any) => {
      sent.push(mail);
    },
  };
}

const googleStub = {
  authorizationUrl: () => "https://example.com",
  profileFromCode: async () => {
    throw new Error("not used");
  },
} as any;

async function buildApp(prisma: any, mailer: any) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.decorate("authenticate", async () => {});
  await app.register(makeAuthRoutes(googleStub, mailer), { prefix: "/api/auth" });
  return app;
}

const activeUser = {
  id: "user-a",
  email: "claire@example.com",
  name: "Claire",
  status: "ACTIVE",
};

test("forgot-password sends a reset link and stores only the token hash", async () => {
  const created: any[] = [];
  const prisma = {
    user: { findUnique: mockFn(async () => activeUser) },
    passwordResetToken: {
      deleteMany: mockFn(async () => ({ count: 0 })),
      create: mockFn(async (args: any) => {
        created.push(args);
        return { id: "prt-1", ...args.data };
      }),
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const mailer = makeMailer();
  const app = await buildApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      payload: { email: "Claire@Example.com" },
    });

    assert.equal(response.statusCode, 204);
    assert.equal(mailer.sent.length, 1);
    assert.equal(mailer.sent[0].to, "claire@example.com");

    const tokenInMail = mailer.sent[0].text.match(/reset_token=([A-Za-z0-9_-]+)/)?.[1];
    assert.ok(tokenInMail, "reset link contains a token");

    const storedHash = created[0].data.tokenHash;
    assert.notEqual(storedHash, tokenInMail, "raw token is never stored");
    assert.equal(storedHash, createHash("sha256").update(tokenInMail!).digest("hex"));
  });
});

test("forgot-password answers 204 without sending anything for an unknown email", async () => {
  const prisma = {
    user: { findUnique: mockFn(async () => null) },
    passwordResetToken: {
      deleteMany: mockFn(async () => ({ count: 0 })),
      create: mockFn(async () => ({})),
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const mailer = makeMailer();
  const app = await buildApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      payload: { email: "nobody@example.com" },
    });

    assert.equal(response.statusCode, 204);
    assert.equal(mailer.sent.length, 0);
    assert.equal(prisma.passwordResetToken.create.calls.length, 0);
  });
});

test("reset-password updates the password hash, consumes the token and revokes all sessions", async () => {
  const token = "a-valid-reset-token-that-is-long-enough";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const updates: any[] = [];
  const sessionUpdateMany = mockFn(async () => ({ count: 2 }));
  const grantUpdateMany = mockFn(async () => ({ count: 1 }));
  const prisma = {
    session: { updateMany: sessionUpdateMany },
    oAuthGrant: { updateMany: grantUpdateMany },
    user: {
      update: mockFn(async (args: any) => {
        updates.push(args);
        return activeUser;
      }),
    },
    passwordResetToken: {
      findUnique: mockFn(async (args: any) =>
        args.where.tokenHash === tokenHash
          ? { id: "prt-1", tokenHash, usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { id: "user-a", status: "ACTIVE" } }
          : null,
      ),
      update: mockFn(async () => ({})),
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = await buildApp(prisma, makeMailer());

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      payload: { token, password: "new-password-123" },
    });

    assert.equal(response.statusCode, 204);
    assert.equal(updates[0].where.id, "user-a");
    assert.ok(await bcrypt.compare("new-password-123", updates[0].data.passwordHash));
    assert.ok(prisma.passwordResetToken.update.calls[0][0].data.usedAt instanceof Date);
    // Toutes les sessions actives de l'utilisateur sont déconnectées.
    assert.deepEqual(sessionUpdateMany.calls[0][0].where, { userId: "user-a", revokedAt: null });
    // Les applications connectées (MCP) tombent avec les sessions.
    assert.deepEqual(grantUpdateMany.calls[0][0].where, { userId: "user-a", revokedAt: null });
  });
});

test("reset-password rejects expired, used or unknown tokens", async () => {
  const token = "another-token-that-is-long-enough-too";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const cases = [
    null,
    { id: "prt-1", tokenHash, usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), user: { id: "user-a", status: "ACTIVE" } },
    { id: "prt-2", tokenHash, usedAt: null, expiresAt: new Date(Date.now() - 1_000), user: { id: "user-a", status: "ACTIVE" } },
    { id: "prt-3", tokenHash, usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { id: "user-a", status: "SUSPENDED" } },
  ];

  for (const record of cases) {
    const prisma = {
      user: { update: mockFn(async () => activeUser) },
      passwordResetToken: {
        findUnique: mockFn(async () => record),
        update: mockFn(async () => ({})),
      },
      $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    };
    const app = await buildApp(prisma, makeMailer());

    await withApp(app, async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/reset-password",
        payload: { token, password: "new-password-123" },
      });

      assert.equal(response.statusCode, 400);
      assert.equal(prisma.user.update.calls.length, 0);
    });
  }
});

test("register rejects passwords shorter than 8 characters", async () => {
  const prisma = {
    user: { findUnique: mockFn(async () => null), create: mockFn(async () => activeUser) },
  };
  const app = await buildApp(prisma, makeMailer());

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "new@example.com", password: "short12", name: "New", initials: "NE" },
    });

    assert.equal(response.statusCode, 400);
    assert.equal(prisma.user.create.calls.length, 0);
  });
});
