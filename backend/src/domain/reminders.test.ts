import assert from "node:assert/strict";
import test from "node:test";
import { usageCounterFake } from "../testing/usageCounterFake.js";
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
    factureFindManyCalls: [] as any[],
    factures: null as any[] | null,
    failReminderSentUpdate: false,
    failEventWrite: false,
    // Horloge du mock pour updatedAt (Prisma @updatedAt) ; null = horloge réelle.
    clock: null as Date | null,
    publicAccesses: [] as any[],
    facture: {
      id: "f1", userId: "u1", number: "F-2026-0001", amountCts: 50000, currency: "CHF",
      dueDate: new Date("2026-07-01T00:00:00Z"), status: "SENT",
      client: { name: "Client A", email: "client@x.ch" },
      ...over,
    },
  };
  const prisma: any = {
    usageCounter: usageCounterFake(),
    reminder: {
      create: async ({ data }: any) => {
        const key = `${data.factureId}:${data.stage}`;
        if (state.reminders.has(key)) { const e: any = new Error("dup"); e.code = "P2002"; throw e; }
        const row = { id: "r" + ++state.seq, attempts: 0, updatedAt: state.clock ?? new Date(), ...data };
        state.reminders.set(key, row);
        return row;
      },
      findUnique: async ({ where }: any) => {
        const { factureId, stage } = where.factureId_stage;
        return state.reminders.get(`${factureId}:${stage}`) ?? null;
      },
      updateMany: async ({ where, data }: any) => {
        const row = [...state.reminders.values()].find((r) => r.id === where.id);
        if (!row || row.status !== where.status || row.updatedAt.getTime() !== new Date(where.updatedAt).getTime()) return { count: 0 };
        if (state.failReminderSentUpdate && data.status === "sent") throw new Error("db down");
        Object.assign(row, normalizeUpdate(data), { updatedAt: data.updatedAt ?? state.clock ?? new Date() });
        if (data.attempts?.increment) row.attempts += data.attempts.increment;
        return { count: 1 };
      },
      deleteMany: async ({ where }: any) => {
        for (const [key, row] of state.reminders) {
          if (row.id === where.id && (!where.status || row.status === where.status)) state.reminders.delete(key);
        }
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        if (state.failReminderSentUpdate && data.status === "sent") throw new Error("db down");
        const row = [...state.reminders.values()].find((r) => r.id === where.id);
        if (row) {
          Object.assign(row, normalizeUpdate(data));
          if (data.attempts?.increment) row.attempts += data.attempts.increment;
          row.updatedAt = state.clock ?? new Date();
        }
        return row;
      },
    },
    facture: {
      findUnique: async ({ where }: any) => (state.factures?.find((f: any) => f.id === where.id) ?? (where.id === state.facture.id ? state.facture : null)),
      update: async () => ({}),
      findMany: async (args: any) => {
        state.factureFindManyCalls.push(args);
        if (state.factures) {
          const sorted = [...state.factures].sort((a: any, b: any) => a.id.localeCompare(b.id));
          const start = args.where.id ? sorted.filter((f: any) => f.id <= args.where.id.gt).length : 0;
          return sorted.slice(start, start + (args.take ?? sorted.length)).map((f: any) => ({
            ...f,
            user: { id: f.userId, company: "Studio", email: "u@studio.ch", defaultCurrency: "CHF" },
            reminders: [...state.reminders.values()].filter((r) => r.factureId === f.id).map((r) => ({ stage: r.stage, status: r.status })),
          }));
        }
        return [{ ...state.facture, user: { id: "u1", company: "Studio", email: "u@studio.ch", defaultCurrency: "CHF" }, reminders: [...state.reminders.values()].map((r) => ({ stage: r.stage, status: r.status })) }];
      },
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
      findMany: async ({ where }: any) => state.emails.filter((row: any) =>
        row.userId === where.userId
        && row.factureId === where.factureId
        && where.OR.some((cond: any) => typeof cond.idempotencyKey === "string"
          ? row.idempotencyKey === cond.idempotencyKey
          : row.idempotencyKey.startsWith(cond.idempotencyKey.startsWith))),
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
      createMany: async ({ data, skipDuplicates }: any) => {
        if (state.failEventWrite) throw new Error("event write failed");
        let count = 0;
        for (const row of data) {
          if (row.dedupeKey && state.events.some((x: any) => x.dedupeKey === row.dedupeKey)) {
            if (!skipDuplicates) { const e: any = new Error("d"); e.code = "P2002"; throw e; }
            continue;
          }
          state.events.push(row);
          count += 1;
        }
        return { count };
      },
      create: async ({ data }: any) => {
        if (data.dedupeKey && state.events.some((x: any) => x.dedupeKey === data.dedupeKey)) { const e: any = new Error("d"); e.code = "P2002"; throw e; }
        state.events.push(data);
        return data;
      },
    },
  };
  // Transaction simulée avec rollback des relances et événements (atomicité).
  prisma.$transaction = async (input: any) => {
    if (typeof input !== "function") return Promise.all(input);
    const reminders = new Map([...state.reminders].map(([k, v]: any) => [k, { ...v }]));
    const events = [...state.events];
    try {
      return await input(prisma);
    } catch (error) {
      state.reminders = reminders;
      state.events = events;
      throw error;
    }
  };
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

