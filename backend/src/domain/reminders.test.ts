import assert from "node:assert/strict";
import test from "node:test";
import { executeReminder, processDueReminders } from "./reminders.js";
import { buildReminderEmail } from "./reminderTemplates.js";
import { MailerError } from "../services/mailer.js";

const NOW = new Date("2026-07-20T10:00:00Z");
function daysAgo(n: number) {
  const d = new Date(NOW.getTime());
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

function fakeMailer(impl: () => { id: string | null }) {
  const sent: any[] = [];
  return { sent, async send(mail: any) { sent.push(mail); return impl(); } };
}

function normalizeUpdate(data: any) {
  const out: any = { ...data };
  if (data.attempts && typeof data.attempts === "object" && "increment" in data.attempts) delete out.attempts;
  return out;
}

// Mock Prisma minimal mais fidèle : la facture est rechargée fraîche par
// executeReminder via findUnique, donc muter state.facture reflète l'état réel.
function makeCtx(over: Record<string, any> = {}) {
  const state: any = {
    reminders: new Map<string, any>(),
    seq: 0,
    events: [] as any[],
    emails: [] as any[],
    tokens: [] as any[],
    facture: {
      id: "f1", userId: "u1", number: "F-2026-0001", amountCts: 50000,
      dueDate: daysAgo(14), status: "SENT",
      client: { name: "Client A", email: "client@x.ch" },
      user: { id: "u1", company: "Studio", email: "u@studio.ch", defaultCurrency: "CHF" },
      ...over,
    },
  };
  const prisma: any = {
    reminder: {
      create: async ({ data }: any) => {
        const key = `${data.factureId}:${data.stage}`;
        if (state.reminders.has(key)) { const e: any = new Error("dup"); e.code = "P2002"; throw e; }
        const row = { id: "r" + ++state.seq, attempts: 0, updatedAt: new Date(), ...data };
        state.reminders.set(key, row);
        return row;
      },
      findUnique: async ({ where }: any) => {
        const { factureId, stage } = where.factureId_stage;
        return state.reminders.get(`${factureId}:${stage}`) ?? null;
      },
      update: async ({ where, data }: any) => {
        const row = [...state.reminders.values()].find((r) => r.id === where.id);
        if (row) { Object.assign(row, normalizeUpdate(data)); if (data.attempts?.increment) row.attempts += data.attempts.increment; row.updatedAt = new Date(); }
        return row;
      },
      delete: async ({ where }: any) => {
        for (const [k, v] of state.reminders) if (v.id === where.id) state.reminders.delete(k);
        return {};
      },
    },
    facture: {
      findUnique: async ({ where }: any) => {
        if (where.id !== state.facture.id) return null;
        return { ...state.facture, reminders: [...state.reminders.values()].map((r) => ({ stage: r.stage, status: r.status })) };
      },
      findMany: async () => [{ id: state.facture.id, userId: state.facture.userId }],
    },
    publicDocumentToken: { create: async ({ data }: any) => { state.tokens.push(data); return data; } },
    emailMessage: { create: async ({ data }: any) => { const e = { id: "e" + ++state.seq, ...data }; state.emails.push(e); return e; } },
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.dedupeKey && state.events.some((x: any) => x.dedupeKey === data.dedupeKey)) { const e: any = new Error("d"); e.code = "P2002"; throw e; }
        state.events.push(data);
        return data;
      },
    },
  };
  return { prisma, state };
}

const run = (prisma: any, mailer: any, over: any = {}) =>
  executeReminder(prisma, mailer, { factureId: "f1", userId: "u1", now: NOW, ...over });

test("a due facture (J+14) sends the FIRM stage-3 reminder, records it, emits one REMINDER_SENT", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "prov-1" }));
  const out = await run(prisma, mailer);
  assert.equal(out.status, "sent");
  assert.equal(mailer.sent.length, 1);
  assert.ok(state.reminders.get("f1:3"));
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
  assert.equal(state.events[0].metadata.stage, 3);
});

// POINT 3 : échéance repoussée dans le futur entre scan et exécution -> 0 email.
test("dueDate pushed into the future before execution sends nothing", async () => {
  const { prisma, state } = makeCtx();
  state.facture.dueDate = new Date("2026-08-15T00:00:00Z"); // plus échue
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await run(prisma, mailer);
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
  assert.equal(state.reminders.size, 0); // aucune réservation obsolète laissée
});

