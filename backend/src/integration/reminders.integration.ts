import { MailerError } from "../services/mailer.js";
import { recordFullPayment } from "../domain/payments.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { executeReminder, reconcileDeliveredReminders } from "../domain/reminders.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);

test("concurrent reminder recovery after payment commits one event and never resends", { skip: !enabled }, async t => {
  const db = new PrismaClient();
  t.after(async () => db.$disconnect());
  const user = await db.user.create({ data: {
    email: `reminder-${randomUUID()}@example.test`, remindersEnabled: true, passwordHash: "unused", name: "Test", initials: "TE",
  } });
  t.after(async () => deleteIntegrationTenants(db, [user.id]));
  const client = await db.client.create({ data: { userId: user.id, name: "Test", email: "test@example.test" } });
  const draft = await db.facture.create({ data: {
    userId: user.id, clientId: client.id, number: "F-TEST", amountCts: 12000, status: "DRAFT",
  } });
  const facture = await db.facture.update({
    where: { id: draft.id }, include: { client: true },
    data: { status: "SENT", issuedAt: new Date(), dueDate: new Date(Date.now() - 7 * 86400000) },
  });
  const params = { user, facture, stage: 2, tone: "NEUTRAL" as const, daysOverdue: 7, now: new Date() };
  let calls = 0;
  const mailer = { async send() { calls++; return { id: randomUUID() }; } };
  const rejected = { async send() { throw new MailerError("rejected"); } };
  assert.equal((await executeReminder(db, rejected, params)).status, "failed");
  const interrupted = db.$extends({ query: { documentEvent: {
    async createMany() { throw new Error("simulated event write failure"); },
  } } });
  await assert.rejects(executeReminder(interrupted, mailer, params), /simulated event write failure/);
  const where = { factureId: facture.id };
  assert.equal((await db.reminder.findFirstOrThrow({ where })).status, "pending");
  await recordFullPayment(db, { userId: user.id, factureId: facture.id, idempotencyKey: randomUUID(), paidAt: new Date(), paymentMethod: "Virement" });
  const tomorrow = new Date(Date.now() + 86400000);
  await Promise.all([reconcileDeliveredReminders(db, tomorrow, user.id), reconcileDeliveredReminders(db, tomorrow, user.id)]);
  assert.equal(calls, 1);
  const emails = await db.emailMessage.findMany({ where });
  assert.equal(emails.length, 2);
  assert.notEqual(emails[0].publicAccessId, emails[1].publicAccessId);
  assert.equal((await db.reminder.findFirstOrThrow({ where })).status, "sent");
  assert.equal(await db.documentEvent.count({ where: { ...where, type: "REMINDER_SENT" } }), 1);
});