const later = (base: Date, ms: number) => new Date(base.getTime() + ms);
const T0 = new Date("2026-07-08T10:00:00Z");

test("email accepted but sent/event write fails: replay reconciles without resending, even with new content", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "prov-ok" }));
  state.failEventWrite = true;
  state.clock = T0;
  await assert.rejects(executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 })));
  assert.equal(mailer.sent.length, 1);
  // Atomicité : ni statut `sent` sans événement, ni événement sans statut.
  assert.equal(state.reminders.get("f1:2").status, "pending");
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 0);

  state.failEventWrite = false;
  // Pending frais : un autre worker est supposé actif, pas de reprise.
  state.clock = later(T0, 60_000);
  const tooSoon = await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: later(T0, 60_000) }));
  assert.equal(tooSoon.status, "skipped");

  // Le lendemain : contenu différent (jours de retard), mais aucun renvoi.
  state.clock = later(T0, 24 * 3600_000);
  const replay = await executeReminder(prisma, mailer as any, params({ facture: state.facture, daysOverdue: 8, now: later(T0, 24 * 3600_000) }));
  assert.equal(replay.status, "sent");
  assert.equal(mailer.sent.length, 1);
  const row = state.reminders.get("f1:2");
  assert.equal(row.status, "sent");
  assert.equal(row.emailMessageId, state.emails[0].id);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a failed reminder whose email was in fact sent is reconciled, not resent", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => ({ id: "prov-ok" }));
  state.failReminderSentUpdate = true;
  await assert.rejects(executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 })));
  state.failReminderSentUpdate = false;
  state.reminders.get("f1:2").status = "failed";
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture, daysOverdue: 9, now: later(T0, 2 * 24 * 3600_000) }));
  assert.equal(out.status, "sent");
  assert.equal(mailer.sent.length, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("an uncertain provider outcome is never resent automatically", async () => {
  const { prisma, state } = makeCtx();
  const mailer = fakeMailer(() => { throw new MailerError("timeout", "unknown"); });
  const first = await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 }));
  assert.equal(first.status, "failed");
  assert.equal(mailer.sent.length, 1);
  const second = await executeReminder(prisma, mailer as any, params({ facture: state.facture, daysOverdue: 8, now: later(T0, 24 * 3600_000) }));
  assert.equal(second.status, "failed");
  assert.equal(second.reason, "résultat provider inconnu");
  assert.equal(mailer.sent.length, 1);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 0);
});

