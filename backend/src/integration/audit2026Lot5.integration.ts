import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { BACKUP_ALERT_KEY, runBackupWatch } from "../services/backupWatch.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Audit de décembre 2026, lot 5 (INF-02, INF-03, MAIL-05), sur l'application
// réelle et PostgreSQL : état des sauvegardes et du stockage lu par
// l'administrateur, alerte écrite une seule fois, assistant sans Ollama.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const HOUR = 60 * 60 * 1000;
let app: ReturnType<typeof buildApp>;
let statusDir = "";
const userIds: string[] = [];
const originalWatch = { ...config.backupWatch };
const originalOllama = config.ollamaEnabled;

async function account(label: string, role: "ADMIN" | "USER") {
  const user = await prisma.user.create({ data: {
    email: `lot5-${label}-${runId}@example.test`, passwordHash: await bcrypt.hash("Mot-de-passe-2026!", 4), emailVerified: true,
    name: `Compte ${label}`, initials: "CA", defaultCurrency: "CHF", role,
  } });
  userIds.push(user.id);
  return user;
}

// Session ouverte ; pour un administrateur, second facteur déjà validé.
async function session(userId: string, admin = false) {
  const token = randomBytes(32).toString("base64url");
  if (admin) await prisma.adminSecondFactor.create({ data: { userId, secretCipher: "essai", enabledAt: new Date(Date.now() - 60_000) } });
  await prisma.session.create({ data: {
    userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 86_400_000), adminVerifiedAt: admin ? new Date() : null,
  } });
  return (method: string, url: string, payload?: unknown) => app.inject({
    method: method as any, url, payload: payload as any,
    headers: { cookie: `otabill_session=${token}`, origin: "http://localhost:5173" },
  });
}

const stamp = (name: string, at: Date) => writeFile(path.join(statusDir, name), `${Math.floor(at.getTime() / 1000)}\n`);

before(async () => {
  if (!enabled) return;
  statusDir = await mkdtemp(path.join(os.tmpdir(), "otabill-lot5-status-"));
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  Object.assign(config.backupWatch, originalWatch);
  config.ollamaEnabled = originalOllama;
  await app.close();
  await prisma.opsAlertState.deleteMany({ where: { key: BACKUP_ALERT_KEY } });
  await deleteIntegrationTenants(prisma, userIds);
  await prisma.$disconnect();
  await rm(statusDir, { recursive: true, force: true });
});

