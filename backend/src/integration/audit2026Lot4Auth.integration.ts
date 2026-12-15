import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import Fastify, { type FastifyInstance } from "fastify";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { makeAuthRoutes } from "../routes/auth.js";
import type { GoogleProfile } from "../services/googleOAuth.js";
import type { Mail } from "../services/mailer.js";
import { runMaintenance } from "../services/maintenance.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Audit de décembre 2026, lot 4 : sessions et liaison Google, sur
// l'application réelle et PostgreSQL.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const DAY_MS = 24 * 60 * 60 * 1000;
const PASSWORD = "Mot-de-passe-2026!";
let app: ReturnType<typeof buildApp>;
const userIds: string[] = [];

async function account(label: string, data: Record<string, unknown> = {}) {
  const user = await prisma.user.create({ data: {
    email: `lot4-auth-${label}-${runId}@example.test`, passwordHash: await bcrypt.hash(PASSWORD, 4), emailVerified: true,
    name: `Compte ${label}`, initials: "CA", defaultCurrency: "CHF", ...data,
  } });
  userIds.push(user.id);
  return user;
}

async function sessionRow(userId: string, createdAt: Date, expiresAt: Date) {
  const token = randomBytes(32).toString("base64url");
  const row = await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), createdAt, expiresAt } });
  return { token, id: row.id };
}

const me = (token: string) => app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: `otabill_session=${token}` } });

before(async () => {
  if (!enabled) return;
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  await app.close();
  await deleteIntegrationTenants(prisma, userIds);
  await prisma.$disconnect();
});

// SEC-05 : une session glissait sans fin tant qu'elle servait.
test("SEC-05 a session ends at its maximum age whatever its activity, and a new one never outlives it", { skip: !enabled }, async () => {
  const user = await account("session");
  const maxAgeMs = config.sessionMaxAgeSeconds * 1000;
  const now = Date.now();

  // Ouverte il y a plus que la durée maximale, échéance repoussée par
  // l'ancien glissement : refusée, cookie effacé.
  const old = await sessionRow(user.id, new Date(now - maxAgeMs - 60_000), new Date(now + 10 * DAY_MS));
  const refused = await me(old.token);
  assert.equal(refused.statusCode, 401);
  assert.match(String(refused.headers["set-cookie"]), /otabill_session=;.*Max-Age=0/);

  // À deux jours de sa fin et bientôt échue : prolongée jusqu'à la fin, pas
  // au-delà, et le cookie ne vit pas plus longtemps.
  const createdAt = new Date(now - maxAgeMs + 2 * DAY_MS);
  const ending = await sessionRow(user.id, createdAt, new Date(now + DAY_MS));
  const renewed = await me(ending.token);
  assert.equal(renewed.statusCode, 200);
  assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: ending.id } })).expiresAt.getTime(), createdAt.getTime() + maxAgeMs);
  const cookieAge = Number(String(renewed.headers["set-cookie"]).match(/Max-Age=(\d+)/)?.[1]);
  assert.ok(cookieAge <= 2 * 86_400 && cookieAge > 2 * 86_400 - 120, `Max-Age ${cookieAge}`);

  // Une connexion crée une session bornée par les deux échéances.
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: user.email, password: PASSWORD }, headers: { origin: "http://localhost:5173" } });
  assert.equal(login.statusCode, 200, login.body);
  const fresh = await prisma.session.findFirstOrThrow({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const lifetime = fresh.expiresAt.getTime() - fresh.createdAt.getTime();
  assert.ok(lifetime <= Math.min(config.sessionTtlSeconds, config.sessionMaxAgeSeconds) * 1000 + 5_000, `lifetime ${lifetime}`);

  // Le ménage retire les sessions mortes depuis plus d'une semaine, pas les autres.
  const dead = await sessionRow(user.id, new Date(now - 20 * DAY_MS), new Date(now - 8 * DAY_MS));
  await runMaintenance(prisma);
  assert.equal(await prisma.session.count({ where: { id: dead.id } }), 0);
  assert.equal(await prisma.session.count({ where: { id: { in: [ending.id, fresh.id] } } }), 2);
});

// --- Liaison Google --------------------------------------------------------

async function googleApp(profile: GoogleProfile, mails: Mail[] = []) {
  const server = Fastify({ logger: false });
  server.decorate("prisma", prisma as any);
  server.decorate("authenticate", async () => {});
  const google = { authorizationUrl: (state: string) => `https://accounts.google.test/?state=${encodeURIComponent(state)}`, profileFromCode: async () => profile };
  const mailer = { provider: "test", send: async (mail: Mail) => { mails.push(mail); return { id: "m" }; } };
  await server.register(makeAuthRoutes(google, mailer as any, "open"), { prefix: "/api/auth" });
  await server.ready();
  return server;
}

async function signInWithGoogle(server: FastifyInstance) {
  const start = await server.inject({ method: "GET", url: "/api/auth/google" });
  const state = decodeURIComponent(String(start.headers["set-cookie"]).match(/otabill_google_state=([^;]+)/)?.[1] ?? "");
  return server.inject({
    method: "GET", url: `/api/auth/google/callback?code=c&state=${encodeURIComponent(state)}`,
    headers: { cookie: `otabill_google_state=${encodeURIComponent(state)}` },
  });
}

