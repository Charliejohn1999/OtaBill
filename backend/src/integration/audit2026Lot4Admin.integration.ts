import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { totpCode, totpStep } from "../domain/totp.js";
import { ADMIN_STEP_UP_MS } from "../services/adminSecondFactor.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Audit de décembre 2026, SEC-09 : second facteur et journal de
// l'administration, sur l'application réelle et PostgreSQL.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const PASSWORD = "Mot-de-passe-2026!";
let app: ReturnType<typeof buildApp>;
const userIds: string[] = [];

async function account(label: string, role: "ADMIN" | "USER") {
  const user = await prisma.user.create({ data: {
    email: `lot4-admin-${label}-${runId}@example.test`, passwordHash: await bcrypt.hash(PASSWORD, 4), emailVerified: true,
    name: `Compte ${label}`, initials: "CA", defaultCurrency: "CHF", role,
  } });
  userIds.push(user.id);
  return user;
}

async function session(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const row = await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 86_400_000) } });
  const call = (method: string, url: string, payload?: unknown) => app.inject({
    method: method as any, url, payload: payload as any,
    headers: { cookie: `otabill_session=${token}`, origin: "http://localhost:5173" },
  });
  return { id: row.id, call };
}

const actionsOf = async (adminId: string) =>
  (await prisma.adminAuditLog.findMany({ where: { adminId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map((row) => row.action);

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

test("SEC-09 the administration opens only after a second factor, set up with the password and bound to one session", { skip: !enabled }, async () => {
  const admin = await account("chef", "ADMIN");
  const target = await account("cible", "USER");
  const first = await session(admin.id);

  // Mot de passe seul : l'administration est fermée, quelle que soit la route.
  for (const [method, url, payload] of [
    ["GET", "/api/admin/stats"], ["GET", "/api/admin/users"], ["GET", `/api/admin/users/${target.id}`], ["GET", "/api/admin/audit-log"],
    ["PATCH", `/api/admin/users/${target.id}/status`, { status: "SUSPENDED" }], ["DELETE", "/api/admin/second-factor", { password: PASSWORD }],
  ] as const) {
    const closed = await first.call(method, url, payload);
    assert.equal(closed.statusCode, 403, `${method} ${url}`);
    assert.equal(closed.json().code, "ADMIN_SECOND_FACTOR_SETUP", `${method} ${url}`);
  }
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).status, "ACTIVE");
  assert.deepEqual((await first.call("GET", "/api/admin/second-factor")).json(), { required: true, enrolled: false, verified: false, verifiedUntil: null, recoveryCodesLeft: 0 });

  // Un compte ordinaire n'atteint aucune de ces routes.
  const outsider = await session(target.id);
  assert.equal((await outsider.call("GET", "/api/admin/second-factor")).statusCode, 403);
  assert.equal((await outsider.call("POST", "/api/admin/second-factor/setup", { password: PASSWORD })).statusCode, 403);

  // Configuration : le mot de passe du compte, puis un premier code.
  const refused = await first.call("POST", "/api/admin/second-factor/setup", { password: "pas-le-bon" });
  assert.equal(refused.statusCode, 403);
  assert.equal(refused.json().code, "INVALID_PASSWORD");
  assert.equal(await prisma.adminSecondFactor.count({ where: { userId: admin.id } }), 0);

  const setup = await first.call("POST", "/api/admin/second-factor/setup", { password: PASSWORD });
  assert.equal(setup.statusCode, 200);
  assert.equal(setup.headers["cache-control"], "no-store");
  const { secret, otpauthUri } = setup.json();
  assert.match(secret, /^[A-Z2-7]{32}$/);
  assert.ok(otpauthUri.startsWith("otpauth://totp/OtaBill%20administration:"));
  assert.ok(otpauthUri.includes(`secret=${secret}`));
  const pending = await prisma.adminSecondFactor.findUniqueOrThrow({ where: { userId: admin.id } });
  assert.equal(pending.enabledAt, null);
  assert.ok(!pending.secretCipher.includes(secret), "le secret n'est pas gardé en clair");
  // Tant que le premier code n'est pas validé, rien n'est ouvert.
  assert.equal((await first.call("GET", "/api/admin/users")).json().code, "ADMIN_SECOND_FACTOR_SETUP");

  const step = totpStep(Date.now());
  const wrong = await first.call("POST", "/api/admin/second-factor/enable", { code: "000000" === totpCode(secret, step) ? "111111" : "000000" });
  assert.equal(wrong.statusCode, 403);
  assert.equal(wrong.json().code, "INVALID_CODE");

  const enabledNow = await first.call("POST", "/api/admin/second-factor/enable", { code: totpCode(secret, step) });
  assert.equal(enabledNow.statusCode, 200);
  const { recoveryCodes, state } = enabledNow.json();
  assert.equal(recoveryCodes.length, 10);
  assert.equal(state.enrolled, true);
  assert.equal(state.verified, true);
  assert.equal(state.recoveryCodesLeft, 10);
  const stored = await prisma.adminSecondFactor.findUniqueOrThrow({ where: { userId: admin.id } });
  assert.equal(stored.failedCount, 0);
  assert.ok(stored.recoveryHashes.every((hash) => !recoveryCodes.some((code: string) => hash.includes(code.replace("-", "")))), "codes de secours gardés sous forme d'empreinte");
  assert.equal((await first.call("POST", "/api/admin/second-factor/setup", { password: PASSWORD })).statusCode, 409, "déjà configurée");

  // Ouverte pour cette session.
  assert.equal((await first.call("GET", "/api/admin/users")).statusCode, 200);
  assert.equal((await first.call("GET", `/api/admin/users/${target.id}`)).statusCode, 200);

  // Une autre session du même compte (mot de passe volé) reste dehors, et le
  // code déjà utilisé ne sert pas une seconde fois.
  const second = await session(admin.id);
  assert.equal((await second.call("GET", "/api/admin/users")).json().code, "ADMIN_SECOND_FACTOR_REQUIRED");
  const replay = await second.call("POST", "/api/admin/second-factor/verify", { code: totpCode(secret, step) });
  assert.equal(replay.statusCode, 403, "rejeu du même code");
  const next = await second.call("POST", "/api/admin/second-factor/verify", { code: totpCode(secret, step + 1) });
  assert.equal(next.statusCode, 200);
  assert.equal(next.json().usedRecoveryCode, false);
  assert.equal((await second.call("GET", "/api/admin/stats")).statusCode, 200);

  // Code de secours : une fois, pas deux.
  const third = await session(admin.id);
  const rescued = await third.call("POST", "/api/admin/second-factor/verify", { code: recoveryCodes[0].toLowerCase() });
  assert.equal(rescued.statusCode, 200);
  assert.equal(rescued.json().usedRecoveryCode, true);
  assert.equal(rescued.json().state.recoveryCodesLeft, 9);
  const fourth = await session(admin.id);
  assert.equal((await fourth.call("POST", "/api/admin/second-factor/verify", { code: recoveryCodes[0] })).statusCode, 403);

  // La validation vaut douze heures, pas plus.
  await prisma.session.update({ where: { id: second.id }, data: { adminVerifiedAt: new Date(Date.now() - ADMIN_STEP_UP_MS - 60_000) } });
  assert.equal((await second.call("GET", "/api/admin/users")).json().code, "ADMIN_SECOND_FACTOR_REQUIRED");

  // Cinq codes faux ferment la saisie pendant une heure, même pour le bon code.
  await prisma.adminSecondFactor.update({ where: { userId: admin.id }, data: { failedCount: 0 } });
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 5; attempt += 1) statuses.push((await fourth.call("POST", "/api/admin/second-factor/verify", { code: "ZZZZZ-ZZZZZ" })).statusCode);
  assert.deepEqual(statuses, [403, 403, 403, 403, 429]);
  const locked = await fourth.call("POST", "/api/admin/second-factor/verify", { code: totpCode(secret, step + 1) });
  assert.equal(locked.statusCode, 429);
  assert.equal(locked.json().code, "SECOND_FACTOR_LOCKED");
  assert.match(locked.json().error, /Réessayez dans 60 minutes/);
  assert.equal((await fourth.call("GET", "/api/admin/users")).statusCode, 403);
  // Une session déjà validée continue de travailler.
  assert.equal((await first.call("GET", "/api/admin/stats")).statusCode, 200);

  // Journal : chaque geste y est, dans l'ordre.
  assert.deepEqual(await actionsOf(admin.id), [
    "second_factor.setup_started", "second_factor.failed", "second_factor.enabled", "user.view",
    "second_factor.failed", "second_factor.verified", "second_factor.recovery_code_used", "second_factor.failed",
    "second_factor.failed", "second_factor.failed", "second_factor.failed", "second_factor.failed", "second_factor.locked",
  ]);
});

test("SEC-09 a status change and its log line are written together, and the log is readable", { skip: !enabled }, async () => {
  const admin = await account("journal", "ADMIN");
  const target = await account("suspendu", "USER");
  const adminSession = await session(admin.id);
  const setup = (await adminSession.call("POST", "/api/admin/second-factor/setup", { password: PASSWORD })).json();
  // Une configuration en attente ne se valide pas par la route de saisie.
  assert.equal((await adminSession.call("POST", "/api/admin/second-factor/verify", { code: "123456" })).statusCode, 409);
  assert.equal((await adminSession.call("POST", "/api/admin/second-factor/enable", { code: totpCode(setup.secret, totpStep(Date.now())) })).statusCode, 200);

  // La ligne de journal échoue : le compte n'est pas suspendu.
  const real = app.prisma;
  const failing = new Proxy(real, {
    get(target_, property, receiver) {
      if (property !== "$transaction") return Reflect.get(target_, property, receiver);
      return (run: any) => real.$transaction((tx: any) => run(new Proxy(tx, {
        get(inner, key, innerReceiver) {
          if (key !== "adminAuditLog") return Reflect.get(inner, key, innerReceiver);
          return { create: async () => { throw new Error("journal indisponible"); } };
        },
      })));
    },
  });
  (app as any).prisma = failing;
  try {
    const failed = await adminSession.call("PATCH", `/api/admin/users/${target.id}/status`, { status: "SUSPENDED" });
    assert.equal(failed.statusCode, 500);
  } finally {
    (app as any).prisma = real;
  }
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).status, "ACTIVE", "pas d'action sans trace");
  assert.equal(await prisma.adminAuditLog.count({ where: { adminId: admin.id, action: "user.suspend" } }), 0);

  // Cas normal : les deux sont écrits.
  const suspended = await adminSession.call("PATCH", `/api/admin/users/${target.id}/status`, { status: "SUSPENDED" });
  assert.equal(suspended.statusCode, 200);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).status, "SUSPENDED");
  assert.equal((await adminSession.call("PATCH", `/api/admin/users/${target.id}/status`, { status: "ACTIVE" })).statusCode, 200);

  const log = await adminSession.call("GET", "/api/admin/audit-log?limit=100");
  assert.equal(log.statusCode, 200);
  const mine = log.json().items.filter((item: any) => item.adminEmail === admin.email);
  assert.deepEqual(mine.map((item: any) => item.action), ["user.reactivate", "user.suspend", "second_factor.enabled", "second_factor.setup_started"]);
  assert.equal(mine[1].targetEmail, target.email);
  assert.deepEqual({ previousStatus: mine[1].metadata.previousStatus, newStatus: mine[1].metadata.newStatus }, { previousStatus: "ACTIVE", newStatus: "SUSPENDED" });
  assert.equal(typeof mine[1].metadata.ip, "string");
  assert.equal(mine[2].targetEmail, null);

  // Retrait (changement de téléphone) : mot de passe exigé, puis tout se referme.
  assert.equal((await adminSession.call("DELETE", "/api/admin/second-factor", { password: "pas-le-bon" })).statusCode, 403);
  const removed = await adminSession.call("DELETE", "/api/admin/second-factor", { password: PASSWORD });
  assert.equal(removed.statusCode, 200);
  assert.equal(removed.json().enrolled, false);
  assert.equal(await prisma.adminSecondFactor.count({ where: { userId: admin.id } }), 0);
  assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: adminSession.id } })).adminVerifiedAt, null);
  assert.equal((await adminSession.call("GET", "/api/admin/users")).json().code, "ADMIN_SECOND_FACTOR_SETUP");
  assert.equal((await actionsOf(admin.id)).at(-1), "second_factor.removed");
});
