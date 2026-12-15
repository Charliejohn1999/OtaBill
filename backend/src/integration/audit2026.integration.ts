import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { before, after } from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";
import bcrypt from "bcryptjs";
import { loginThrottleKey } from "../services/loginThrottle.js";

// Un test par constat reproduit de l'audit de décembre 2026. Chaque test
// rejoue le parcours de l'audit sur l'application réelle et PostgreSQL.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const token = randomBytes(32).toString("base64url");
let app: ReturnType<typeof buildApp>;
let userId = "", clientId = "";
const runId = randomUUID();
const inject = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${token}`, ...options.headers } });

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({ data: {
    email: `audit2026-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Audit", initials: "AU", company: "Audit SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  userId = user.id;
  clientId = (await prisma.client.create({ data: { userId, name: "Client audit", addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } })).id;
  await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
  app = buildApp(); await app.ready();
});
after(async () => {
  if (!enabled) return;
  await app.close(); await deleteIntegrationTenants(prisma, [userId]); await prisma.$disconnect();
});

// SEC-01 : la limite de tentatives ne se contourne plus avec X-Forwarded-For.
test("SEC-01 forged X-Forwarded-For entries do not reset the login rate limit", { skip: !enabled }, async () => {
  const attempt = (forwardedFor: string, remoteAddress = "172.18.0.3") => app.inject({
    method: "POST", url: "/api/auth/login", remoteAddress,
    headers: { "x-forwarded-for": forwardedFor },
    // Une adresse e-mail par essai : on mesure la limite par adresse IP.
    payload: { email: `nobody-${randomUUID()}@example.test`, password: "wrong password" },
  });
  // Tel que Nginx le transmettait avant la correction : « fausse adresse,
  // vraie adresse ». La vraie adresse (dernière entrée) doit faire foi.
  const statuses: number[] = [];
  for (let i = 0; i < 14; i += 1) statuses.push((await attempt(`10.99.${i}.1, 203.0.113.50`)).statusCode);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(statuses.slice(10), Array(4).fill(429));

  // Appel direct au backend, sans Nginx : l'en-tête est ignoré, la limite
  // porte sur l'adresse de la connexion.
  const direct: number[] = [];
  for (let i = 0; i < 12; i += 1) direct.push((await attempt(`8.8.${i}.8`, "198.51.100.77")).statusCode);
  assert.deepEqual(direct.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(direct.slice(10), [429, 429]);
});

// SEC-02 : verrou par adresse e-mail (indépendant de l'adresse IP) et durée
// de réponse qui ne révèle pas l'existence d'un compte.
test("SEC-02 login is throttled per address and answers as slowly for an unknown account", { skip: !enabled }, async () => {
  const email = `sec02-${runId}@example.test`;
  const unknown = `sec02-unknown-${runId}@example.test`;
  const account = await prisma.user.create({ data: {
    email, passwordHash: await bcrypt.hash("correct horse", 12), emailVerified: true, name: "Sec", initials: "SE",
  } });
  const login = (address: string, password: string, ip: string) => app.inject({
    method: "POST", url: "/api/auth/login", remoteAddress: "172.18.0.3",
    headers: { "x-forwarded-for": ip }, payload: { email: address, password },
  });
  try {
    // Durée : médiane de trois essais pour chaque cas, sur des adresses IP
    // distinctes. Avant la correction : ~200 ms contre ~2 ms.
    const timed = async (address: string, ip: string) => {
      const started = performance.now();
      await login(address, "wrong password", ip);
      return performance.now() - started;
    };
    await timed(unknown, "192.0.2.1"); // calcule l'empreinte factice une fois
    const known: number[] = [], missing: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      known.push(await timed(email, `192.0.2.${10 + i}`));
      missing.push(await timed(unknown, `192.0.2.${20 + i}`));
    }
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[1];
    assert.ok(median(missing) > median(known) * 0.5, `compte inconnu ${median(missing)} ms, compte réel ${median(known)} ms`);

    // Verrou : 3 échecs ci-dessus + 2 = 5, le suivant est refusé sans même
    // regarder le mot de passe, quelle que soit l'adresse IP.
    for (let i = 0; i < 2; i += 1) assert.equal((await login(email, "wrong password", `192.0.2.${40 + i}`)).statusCode, 401);
    const locked = await login(email, "correct horse", "192.0.2.60");
    assert.equal(locked.statusCode, 429);
    assert.equal(locked.json().code, "LOGIN_LOCKED");
    // Même comportement pour l'adresse inconnue (4 échecs ci-dessus + 1).
    assert.equal((await login(unknown, "wrong password", "192.0.2.70")).statusCode, 401);
    assert.equal((await login(unknown, "wrong password", "192.0.2.71")).statusCode, 429);

    // Verrou levé : la connexion réussit et efface le compteur.
    await prisma.loginThrottle.update({ where: { emailHash: loginThrottleKey(email) }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    assert.equal((await login(email, "correct horse", "192.0.2.80")).statusCode, 200);
    assert.equal(await prisma.loginThrottle.findUnique({ where: { emailHash: loginThrottleKey(email) } }), null);
  } finally {
    await prisma.loginThrottle.deleteMany({ where: { emailHash: { in: [loginThrottleKey(email), loginThrottleKey(unknown)] } } });
    await prisma.session.deleteMany({ where: { userId: account.id } });
    await prisma.user.delete({ where: { id: account.id } });
  }
});

// SEC-10 : /health et /ready ne détaillent plus l'état interne en public.
test("SEC-10 health and readiness details are only given to the internal network", { skip: !enabled }, async () => {
  const viaNginx = (url: string, visitor: string) => app.inject({
    method: "GET", url, remoteAddress: "172.18.0.3", headers: { "x-forwarded-for": visitor },
  });
  const publicHealth = (await viaNginx("/health", "203.0.113.9")).json();
  assert.deepEqual(publicHealth, { status: "ok" });
  const publicReady = await viaNginx("/ready", "203.0.113.9");
  assert.deepEqual(Object.keys(publicReady.json()), ["status"]);
  assert.ok([200, 503].includes(publicReady.statusCode));

  // Depuis le serveur (sonde Docker, `make status`, déploiement) : détail complet.
  const localHealth = (await app.inject({ method: "GET", url: "/health", remoteAddress: "127.0.0.1" })).json();
  assert.equal(typeof localHealth.version, "string");
  assert.equal(typeof localHealth.uptimeSeconds, "number");
  const localReady = (await app.inject({ method: "GET", url: "/ready", remoteAddress: "172.18.0.1" })).json();
  assert.equal(localReady.checks.database, "ok");
  assert.equal(localReady.checks.migrations, "ok");
});
