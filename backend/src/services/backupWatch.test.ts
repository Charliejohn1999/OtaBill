import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { backupAlertEmail, backupRecoveredEmail } from "../domain/backupAlertEmails.js";
import { readBackupStatus } from "./backupStatus.js";
import { runBackupWatch } from "./backupWatch.js";

const NOW = new Date("2026-12-15T19:00:00.000Z");
const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours: number, from: Date = NOW) => new Date(from.getTime() - hours * HOUR);

async function statusDir(markers: Record<string, Date | string>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "otabill-backup-status-"));
  for (const [name, value] of Object.entries(markers)) {
    await writeFile(path.join(dir, name), value instanceof Date ? `${Math.floor(value.getTime() / 1000)}\n` : value);
  }
  return dir;
}

// Une seule ligne d'état et la liste des administrateurs : c'est tout ce que
// la surveillance lit et écrit.
function fakePrisma(admins = ["admin@otabill.local"]) {
  let row: any = null;
  const matches = (where: any) => row && Object.entries(where).every(([key, value]) => {
    const current = row[key];
    if (value instanceof Date || current instanceof Date) return (current?.getTime?.() ?? null) === ((value as Date | null)?.getTime?.() ?? null);
    return current === value;
  });
  return {
    get row() { return row; },
    user: { findMany: async () => admins.map((email) => ({ email })) },
    opsAlertState: {
      findUnique: async () => (row ? { ...row } : null),
      upsert: async ({ create }: any) => { row ??= { signature: "", since: null, sentSignature: "", lastSentAt: null, ...create }; return row; },
      updateMany: async ({ where, data }: any) => { if (!matches(where)) return { count: 0 }; row = { ...row, ...data }; return { count: 1 }; },
    },
  };
}

function fakeMailer() {
  const sent: Array<{ to: string; subject: string; text: string }> = [];
  return { sent, send: async (mail: any) => { sent.push(mail); return { id: "test" } as any; } };
}

const expectAll = { offsiteExpected: true, restoreExpected: true };

