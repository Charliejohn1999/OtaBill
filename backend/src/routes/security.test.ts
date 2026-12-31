import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.js";
import { devisRoutes } from "./devis.js";
import { factureRoutes } from "./factures.js";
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

async function buildRouteApp(route: any, prefix: string, prisma: any, userId = "user-a") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId };
  });
  await app.register(route, { prefix });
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
  app.decorate("authenticate", createAuthenticate(app));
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
        status: "accepté",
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
    amountCts: args.data.amountCts,
    clientId: args.data.clientId,
    userId: args.data.userId,
    client: { id: args.data.clientId },
    lines: args.data.lines.create,
  }));
  const prisma: any = {
    client: { findFirst: mockFn(async () => ({ id: "client-a" })) },
    devis: { create },
    user: { findUnique: mockFn(async () => ({ countryCode: "CH", vatRegime: "FRANCHISE" })) },
    vatRateSchedule: { findMany: mockFn(async () => []) },
    documentEvent: { create: mockFn(async () => ({})) },
  };
  let rawQuery = 0;
  prisma.$transaction = async (fn: any) => fn({
    ...prisma,
    $queryRaw: async () => {
      rawQuery += 1;
      return [{ lastValue: rawQuery === 1 ? 0 : 1 }];
    },
  });
  const app = await buildRouteApp(devisRoutes, "/api/devis", prisma);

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
    // Le domaine calcule en centimes entiers ; l'API ressort des unités.
    assert.equal(create.calls[0][0].data.amountCts, 35000);
    assert.equal(create.calls[0][0].data.status, "DRAFT");
    assert.equal(JSON.parse(response.body).amount, 350);
  });
});

test("devis creation rejects custom validity before issue date", async () => {
  const clientFindFirst = mockFn(async () => {
    throw new Error("client lookup should not be called");
  });
  const app = await buildRouteApp(devisRoutes, "/api/devis", {
    client: { findFirst: clientFindFirst },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/devis",
      payload: {
        status: "brouillon",
        amount: 100,
        clientId: "client-a",
        date: "2026-07-10",
        validityMode: "CUSTOM",
        validityDate: "2026-07-09",
        lines: [quoteLine],
      },
    });

    assert.equal(response.statusCode, 400);
    assert.match(JSON.parse(response.body).error, /antérieure à la date d'émission/);
    assert.equal(clientFindFirst.calls.length, 0);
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

test("login returns an httpOnly session cookie instead of a JSON token", async () => {
  const passwordHash = await bcrypt.hash("correct horse", 4);
  const user = {
    id: "user-a",
    email: "hello@example.com",
    passwordHash,
    name: "Hello",
    initials: "HE",
    defaultCurrency: "EUR",
    emailVerified: true,
  };
  const findUnique = mockFn(async () => user);
  const sessionCreate = mockFn(async (args: any) => args.data);
  const app = await buildAuthApp({
    user: { findUnique, update: mockFn(async () => user) },
    session: { create: sessionCreate, deleteMany: mockFn(async () => ({ count: 0 })) },
  });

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
    // Une session révocable est créée en base (hash du jeton uniquement).
    assert.equal(sessionCreate.calls.length, 1);
    assert.equal(sessionCreate.calls[0][0].data.userId, "user-a");
  });
});

test("auth/me accepts the httpOnly session cookie", async () => {
  const user = {
    id: "user-a",
    email: "hello@example.com",
    name: "Hello",
    initials: "HE",
    defaultCurrency: "EUR",
    emailVerified: true,
  };
  const token = "opaque-security-route-token";
  const app = await buildAuthApp({
    user: { findUnique: mockFn(async () => user) },
    session: {
      findUnique: mockFn(async () => ({
        id: "session-a",
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(),
        revokedAt: null,
        user: { status: "ACTIVE", emailVerified: true },
      })),
      update: mockFn(async () => ({})),
    },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: createSessionCookie(token) },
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

test("profile update saves a partial company profile and rejects only malformed values", async () => {
  const user = {
    id: "user-a",
    email: "hello@example.com",
    name: "Hello",
    initials: "HE",
    defaultCurrency: "EUR",
    emailVerified: true,
    company: null,
    address: null,
    siret: null,
  };
  const token = "opaque-profile-route-token";
  const update = mockFn(async (args: any) => ({ ...user, ...args.data }));
  const app = await buildAuthApp({
    user: { findUnique: mockFn(async () => user), update },
    session: {
      findUnique: mockFn(async () => ({
        id: "session-a",
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(),
        revokedAt: null,
        user: { status: "ACTIVE", emailVerified: true },
      })),
      update: mockFn(async () => ({})),
    },
  });

  await withApp(app, async () => {
    const headers = { cookie: createSessionCookie(token) };
    // Entreprise, adresse et identifiant encore vides : l'enregistrement passe.
    const partial = await app.inject({
      method: "PUT",
      url: "/api/auth/me",
      headers,
      payload: { name: "Hello", initials: "HE", iban: "CH9300762011623852957", remindersEnabled: true },
    });
    assert.equal(partial.statusCode, 200);
    assert.equal(update.calls.length, 1);
    assert.equal(update.calls[0][0].data.remindersEnabled, true);

    const malformed = await app.inject({
      method: "PUT",
      url: "/api/auth/me",
      headers,
      payload: { siret: "12", emailReplyTo: "pas-une-adresse" },
    });
    assert.equal(malformed.statusCode, 422);
    assert.deepEqual(Object.keys(JSON.parse(malformed.body).fieldErrors).sort(), ["emailReplyTo", "siret"]);
    assert.equal(update.calls.length, 1);
  });
});

test("auth rate limit spares session routes but still guards login", async () => {
  const user = { id: "user-a", email: "hello@example.com", name: "Hello", initials: "HE", defaultCurrency: "EUR", emailVerified: true };
  const token = "opaque-rate-limit-token";
  const app = await buildAuthApp({
    user: { findUnique: mockFn(async (args: any) => (args?.where?.email ? null : user)) },
    session: {
      findUnique: mockFn(async () => ({
        id: "session-a", userId: user.id, tokenHash: hashSessionToken(token),
        expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), revokedAt: null, user: { status: "ACTIVE", emailVerified: true },
      })),
      update: mockFn(async () => ({})),
    },
  });

  await withApp(app, async () => {
    const headers = { cookie: createSessionCookie(token) };
    // Rechargements répétés : la vérification de session ne doit jamais être refusée.
    for (let i = 0; i < 15; i++) {
      const me = await app.inject({ method: "GET", url: "/api/auth/me", headers });
      assert.equal(me.statusCode, 200);
    }
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      // Une adresse différente à chaque essai : on mesure ici la limite par
      // adresse IP, pas le verrou par adresse e-mail.
      const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: `nobody-${i}@example.com`, password: "wrong password" } });
      statuses.push(login.statusCode);
    }
    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
    assert.equal(statuses[10], 429);
  });
});

