import assert from "node:assert/strict";
import test from "node:test";
import { MAIL_FAILURE_MESSAGES, MailerError, type Mailer } from "../services/mailer.js";
import { SendDocumentError, sendDocumentEmail } from "./sendDocument.js";
import { usageCounterFake } from "../testing/usageCounterFake.js";

function makePrisma(options: { failSentUpdateOnce?: boolean; failSentEventOnce?: boolean } = {}) {
  const state = {
    emails: [] as any[],
    accesses: [] as any[],
    events: [] as any[],
    failSentUpdateOnce: Boolean(options.failSentUpdateOnce),
    failSentEventOnce: Boolean(options.failSentEventOnce),
  };
  let seq = 0;
  const prisma: any = {
    usageCounter: usageCounterFake(),
    publicDocumentAccess: {
      upsert: async ({ where, create }: any) => {
        const existing = state.accesses.find((row) => row.tokenHash === where.tokenHash);
        if (existing) return existing;
        const row = { id: `pa-${++seq}`, ...create };
        state.accesses.push(row);
        return row;
      },
    },
    emailMessage: {
      create: async ({ data }: any) => {
        if (state.emails.some((row) => row.userId === data.userId && row.idempotencyKey === data.idempotencyKey)) {
          const error: any = new Error("duplicate send intent");
          error.code = "P2002";
          throw error;
        }
        const now = new Date();
        const row = { id: `em-${++seq}`, attempts: 0, providerId: null, error: null, createdAt: now, updatedAt: now, ...data };
        state.emails.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        if (where.id) return state.emails.find((row) => row.id === where.id) ?? null;
        const key = where.userId_idempotencyKey;
        return key
          ? state.emails.find((row) => row.userId === key.userId && row.idempotencyKey === key.idempotencyKey) ?? null
          : null;
      },
      updateMany: async ({ where, data }: any) => {
        const row = state.emails.find((item) => item.id === where.id);
        if (!row || !where.status.in.includes(row.status)) return { count: 0 };
        Object.assign(row, data, {
          attempts: row.attempts + (data.attempts?.increment ?? 0),
          updatedAt: new Date(),
        });
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const row = state.emails.find((item) => item.id === where.id);
        if (!row) throw new Error("email not found");
        if (data.status === "sent" && state.failSentUpdateOnce) {
          state.failSentUpdateOnce = false;
          throw new Error("local sent update unavailable");
        }
        Object.assign(row, data, { updatedAt: new Date() });
        return { ...row };
      },
    },
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.type === "SENT" && state.failSentEventOnce) {
          state.failSentEventOnce = false;
          throw new Error("local event journal unavailable");
        }
        if (data.dedupeKey && state.events.some((row) => row.dedupeKey === data.dedupeKey)) {
          const error: any = new Error("duplicate event");
          error.code = "P2002";
          throw error;
        }
        state.events.push(data);
        return data;
      },
    },
  };
  prisma.$transaction = async (input: any) => typeof input === "function" ? input(prisma) : Promise.all(input);
  return { prisma, state };
}

function countingMailer(implementation: () => { id: string | null }): Mailer & { calls: number } {
  return {
    provider: "resend",
    calls: 0,
    async send() {
      this.calls += 1;
      return implementation();
    },
  };
}

function input(overrides: Record<string, any> = {}) {
  return {
    docType: "devis" as const,
    doc: { id: "d1", number: "D-2026-0001", amountCts: 12500, currency: "CHF" },
    emitter: { company: "Studio", email: "owner@studio.ch" },
    client: { name: "Client", email: "client@example.ch" },
    body: { subject: "Votre devis", message: "Bonjour" },
    idempotencyKey: "intent-send-document-0001",
    publicUrl: "https://app.example/public/token",
    publicAccess: { tokenHash: "a".repeat(64) },
    ...overrides,
  };
}