test("INF-02 and MAIL-05 the administrator reads the state of backups and the space taken by files", { skip: !enabled }, async () => {
  const admin = await account("chef", "ADMIN");
  const user = await account("simple", "USER");
  const asAdmin = await session(admin.id, true);
  const asUser = await session(user.id);

  // Réservé à l'administration ouverte par son second facteur.
  assert.equal((await asUser("GET", "/api/admin/system")).statusCode, 403);
  const closed = await (await session((await account("sans-code", "ADMIN")).id))("GET", "/api/admin/system");
  assert.equal(closed.statusCode, 403);
  assert.equal(closed.json().code, "ADMIN_SECOND_FACTOR_SETUP");

  // Hors Compose : rien n'est surveillé, la mesure du stockage reste lisible.
  Object.assign(config.backupWatch, { statusDir: "", offsiteExpected: true, restoreExpected: true });
  const bare = (await asAdmin("GET", "/api/admin/system")).json();
  assert.deepEqual(bare.backups, { monitored: false, checks: [], offsiteEncrypted: null });
  assert.ok(bare.storage.databaseBytes > 1_000_000, "taille de la base lue dans PostgreSQL");
  assert.ok(bare.storage.fileBytes > 0 && bare.storage.fileBytes < bare.storage.databaseBytes, "tables de fichiers mesurées");
  assert.equal(bare.storage.thresholdBytes, 2048 * 1024 * 1024);
  assert.equal(bare.storage.overThreshold, false);

  // Avec le volume d'état : un contrôle à jour, un en retard, un jamais réussi.
  Object.assign(config.backupWatch, { statusDir });
  const now = new Date();
  await stamp("local-last-success", new Date(now.getTime() - 2 * HOUR));
  await stamp("offsite-last-success", new Date(now.getTime() - 40 * HOUR));
  await writeFile(path.join(statusDir, "offsite-remote-type"), "crypt\n");
  const watched = (await asAdmin("GET", "/api/admin/system")).json();
  assert.equal(watched.backups.monitored, true);
  assert.equal(watched.backups.offsiteEncrypted, true);
  assert.deepEqual(watched.backups.checks.map((check: any) => [check.key, check.state, check.maxAgeHours]), [
    ["local", "ok", 26], ["offsite", "late", 36], ["restore", "missing", 192],
  ]);
  assert.equal(new Date(watched.backups.checks[0].at).getTime(), Math.floor((now.getTime() - 2 * HOUR) / 1000) * 1000);
  assert.equal(watched.backups.checks[2].at, null);

  // La réponse ne dit rien du serveur lui-même : ni chemin, ni nom de remote.
  assert.doesNotMatch(JSON.stringify(watched), new RegExp(statusDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("INF-02 the alert is written once to the active administrators, whatever the number of instances, then its end", { skip: !enabled }, async () => {
  await prisma.opsAlertState.deleteMany({ where: { key: BACKUP_ALERT_KEY } });
  const active = await account("actif", "ADMIN");
  const suspended = await account("suspendu", "ADMIN");
  await prisma.user.update({ where: { id: suspended.id }, data: { status: "SUSPENDED" } });
  const sent: Array<{ to: string; subject: string }> = [];
  const mailer = { send: async (mail: any) => { sent.push(mail); return { id: "essai" } as any; } };
  const options = { statusDir, offsiteExpected: true, restoreExpected: true };
  const start = new Date();
  const fresh = async (at: Date, names: string[]) => { for (const name of names) await stamp(name, at); };

  await fresh(start, ["offsite-last-success", "restore-last-success"]);
  await stamp("local-last-success", new Date(start.getTime() - 30 * HOUR));
  assert.equal(await runBackupWatch(prisma, mailer, options, start), "waiting");
  const row = await prisma.opsAlertState.findUniqueOrThrow({ where: { key: BACKUP_ALERT_KEY } });
  assert.equal(row.signature, "local:late");
  assert.equal(row.since?.getTime(), start.getTime());

  // Deux instances passent au même moment : un seul message par administrateur actif.
  const due = new Date(start.getTime() + 2 * HOUR);
  const outcomes = await Promise.all([runBackupWatch(prisma, mailer, options, due), runBackupWatch(prisma, mailer, options, due)]);
  assert.deepEqual(outcomes.sort(), ["alerted", "quiet"]);
  const mine = () => sent.filter((mail) => mail.to === active.email || mail.to === suspended.email);
  assert.deepEqual(mine().map((mail) => [mail.to, mail.subject]), [[active.email, "Sauvegardes d'OtaBill : à vérifier"]]);

  // Rien d'autre avant le lendemain, même après un redémarrage (l'état est en base).
  assert.equal(await runBackupWatch(prisma, mailer, options, new Date(due.getTime() + 5 * HOUR)), "quiet");
  assert.equal(mine().length, 1);

  // La sauvegarde repart : message de fin, ligne remise à zéro.
  const fixed = new Date(due.getTime() + 6 * HOUR);
  await fresh(fixed, ["local-last-success", "offsite-last-success", "restore-last-success"]);
  assert.equal(await runBackupWatch(prisma, mailer, options, fixed), "recovered");
  assert.equal(mine().at(-1)?.subject, "Sauvegardes d'OtaBill : tout est rentré dans l'ordre");
  const cleared = await prisma.opsAlertState.findUniqueOrThrow({ where: { key: BACKUP_ALERT_KEY } });
  assert.deepEqual([cleared.signature, cleared.sentSignature, cleared.since, cleared.lastSentAt], ["", "", null, null]);
  assert.equal(await runBackupWatch(prisma, mailer, options, new Date(fixed.getTime() + HOUR)), "ok");
  assert.equal(mine().length, 2);
});

test("INF-03 without Ollama the brief routes answer at once and the screen is told", { skip: !enabled }, async () => {
  const user = await account("brief", "USER");
  const call = await session(user.id);
  const realFetch = globalThis.fetch;
  let outbound = 0;
  globalThis.fetch = (async () => { outbound += 1; throw new Error("aucun appel sortant attendu"); }) as typeof fetch;
  try {
    config.ollamaEnabled = false;
    const status = (await call("GET", "/api/ai/chat/status")).json();
    assert.equal(status.brief, false);
    for (const url of ["/api/ai/draft-devis", "/api/ai/line"]) {
      const refused = await call("POST", url, { description: "Trois jours de design à 650 CHF par jour" });
      assert.equal(refused.statusCode, 503, url);
      assert.equal(refused.json().code, "AI_BRIEF_DISABLED", url);
      assert.equal(refused.json().error, "Le générateur de brief n'est pas activé sur cette installation.");
    }
    assert.equal(outbound, 0);
    assert.equal(await prisma.aiDraft.count({ where: { userId: user.id } }), 0);

    config.ollamaEnabled = true;
    assert.equal((await call("GET", "/api/ai/chat/status")).json().brief, true);
  } finally {
    globalThis.fetch = realFetch;
    config.ollamaEnabled = originalOllama;
  }
});
