import assert from "node:assert/strict";
import test from "node:test";
import { executeReminder, processDueReminders } from "./reminders.js";
import { buildReminderEmail } from "./reminderTemplates.js";
import { MailerError } from "../services/mailer.js";

function fakeMailer(impl: () => { id: string | null }) {
  const sent: any[] = [];
  return { sent, async send(mail: any) { sent.push(mail); return impl(); } };
}

function normalizeUpdate(data: any) {
  const out: any = { ...data };
  if (data.attempts && typeof data.attempts === "object" && "increment" in data.attempts) delete out.attempts;
  return out;
}

function makeCtx(over: Partial<any> = {}) {
  const state: any = {
    reminders: new Map<string, any>(),
    seq: 0,
    events: [] as any[],
    emails: [] as any[],
    publicAccesses: [] as any[],
    facture: {
      id: "f1", userId: "u1", number: "F-2026-0001", amountCts: 50000, currency: "CHF",
      dueDate: new Date("2026-07-01T00:00:00Z"), status: "SENT",
      client: { name: "Client A", email: "client@x.ch" },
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
        if (row) {
          Object.assign(row, normalizeUpdate(data));
          if (data.attempts?.increment) row.attempts += data.attempts.increment;
          row.updatedAt = new Date();
        }
        return row;
      },
    },
    facture: {
      findUnique: async ({ where }: any) => (where.id === state.facture.id ? state.facture : null),
      update: async () => ({}),
      findMany: async () => [{ ...state.facture, user: { id: "u1", company: "Studio", email: "u@studio.ch", defaultCurrency: "CHF" }, reminders: [...state.reminders.values()].map((r) => ({ stage: r.stage, status: r.status })) }],
    },
    publicDocumentAccess: {
      upsert: async ({ where, create }: any) => {
        const existing = state.publicAccesses.find((row: any) => row.tokenHash === where.tokenHash);
        if (existing) return existing;
        const row = { id: "pa" + ++state.seq, ...create };
        state.publicAccesses.push(row);
        return row;
      },
    },
    emailMessage: {
      create: async ({ data }: any) => {
        if (state.emails.some((row: any) => row.userId === data.userId && row.idempotencyKey === data.idempotencyKey)) {
          const error: any = new Error("duplicate intent");
          error.code = "P2002";
          throw error;
        }
        const now = new Date();
        const row = { id: "e" + ++state.seq, attempts: 0, providerId: null, error: null, createdAt: now, updatedAt: now, ...data };
        state.emails.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        if (where.id) return state.emails.find((row: any) => row.id === where.id) ?? null;
        if (where.userId_idempotencyKey) {
          return state.emails.find((row: any) =>
            row.userId === where.userId_idempotencyKey.userId
            && row.idempotencyKey === where.userId_idempotencyKey.idempotencyKey) ?? null;
        }
        return null;
      },
      updateMany: async ({ where, data }: any) => {
        const row = state.emails.find((item: any) => item.id === where.id);
        if (!row || (where.status?.in && !where.status.in.includes(row.status))) return { count: 0 };
        Object.assign(row, data, {
          attempts: data.attempts?.increment ? row.attempts + data.attempts.increment : row.attempts,
          updatedAt: new Date(),
        });
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const row = state.emails.find((item: any) => item.id === where.id);
        if (!row) throw new Error("email not found");
        Object.assign(row, data, { updatedAt: new Date() });
        return { ...row };
      },
    },
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.dedupeKey && state.events.some((x: any) => x.dedupeKey === data.dedupeKey)) { const e: any = new Error("d"); e.code = "P2002"; throw e; }
        state.events.push(data);
        return data;
      },
    },
  };
  prisma.$transaction = async (input: any) => typeof input === "function" ? input(prisma) : Promise.all(input);
  return { prisma, state };
}

const params = (over: any = {}) => ({
  facture: over.facture,
  user: { id: "u1", company: "Studio", email: "u@studio.ch", defaultCurrency: "CHF" },
  stage: 2, tone: "NEUTRAL" as const, daysOverdue: 7, now: new Date("2026-07-08T10:00:00Z"),
  ...over,
});

test("a successful reminder is sent, recorded, and emits exactly one REMINDER_SENT", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "prov-1" }));
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(out.status, "sent");
  assert.equal(mailer.sent.length, 1);
  assert.equal(state.reminders.get("f1:2").status, "sent");
  assert.equal(state.emails.filter((e: any) => e.status === "sent").length, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
  assert.equal(state.events.find((e: any) => e.type === "REMINDER_SENT").metadata.stageLabel, "Deuxième relance");
});

test("re-running the same stage is idempotent (already sent -> skipped)", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "p" }));
  await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  const out2 = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(out2.status, "skipped");
  assert.equal(mailer.sent.length, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a concurrent pending reservation is not double-sent", async () => {
  const { prisma, state } = makeCtx();
  // Simule un autre worker : ligne pending fraîche déjà présente.
  state.reminders.set("f1:2", { id: "r-other", factureId: "f1", stage: 2, status: "pending", updatedAt: new Date(), attempts: 0 });
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
});

test("a facture paid between planning and execution is not reminded", async () => {
  const { prisma, state } = makeCtx();
  state.facture.status = "PAID"; // payée avant l'exécution
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
  assert.equal(state.events.length, 0);
});

test("a provider error records failure without REMINDER_SENT, and a retry then succeeds", async () => {
  const { prisma, state } = makeCtx();
  let attempt = 0;
  const mailer = fakeMailer(() => { attempt += 1; if (attempt === 1) throw new MailerError("provider 500"); return { id: "p2" }; });
  const first = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(first.status, "failed");
  assert.equal(state.reminders.get("f1:2").status, "failed");
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 0);
  // Retry : la ligne « failed » est reprise et l'envoi réussit.
  const second = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(second.status, "sent");
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a client without email fails cleanly (retryable), no event", async () => {
  const { prisma, state } = makeCtx();
  state.facture.client = { name: "Client A", email: null };
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(out.status, "failed");
  assert.equal(state.events.length, 0);
});

test("processDueReminders evaluates candidates and sends the due stage", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "p" }));
  const res = await processDueReminders(prisma, mailer as any, { now: new Date("2026-07-08T10:00:00Z") });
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


test("a reminder requests only the balance after issued credits", async () => {
  const { prisma, state } = makeCtx({ avoirs: [{ amountCts: -10000, issuedAt: new Date() }] });
  const mailer = fakeMailer(() => ({ id: "partial-credit" }));
  const result = await executeReminder(prisma, mailer as any, params({ facture: state.facture }));
  assert.equal(result.status, "sent");
  assert.match(state.emails[0].bodyText, /400/);
  assert.doesNotMatch(state.emails[0].bodyText, /500/);
});
