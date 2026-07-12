import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { makeAuthRoutes } from "./auth.js";
import { readSessionCookie } from "../utils/sessionCookie.js";
import type { GoogleProfile } from "../services/googleOAuth.js";
import type { PrismaClient } from "@prisma/client";
import type { RegistrationMode } from "../config.js";

type MockFn<T = unknown> = ((...args: unknown[]) => Promise<T>) & { calls: unknown[][] };

function mockFn<T = unknown>(implementation: (...args: unknown[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: unknown[]) => {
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

async function buildAuthApp(prisma: unknown, googleProfile: GoogleProfile, registrationMode: RegistrationMode = "open") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma as PrismaClient);
  app.decorate("authenticate", async function () {});
  const googleOAuth = {
    authorizationUrl: (state: string) => `https://accounts.google.test/oauth?state=${encodeURIComponent(state)}`,
    profileFromCode: mockFn(async () => googleProfile),
  };
  await app.register(makeAuthRoutes(googleOAuth, undefined, registrationMode), { prefix: "/api/auth" });
  return { app, googleOAuth };
}

const googleProfile: GoogleProfile = {
  providerUserId: "google-user-1",
  email: "hello@example.com",
  emailVerified: true,
  name: "Hello Google",
  picture: "https://example.com/avatar.png",
};

const createdUser = {
  id: "user-google",
  email: "hello@example.com",
  passwordHash: "unused",
  name: "Hello Google",
  initials: "HG",
  avatarUrl: "https://example.com/avatar.png",
  emailVerified: true,
  company: null,
  address: null,
  phone: null,
  bankName: null,
  iban: null,
  bic: null,
  postalCode: null,
  city: null,
  country: null,
  vatNumber: null,
  siret: null,
  paymentTerms: null,
  legalMentions: null,
  defaultCurrency: "EUR",
  role: "USER",
  status: "ACTIVE",
  lastLoginAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

test("GET /auth/google redirects to Google and stores a state cookie", async () => {
  const { app } = await buildAuthApp({ userIdentity: {}, user: {} }, googleProfile);

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/auth/google" });

    assert.equal(response.statusCode, 302);
    assert.match(String(response.headers.location), /^https:\/\/accounts\.google\.test\/oauth\?state=/);
    assert.match(String(response.headers["set-cookie"]), /otabill_google_state=/);
    assert.match(String(response.headers["set-cookie"]), /HttpOnly/);
  });
});

test("Google callback creates a user, links the identity and sets the session cookie", async () => {
  const userIdentityFindUnique = mockFn(async () => null);
  const userFindUnique = mockFn(async () => null);
  const userCreate = mockFn(async () => createdUser);
  const sessionCreate = mockFn(async (args: any) => (args as any).data);
  const prisma = {
    userIdentity: { findUnique: userIdentityFindUnique },
    user: { findUnique: userFindUnique, create: userCreate },
    session: { create: sessionCreate, deleteMany: mockFn(async () => ({ count: 0 })) },
  };
  const { app, googleOAuth } = await buildAuthApp(prisma, googleProfile);

  await withApp(app, async () => {
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    const stateCookie = String(start.headers["set-cookie"]).match(/otabill_google_state=([^;]+)/)?.[1];
    const state = decodeURIComponent(stateCookie || "");
    assert.ok(state);

    const response = await app.inject({
      method: "GET",
      url: `/api/auth/google/callback?code=code-test&state=${encodeURIComponent(state)}`,
      headers: { cookie: `otabill_google_state=${encodeURIComponent(state)}` },
    });

    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, "http://localhost:5173/");
    assert.equal(googleOAuth.profileFromCode.calls.length, 1);
    assert.deepEqual(googleOAuth.profileFromCode.calls[0], ["code-test"]);
    assert.deepEqual(userIdentityFindUnique.calls[0], [{
      where: { provider_providerUserId: { provider: "google", providerUserId: "google-user-1" } },
      include: { user: true },
    }]);
    assert.equal(userFindUnique.calls.length, 1);
    const createArgs = userCreate.calls[0]?.[0] as { data?: { identities?: { create?: { provider?: string; providerUserId?: string } } } };
    assert.equal(createArgs.data?.identities?.create?.provider, "google");
    assert.equal(createArgs.data?.identities?.create?.providerUserId, "google-user-1");

    const setCookie = response.headers["set-cookie"];
    const sessionCookie = Array.isArray(setCookie)
      ? setCookie.find((item) => item.startsWith("otabill_session="))
      : String(setCookie);
    const token = readSessionCookie(sessionCookie);
    assert.ok(token);
    // Le cookie porte un jeton opaque dont seul le hash est stocké en base.
    assert.equal(sessionCreate.calls.length, 1);
    const createArgs2 = sessionCreate.calls[0][0] as { data: { userId: string; tokenHash: string } };
    assert.equal(createArgs2.data.userId, "user-google");
    assert.equal(createArgs2.data.tokenHash, createHash("sha256").update(token!).digest("hex"));
  });
});

test("Google callback cannot create a new account while registration is closed", async () => {
  const userCreate = mockFn(async () => {
    throw new Error("user.create must not be called");
  });
  const sessionCreate = mockFn(async () => {
    throw new Error("session.create must not be called");
  });
  const prisma = {
    userIdentity: { findUnique: mockFn(async () => null) },
    user: { findUnique: mockFn(async () => null), create: userCreate },
    session: { create: sessionCreate, deleteMany: mockFn(async () => ({ count: 0 })) },
  };
  const { app } = await buildAuthApp(prisma, googleProfile, "closed");

  await withApp(app, async () => {
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    const stateCookie = String(start.headers["set-cookie"]).match(/otabill_google_state=([^;]+)/)?.[1];
    const state = decodeURIComponent(stateCookie || "");
    const response = await app.inject({
      method: "GET",
      url: `/api/auth/google/callback?code=code-test&state=${encodeURIComponent(state)}`,
      headers: { cookie: `otabill_google_state=${encodeURIComponent(state)}` },
    });

    assert.equal(response.statusCode, 302);
    assert.match(String(response.headers.location), /auth_error=registration_closed/);
    assert.equal(userCreate.calls.length, 0);
    assert.equal(sessionCreate.calls.length, 0);
  });
});