test("INF-02 backup status reads the three markers and names what is late, missing or sent in clear", async () => {
  const dir = await statusDir({
    "local-last-success": hoursAgo(27),
    "offsite-last-success": hoursAgo(35),
    "offsite-remote-type": "s3\n",
  });
  try {
    const status = await readBackupStatus({ statusDir: dir, ...expectAll }, NOW);
    assert.equal(status.monitored, true);
    assert.deepEqual(status.checks.map((check) => [check.key, check.state]), [["local", "late"], ["offsite", "ok"], ["restore", "missing"]]);
    assert.deepEqual(status.problems, ["local:late", "restore:missing", "offsite:plaintext"]);

    // 36 heures pour la copie hors site (seuil de l'audit), pas une de plus.
    await writeFile(path.join(dir, "offsite-last-success"), `${Math.floor(hoursAgo(37).getTime() / 1000)}`);
    await writeFile(path.join(dir, "offsite-remote-type"), "crypt");
    const late = await readBackupStatus({ statusDir: dir, ...expectAll }, NOW);
    assert.deepEqual(late.problems, ["local:late", "offsite:late", "restore:missing"]);

    // Un contrôle non prévu ne compte pas, même sans marqueur.
    const reduced = await readBackupStatus({ statusDir: dir, offsiteExpected: false, restoreExpected: false }, NOW);
    assert.deepEqual(reduced.checks.map((check) => check.state), ["late", "off", "off"]);
    assert.deepEqual(reduced.problems, ["local:late"]);

    // Marqueur illisible ou daté du futur : traité comme absent, jamais comme un succès.
    await writeFile(path.join(dir, "local-last-success"), "pas une date");
    await writeFile(path.join(dir, "restore-last-success"), `${Math.floor(NOW.getTime() / 1000) + 3 * 24 * 3600}`);
    const broken = await readBackupStatus({ statusDir: dir, ...expectAll }, NOW);
    assert.deepEqual(broken.checks.map((check) => check.state), ["missing", "late", "missing"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  assert.deepEqual(await readBackupStatus({ statusDir: "", ...expectAll }, NOW), { monitored: false, checks: [], offsiteRemoteType: null, problems: [] });
});

test("INF-02 a late backup is reported after two hours, once, then daily, and its end is announced", async () => {
  const dir = await statusDir({ "local-last-success": hoursAgo(30), "offsite-last-success": hoursAgo(1), "restore-last-success": hoursAgo(24), "offsite-remote-type": "crypt" });
  const prisma = fakePrisma(["admin@otabill.local", "second@otabill.local"]);
  const mailer = fakeMailer();
  const options = { statusDir: dir, ...expectAll };
  try {
    // Rien avant deux heures : un déploiement ou un redémarrage ne fait pas écrire.
    assert.equal(await runBackupWatch(prisma, mailer, options, NOW), "waiting");
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(NOW.getTime() + HOUR)), "waiting");
    assert.equal(mailer.sent.length, 0);

    const first = new Date(NOW.getTime() + 2 * HOUR);
    assert.equal(await runBackupWatch(prisma, mailer, options, first), "alerted");
    assert.deepEqual(mailer.sent.map((mail) => mail.to), ["admin@otabill.local", "second@otabill.local"]);
    assert.equal(mailer.sent[0].subject, "Sauvegardes d'OtaBill : à vérifier");
    assert.match(mailer.sent[0].text, /Sauvegarde locale : la dernière réussie date du 14\.12\.2026 à 14:00/);
    assert.match(mailer.sent[0].text, /docker logs otabill-postgres-backup --tail 50/);
    assert.doesNotMatch(mailer.sent[0].text, /Copie hors site|Essai de restauration/);

    // Les passages suivants se taisent jusqu'au lendemain.
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(first.getTime() + HOUR)), "quiet");
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(first.getTime() + 23 * HOUR)), "quiet");
    assert.equal(mailer.sent.length, 2);
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(first.getTime() + 24 * HOUR)), "alerted");
    assert.equal(mailer.sent.length, 4);

    // Un second problème s'ajoute : message tout de suite, sans attendre un jour.
    const later = new Date(first.getTime() + 26 * HOUR);
    await writeFile(path.join(dir, "offsite-last-success"), `${Math.floor(hoursAgo(40, later).getTime() / 1000)}`);
    assert.equal(await runBackupWatch(prisma, mailer, options, later), "alerted");
    assert.match(mailer.sent.at(-1)!.text, /Copie hors site : la dernière réussie date du/);
    // Il disparaît puis revient dans l'heure : pas de nouveau message.
    await writeFile(path.join(dir, "offsite-last-success"), `${Math.floor(later.getTime() / 1000)}`);
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(later.getTime() + HOUR)), "quiet");
    const count = mailer.sent.length;

    // Tout rentre dans l'ordre : un message de fin, puis plus rien.
    const fixed = new Date(later.getTime() + 2 * HOUR);
    await writeFile(path.join(dir, "local-last-success"), `${Math.floor(fixed.getTime() / 1000)}`);
    assert.equal(await runBackupWatch(prisma, mailer, options, fixed), "recovered");
    assert.equal(mailer.sent.length, count + 2);
    assert.equal(mailer.sent.at(-1)!.subject, "Sauvegardes d'OtaBill : tout est rentré dans l'ordre");
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(fixed.getTime() + HOUR)), "ok");
    assert.equal(mailer.sent.length, count + 2);
    assert.equal(prisma.row.since, null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("INF-02 a problem that ends within two hours writes to nobody", async () => {
  const dir = await statusDir({ "local-last-success": hoursAgo(1), "offsite-last-success": hoursAgo(1), "offsite-remote-type": "crypt" });
  const prisma = fakePrisma();
  const mailer = fakeMailer();
  const options = { statusDir: dir, ...expectAll };
  try {
    // Juste après un déploiement, l'essai de restauration n'a pas encore tourné.
    assert.equal(await runBackupWatch(prisma, mailer, options, NOW), "waiting");
    await writeFile(path.join(dir, "restore-last-success"), `${Math.floor(NOW.getTime() / 1000)}`);
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(NOW.getTime() + HOUR)), "ok");
    assert.equal(await runBackupWatch(prisma, mailer, options, new Date(NOW.getTime() + 3 * HOUR)), "ok");
    assert.equal(mailer.sent.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("INF-02 an off-site copy never configured is recalled weekly, and can be declared not expected", async () => {
  const dir = await statusDir({ "local-last-success": hoursAgo(1), "restore-last-success": hoursAgo(2) });
  const prisma = fakePrisma();
  const mailer = fakeMailer();
  const options = { statusDir: dir, ...expectAll };
  try {
    assert.equal(await runBackupWatch(prisma, mailer, options, NOW), "waiting");
    const first = new Date(NOW.getTime() + 2 * HOUR);
    assert.equal(await runBackupWatch(prisma, mailer, options, first), "alerted");
    assert.match(mailer.sent[0].text, /aucune copie n'a encore réussi/);
    assert.match(mailer.sent[0].text, /BACKUP_OFFSITE_EXPECTED=0/);
    assert.match(mailer.sent[0].text, /revient chaque semaine/);
    // Les deux autres contrôles continuent de réussir pendant ce temps.
    const at = async (days: number) => {
      const moment = new Date(first.getTime() + days * 24 * HOUR);
      for (const name of ["local-last-success", "restore-last-success"]) await writeFile(path.join(dir, name), `${Math.floor(moment.getTime() / 1000)}`);
      return moment;
    };
    assert.equal(await runBackupWatch(prisma, mailer, options, await at(6)), "quiet");
    assert.equal(await runBackupWatch(prisma, mailer, options, await at(7)), "alerted");
    assert.equal(mailer.sent.length, 2);

    // Déclarée non prévue : plus de problème, donc message de fin puis silence.
    const silenced = { statusDir: dir, offsiteExpected: false, restoreExpected: true };
    assert.equal(await runBackupWatch(prisma, mailer, silenced, await at(8)), "recovered");
    assert.equal(await runBackupWatch(prisma, mailer, silenced, await at(30)), "ok");
    assert.equal(mailer.sent.length, 3);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  // Hors Compose, aucun volume d'état : rien n'est lu ni écrit.
  assert.equal(await runBackupWatch(prisma, mailer, { statusDir: "", ...expectAll }, NOW), "off");
});

test("INF-02 two instances reading the same state send one message", async () => {
  const dir = await statusDir({ "local-last-success": hoursAgo(30), "offsite-last-success": hoursAgo(1), "restore-last-success": hoursAgo(1), "offsite-remote-type": "crypt" });
  const prisma = fakePrisma();
  const mailer = fakeMailer();
  const options = { statusDir: dir, ...expectAll };
  try {
    await runBackupWatch(prisma, mailer, options, NOW);
    const due = new Date(NOW.getTime() + 2 * HOUR);
    const outcomes = await Promise.all([runBackupWatch(prisma, mailer, options, due), runBackupWatch(prisma, mailer, options, due)]);
    assert.deepEqual(outcomes.sort(), ["alerted", "quiet"]);
    assert.equal(mailer.sent.length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("INF-02 alert emails keep one line per problem and a plain subject", () => {
  const mail = backupAlertEmail({
    problems: ["local:missing", "offsite:plaintext", "restore:late"],
    lastSuccess: { local: null, offsite: NOW, restore: new Date("2026-12-01T03:00:00.000Z") },
  }, NOW);
  assert.match(mail.text, /relevé ceci le 15\.12\.2026 à 20:00/);
  assert.match(mail.text, /Sauvegarde locale : aucune réussite n'est enregistrée/);
  assert.match(mail.text, /partent en clair/);
  assert.match(mail.text, /Essai de restauration : la dernière réussie date du 01\.12\.2026 à 04:00/);
  assert.match(mail.text, /revient chaque jour/);
  assert.equal(mail.text.split("\n").filter((line) => line.startsWith("- ")).length, 3);
  for (const message of [mail, backupRecoveredEmail(NOW)]) assert.doesNotMatch(message.subject, /[\r\n]/);
});