test("a definitive failure retried the next day with new content opens a new attempt with its own public link", async () => {
  const { prisma, state } = makeCtx();
  let attempt = 0;
  const mailer = fakeMailer(() => { attempt += 1; if (attempt === 1) throw new MailerError("rejected"); return { id: "p2" }; });
  assert.equal((await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 }))).status, "failed");
  const second = await executeReminder(prisma, mailer as any, params({ facture: state.facture, daysOverdue: 8, now: later(T0, 24 * 3600_000) }));
  assert.equal(second.status, "sent");
  assert.equal(mailer.sent.length, 2);
  assert.deepEqual(state.emails.map((e: any) => e.idempotencyKey), ["reminder:f1:2", "reminder:f1:2:a1"]);
  assert.notEqual(state.emails[0].publicAccessId, state.emails[1].publicAccessId);
  assert.equal(state.publicAccesses.length, 2);
  assert.equal(state.reminders.get("f1:2").attempts, 2);
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("replaying an already sent reminder restores a missing REMINDER_SENT without sending", async () => {
  const { prisma, state } = makeCtx();
  const sentAt = new Date("2026-07-08T09:00:00Z");
  state.reminders.set("f1:2", { id: "r-legacy", factureId: "f1", stage: 2, status: "sent", sentAt, updatedAt: sentAt, attempts: 1 });
  const mailer = fakeMailer(() => ({ id: "p" }));
  const out = await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 }));
  assert.equal(out.status, "skipped");
  assert.equal(mailer.sent.length, 0);
  const events = state.events.filter((e: any) => e.type === "REMINDER_SENT");
  assert.equal(events.length, 1);
  assert.equal(events[0].occurredAt.getTime(), sentAt.getTime());
  await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 }));
  assert.equal(state.events.filter((e: any) => e.type === "REMINDER_SENT").length, 1);
});

test("a facture paid before execution releases the reservation it created", async () => {
  const { prisma, state } = makeCtx();
  state.facture.status = "PAID";
  const mailer = fakeMailer(() => ({ id: "p" }));
  await executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 }));
  assert.equal(state.reminders.size, 0);
});

test("two workers resuming the same failed reminder: only one claims it", async () => {
  const { prisma, state } = makeCtx();
  const failedAt = new Date("2026-07-07T10:00:00Z");
  state.reminders.set("f1:2", { id: "r-f", factureId: "f1", stage: 2, status: "failed", updatedAt: failedAt, attempts: 1 });
  const mailer = fakeMailer(() => ({ id: "p" }));
  state.clock = T0;
  const [a, b] = await Promise.all([
    executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 })),
    executeReminder(prisma, mailer as any, params({ facture: state.facture, now: T0 })),
  ]);
  assert.deepEqual([a.status, b.status].sort(), ["sent", "skipped"]);
  assert.equal(mailer.sent.length, 1);
});

test("processDueReminders paginates the due scan with a stable id cursor", async () => {
  const { prisma, state } = makeCtx();
  state.factures = ["f5", "f3", "f1", "f4", "f2"].map((id, i) => ({
    ...state.facture, id, number: `F-2026-000${i + 1}`, client: { name: "C", email: `${id}@x.ch` },
  }));
  const mailer = fakeMailer(() => ({ id: "p" }));
  const res = await processDueReminders(prisma, mailer as any, { now: T0, pageSize: 2 });
  assert.deepEqual(res, { evaluated: 5, sent: 5, skipped: 0, failed: 0 });
  assert.equal(mailer.sent.length, 5);
  assert.equal(state.factureFindManyCalls.length, 3);
  assert.ok(state.factureFindManyCalls.every((c: any) => c.take === 2 && c.orderBy.id === "asc"));
  assert.equal(state.factureFindManyCalls[0].cursor, undefined);
  assert.deepEqual(state.factureFindManyCalls[1].where.id, { gt: "f2" });
  assert.deepEqual(state.factureFindManyCalls[2].where.id, { gt: "f4" });
  // Rejouer la passe ne renvoie rien.
  const again = await processDueReminders(prisma, mailer as any, { now: T0, pageSize: 2 });
  assert.equal(again.sent, 0);
  assert.equal(mailer.sent.length, 5);
});

test("processDueReminders keeps going when one facture throws", async () => {
  const { prisma, state } = makeCtx();
  state.factures = ["f1", "f2"].map((id) => ({ ...state.facture, id, client: { name: "C", email: `${id}@x.ch` } }));
  const originalCreate = prisma.reminder.create;
  prisma.reminder.create = async (args: any) => {
    if (args.data.factureId === "f1") throw new Error("db glitch");
    return originalCreate(args);
  };
  const errors: any[] = [];
  const mailer = fakeMailer(() => ({ id: "p" }));
  const res = await processDueReminders(prisma, mailer as any, { now: T0, log: { error: (o) => errors.push(o) } });
  assert.deepEqual(res, { evaluated: 2, sent: 1, skipped: 0, failed: 1 });
  assert.equal(errors.length, 1);
});
