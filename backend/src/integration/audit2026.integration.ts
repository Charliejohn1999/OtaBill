import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { before, after } from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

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
    payload: { email: `nobody-${runId}@example.test`, password: "wrong password" },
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