// Audit de décembre 2026, SEC-02 : frein par adresse e-mail, indépendant de
// l'adresse IP, et identique que le compte existe ou non.
async function failLogins(app: FastifyInstance, email: string, count: number) {
  const statuses: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const response = await app.inject({
      method: "POST", url: "/api/auth/login",
      // Une adresse IP différente à chaque essai : la limite par IP ne joue pas.
      remoteAddress: `203.0.113.${i + 1}`,
      payload: { email, password: "wrong password" },
    });
    statuses.push(response.statusCode);
  }
  return statuses;
}

test("repeated failures lock the address even when the attacker changes IP, and even with the right password", async () => {
  const passwordHash = await bcrypt.hash("correct horse", 4);
  const user = { id: "user-a", email: "hello@example.com", passwordHash, name: "Hello", initials: "HE", defaultCurrency: "EUR", emailVerified: true, status: "ACTIVE" };
  const sessionCreate = mockFn(async (args: any) => args.data);
  const throttle = fakeLoginThrottle();
  const app = await buildAuthApp({
    loginThrottle: throttle,
    user: { findUnique: mockFn(async () => user), update: mockFn(async () => user) },
    session: { create: sessionCreate, deleteMany: mockFn(async () => ({ count: 0 })) },
  });

  await withApp(app, async () => {
    assert.deepEqual(await failLogins(app, "hello@example.com", 6), [401, 401, 401, 401, 401, 429]);
    const locked = await app.inject({
      method: "POST", url: "/api/auth/login", remoteAddress: "198.51.100.9",
      payload: { email: "Hello@Example.com", password: "correct horse" },
    });
    assert.equal(locked.statusCode, 429);
    assert.equal(locked.json().code, "LOGIN_LOCKED");
    assert.ok(Number(locked.headers["retry-after"]) > 0);
    assert.equal(sessionCreate.calls.length, 0);

    // Le verrou passé, le bon mot de passe ouvre la session et efface le compteur.
    for (const row of throttle.rows.values()) row.lockedUntil = new Date(Date.now() - 1000);
    const afterLock = await app.inject({
      method: "POST", url: "/api/auth/login", remoteAddress: "198.51.100.10",
      payload: { email: "hello@example.com", password: "correct horse" },
    });
    assert.equal(afterLock.statusCode, 200);
    assert.equal(throttle.rows.size, 0);
  });
});

test("an unknown address is throttled exactly like an existing account", async () => {
  const app = await buildAuthApp({ user: { findUnique: mockFn(async () => null) } });
  await withApp(app, async () => {
    assert.deepEqual(await failLogins(app, "nobody@example.com", 6), [401, 401, 401, 401, 401, 429]);
  });
});