// POINT 3 : échéance déplacée pour ne rendre que J+3 applicable -> pas de FIRM.
test("dueDate moved so only stage 1 applies sends CORDIAL, never FIRM", async () => {
  const { prisma, state } = makeCtx();
  state.facture.dueDate = daysAgo(4); // seul J+3 atteint
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await run(prisma, mailer);
  assert.equal(out.status, "sent");
  assert.ok(state.reminders.get("f1:1"));
  assert.equal(state.reminders.get("f1:3"), undefined);
  assert.equal(state.events[0].metadata.stage, 1);
  assert.match(mailer.sent[0].subject, /Rappel/); // sujet cordial
});

test("a facture paid before execution sends nothing", async () => {
  const { prisma, state } = makeCtx();
  state.facture.status = "PAID";
  const mailer = fakeMailer(() => ({ id: "p" }));
  assert.equal((await run(prisma, mailer)).status, "skipped");
  assert.equal(mailer.sent.length, 0);
  assert.equal(state.reminders.size, 0);
});

test("a cancelled facture sends nothing", async () => {
  const { prisma, state } = makeCtx();
  state.facture.status = "CANCELLED";
  const mailer = fakeMailer(() => ({ id: "p" }));
  assert.equal((await run(prisma, mailer)).status, "skipped");
  assert.equal(mailer.sent.length, 0);
});

test("a facture without a usable dueDate sends nothing", async () => {
  const { prisma, state } = makeCtx();
  state.facture.dueDate = null;
  const mailer = fakeMailer(() => ({ id: "p" }));
  assert.equal((await run(prisma, mailer)).status, "skipped");
  assert.equal(mailer.sent.length, 0);
});

test("tenant isolation: a mismatched userId is refused", async () => {
  const { prisma } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await executeReminder(prisma, mailer as any, { factureId: "f1", userId: "OTHER", now: NOW });
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
});

test("re-running the same stage is idempotent (already sent -> skipped)", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "p" }));
  await run(prisma, mailer);
  const out2 = await run(prisma, mailer);
  assert.equal(out2.status, "skipped");
  assert.equal(mailer.sent.length, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a concurrent pending reservation is not double-sent", async () => {
  const { prisma, state } = makeCtx();
  state.reminders.set("f1:3", { id: "r-other", factureId: "f1", stage: 3, status: "pending", updatedAt: new Date(NOW.getTime() - 1000), attempts: 0 });
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await run(prisma, mailer);
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
});

test("a provider error records failure without REMINDER_SENT, and a retry then succeeds", async () => {
  const { prisma, state } = makeCtx();
  let n = 0;
  const mailer = fakeMailer(() => { n += 1; if (n === 1) throw new MailerError("provider 500"); return { id: "p2" }; });
  assert.equal((await run(prisma, mailer)).status, "failed");
  assert.equal(state.reminders.get("f1:3").status, "failed");
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 0);
  assert.equal((await run(prisma, mailer)).status, "sent");
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a client without email fails cleanly, no eternal pending reservation", async () => {
  const { prisma, state } = makeCtx();
  state.facture.client = { name: "Client A", email: null };
  const mailer = fakeMailer(() => ({ id: "p" }));
  assert.equal((await run(prisma, mailer)).status, "failed");
  assert.equal(state.reminders.size, 0); // réservation retirée
  assert.equal(state.events.length, 0);
});

test("processDueReminders drives executeReminder on candidates", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "p" }));
  const res = await processDueReminders(prisma, mailer as any, { now: NOW });
  assert.equal(res.evaluated, 1);
  assert.equal(res.sent, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("firm template stays professional: no legal threat, fees or penalty", () => {
  const { text } = buildReminderEmail("FIRM", { senderName: "Studio", clientName: "Client A", number: "F-1", amountLabel: "500.00 CHF", dueDateLabel: "1 juillet 2026", daysOverdue: 14, publicUrl: "https://x/p/tok" });
  assert.match(text, /F-1/);
  assert.match(text, /500\.00 CHF/);
  assert.doesNotMatch(text.toLowerCase(), /pénalit|frais|juridique|justice|huissier|poursuite|mise en demeure/);
});
