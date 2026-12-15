import assert from "node:assert/strict";
import test from "node:test";
import { daysLate, expiringQuotes, invoiceDisplayStatusWhere, overdueInvoiceWhere, quoteExpiry, startOfToday } from "./followUp.js";

const now = new Date("2026-10-08T15:30:00.000Z");
const quote = (validityMode: string, issueDate: string | null, validityDate: string | null = null) => ({
  issueDate: issueDate ? new Date(issueDate) : null,
  createdAt: new Date("2026-01-01T09:00:00.000Z"),
  validityMode,
  validityDate: validityDate ? new Date(validityDate) : null,
});

test("an invoice is late from the day after its due date, in Swiss days", () => {
  const where = overdueInvoiceWhere(now) as { OR: Array<{ dueDate?: { lt: Date } }> };
  // 8 octobre 15 h 30 UTC : aujourd'hui commence le 7 à 22 h UTC (heure d'été).
  assert.deepEqual(startOfToday(now), new Date("2026-10-07T22:00:00.000Z"));
  assert.deepEqual(where.OR[1].dueDate?.lt, startOfToday(now));
  assert.equal(daysLate(new Date("2026-10-05T21:59:59.999Z"), now), 3);
  assert.equal(daysLate(new Date("2026-10-05T00:00:00.000Z"), now), 3);
  // Échéance aujourd'hui (fin de journée suisse) : pas encore en retard.
  assert.equal(daysLate(new Date("2026-10-08T21:59:59.999Z"), now), 0);
  assert.equal(daysLate(new Date("2026-10-08T00:00:00.000Z"), now), 0);
  assert.equal(daysLate(null, now), 0);
});

test("list filters follow the displayed status: late beats issued or sent", () => {
  assert.ok(invoiceDisplayStatusWhere("OVERDUE", now));
  const sent = invoiceDisplayStatusWhere("SENT", now) as { status: string; OR: unknown[] };
  assert.equal(sent.status, "SENT");
  assert.equal(sent.OR.length, 3);
  assert.equal(invoiceDisplayStatusWhere("PAID", now), null);
});

test("quote expiry is the end of the last valid day, the same as the public page and the PDF", () => {
  assert.deepEqual(quoteExpiry(quote("ONE_WEEK", "2026-10-01T00:00:00.000Z")), new Date("2026-10-08T21:59:59.999Z"));
  assert.deepEqual(quoteExpiry(quote("ONE_MONTH", "2026-01-31T00:00:00.000Z")), new Date("2026-02-28T22:59:59.999Z"));
  assert.deepEqual(quoteExpiry(quote("CUSTOM", "2026-10-01T00:00:00.000Z", "2026-12-24T00:00:00.000Z")), new Date("2026-12-24T22:59:59.999Z"));
  // « À réception » expire aussi : le lendemain de la date du devis.
  assert.deepEqual(quoteExpiry(quote("RECEPTION", "2026-10-01T00:00:00.000Z")), new Date("2026-10-02T21:59:59.999Z"));
  // Anciennes lignes sans date métier : repli sur la date de création.
  assert.deepEqual(quoteExpiry(quote("ONE_WEEK", null)), new Date("2026-01-08T22:59:59.999Z"));
});

test("expiring quotes are those due within a week or already expired, most urgent first", () => {
  const rows = [
    { id: "far", ...quote("ONE_MONTH", "2026-10-01T00:00:00.000Z") },
    { id: "soon", ...quote("ONE_WEEK", "2026-10-03T00:00:00.000Z") },
    { id: "expired", ...quote("ONE_WEEK", "2026-09-20T00:00:00.000Z") },
    { id: "reception", ...quote("RECEPTION", "2026-10-01T00:00:00.000Z") },
  ];
  const result = expiringQuotes(rows, now);
  assert.deepEqual(result.map((row) => [row.id, row.daysLeft]), [["expired", -11], ["reception", -6], ["soon", 2]]);
});