const profileFor = (email: string, label: string): GoogleProfile => ({
  providerUserId: `google-${label}-${runId}`, email, emailVerified: true, name: "Vraie Titulaire",
});

// SEC-06 : quelqu'un ouvre un compte avec l'adresse d'un tiers, y met son
// propre IBAN et attend que ce tiers se connecte par Google.
test("SEC-06 linking Google to a never-verified account leaves nothing to whoever created it", { skip: !enabled }, async (t) => {
  const email = `lot4-victime-${runId}@example.test`;
  const mails: Mail[] = [];
  const server = await googleApp(profileFor(email, "victime"), mails);
  t.after(() => server.close());

  const register = await server.inject({ method: "POST", url: "/api/auth/register", payload: {
    email, password: PASSWORD, name: "Faux Titulaire", initials: "FT", company: "Société écran", iban: "CH9300762011623852957", bankName: "Banque du fraudeur", phone: "+41 00 000 00 00",
  } });
  assert.equal(register.statusCode, 201, register.body);
  const pending = await prisma.user.findUniqueOrThrow({ where: { email } });
  userIds.push(pending.id);
  assert.equal(pending.emailVerified, false);
  assert.equal(await prisma.emailVerificationToken.count({ where: { userId: pending.id } }), 1);
  // Une session et un lien de réinitialisation obtenus avant la liaison.
  const planted = await sessionRow(pending.id, new Date(), new Date(Date.now() + DAY_MS));
  await prisma.passwordResetToken.create({ data: { userId: pending.id, tokenHash: `reset-${runId}`, expiresAt: new Date(Date.now() + DAY_MS) } });

  const callback = await signInWithGoogle(server);
  assert.equal(callback.statusCode, 302);
  assert.doesNotMatch(String(callback.headers.location), /auth_error/);

  const linked = await prisma.user.findUniqueOrThrow({ where: { id: pending.id }, include: { identities: true } });
  assert.equal(linked.emailVerified, true);
  assert.equal(linked.identities.length, 1);
  // Le mot de passe choisi à l'inscription ne vaut plus rien.
  assert.equal(await bcrypt.compare(PASSWORD, linked.passwordHash), false);
  const login = await server.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: PASSWORD } });
  assert.equal(login.statusCode, 401);
  // Ni session, ni lien en attente.
  // (révoquée par la liaison, puis retirée par le ménage de la connexion.)
  assert.equal((await me(planted.token)).statusCode, 401);
  assert.equal(await prisma.session.count({ where: { id: planted.id, revokedAt: null } }), 0);
  assert.equal(await prisma.emailVerificationToken.count({ where: { userId: pending.id } }), 0);
  assert.equal(await prisma.passwordResetToken.count({ where: { userId: pending.id } }), 0);
  // Les coordonnées saisies par l'inconnu ne finiront pas sur des factures.
  assert.deepEqual(
    { name: linked.name, company: linked.company, iban: linked.iban, bankName: linked.bankName, phone: linked.phone },
    { name: "Vraie Titulaire", company: null, iban: null, bankName: null, phone: null },
  );
  // La session ouverte par Google, elle, fonctionne.
  const sessions = await prisma.session.findMany({ where: { userId: pending.id, revokedAt: null } });
  assert.equal(sessions.length, 1);
});

test("SEC-06 a never-verified account that already holds documents keeps its profile but still loses its password, and a verified account is linked untouched", { skip: !enabled }, async (t) => {
  // Ancien compte jamais vérifié, avec un client : on ne touche pas à ses données.
  const legacy = await account("ancien", { emailVerified: false, company: "Atelier Ancien", iban: "CH5604835012345678009" });
  await prisma.client.create({ data: { userId: legacy.id, name: "Client historique" } });
  const first = await googleApp(profileFor(legacy.email, "ancien"));
  t.after(() => first.close());
  assert.equal((await signInWithGoogle(first)).statusCode, 302);
  const afterLegacy = await prisma.user.findUniqueOrThrow({ where: { id: legacy.id } });
  assert.equal(afterLegacy.emailVerified, true);
  assert.deepEqual([afterLegacy.company, afterLegacy.iban, afterLegacy.name], ["Atelier Ancien", "CH5604835012345678009", legacy.name]);
  assert.equal(await bcrypt.compare(PASSWORD, afterLegacy.passwordHash), false);

  // Compte déjà vérifié : la liaison ajoute Google et ne retire rien.
  const verified = await account("verifie", { company: "Studio Vérifié", iban: "CH5604835012345678009" });
  const kept = await sessionRow(verified.id, new Date(), new Date(Date.now() + DAY_MS));
  const second = await googleApp(profileFor(verified.email, "verifie"));
  t.after(() => second.close());
  assert.equal((await signInWithGoogle(second)).statusCode, 302);
  const afterVerified = await prisma.user.findUniqueOrThrow({ where: { id: verified.id }, include: { identities: true } });
  assert.equal(afterVerified.identities.length, 1);
  assert.equal(afterVerified.passwordHash, verified.passwordHash);
  assert.deepEqual([afterVerified.company, afterVerified.iban], ["Studio Vérifié", "CH5604835012345678009"]);
  assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: kept.id } })).revokedAt, null);
});