test("replaying the same email intent calls the provider exactly once", async () => {
  const { prisma, state } = makePrisma();
  const mailer = countingMailer(() => ({ id: "provider-1" }));
  const first = await sendDocumentEmail(prisma, "u1", mailer, input());
  const replay = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(first.sent, true);
  assert.equal(replay.sent, true);
  assert.equal(replay.replayed, true);
  assert.equal(mailer.calls, 1);
  assert.equal(state.emails.length, 1);
  assert.equal(state.accesses.length, 1);
  assert.equal(state.events.filter((event) => event.type === "SENT").length, 1);
});

test("reusing an idempotency key with another payload returns 409", async () => {
  const { prisma } = makePrisma();
  const mailer = countingMailer(() => ({ id: "provider-1" }));
  await sendDocumentEmail(prisma, "u1", mailer, input());
  await assert.rejects(
    () => sendDocumentEmail(prisma, "u1", mailer, input({ body: { subject: "Contenu différent", message: "Bonjour" } })),
    (error: any) => error instanceof SendDocumentError && error.statusCode === 409,
  );
  assert.equal(mailer.calls, 1);
});

test("an UNKNOWN provider outcome is not sent again on replay", async () => {
  const { prisma, state } = makePrisma();
  const mailer = countingMailer(() => { throw new MailerError("network outcome unknown", "unknown"); });
  const first = await sendDocumentEmail(prisma, "u1", mailer, input());
  const replay = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(first.record.status, "unknown");
  assert.equal(replay.record.status, "unknown");
  assert.equal(mailer.calls, 1);
  assert.equal(state.emails[0].attempts, 1);
});

// MAIL-04 : `error` est la phrase montrée à l'utilisateur, `errorDetail` la
// réponse brute du fournisseur. Un nouvel essai réussi efface les deux.
test("a failed send stores a stable sentence for the user and the raw provider answer apart", async () => {
  const { prisma, state } = makePrisma();
  const raw = 'Resend a répondu 403 : {"statusCode":403,"message":"The mail.example.ch domain is not verified."}';
  let attempt = 0;
  const mailer = countingMailer(() => {
    attempt += 1;
    if (attempt === 1) throw new MailerError(raw, "failed", "configuration");
    return { id: "provider-2" };
  });
  const failed = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(failed.sent, false);
  assert.equal(failed.record.status, "failed");
  assert.equal(failed.record.error, MAIL_FAILURE_MESSAGES.configuration);
  assert.equal(failed.record.errorDetail, raw);
  const event = state.events.find((item) => item.type === "FAILED");
  assert.deepEqual({ outcome: event.metadata.outcome, code: event.metadata.code }, { outcome: "failed", code: "configuration" });
  assert.doesNotMatch(JSON.stringify(event.metadata), /Resend|403|not verified/);

  const retried = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(retried.sent, true);
  assert.equal(retried.record.error, null);
  assert.equal(retried.record.errorDetail, null);
});

test("provider acceptance followed by event-log failure is repaired without a second send", async () => {
  const { prisma, state } = makePrisma({ failSentEventOnce: true });
  const mailer = countingMailer(() => ({ id: "provider-accepted" }));
  await assert.rejects(() => sendDocumentEmail(prisma, "u1", mailer, input()), /event journal unavailable/);
  const replay = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(replay.sent, true);
  assert.equal(replay.replayed, true);
  assert.equal(mailer.calls, 1);
  assert.equal(state.emails[0].status, "sent");
  assert.equal(state.events.filter((event) => event.type === "SENT").length, 1);
});

test("provider acceptance followed by status persistence failure stays SENDING and is never resent", async () => {
  const { prisma, state } = makePrisma({ failSentUpdateOnce: true });
  const mailer = countingMailer(() => ({ id: "provider-accepted" }));
  await assert.rejects(() => sendDocumentEmail(prisma, "u1", mailer, input()), /sent update unavailable/);
  const replay = await sendDocumentEmail(prisma, "u1", mailer, input());
  assert.equal(replay.sent, false);
  assert.equal(replay.replayed, true);
  assert.equal(mailer.calls, 1);
  assert.equal(state.emails[0].status, "sending");
});
