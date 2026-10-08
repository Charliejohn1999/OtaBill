import assert from "node:assert/strict";
import test from "node:test";
import { daysLate, expiringQuotes, invoiceDisplayStatusWhere, overdueInvoiceWhere, quoteExpiry, startOfUtcDay } from "./followUp.js";

const now = new Date("2026-10-08T15:30:00.000Z");
const quote = (validityMode: string, issueDate: string | null, validityDate: string | null = null) => ({
  issueDate: issueDate ? new Date(issueDate) : null,
  createdAt: new Date("2026-01-01T09:00:00.000Z"),
  validityMode,
  validityDate: validityDate ? new Date(validityDate) : null,
});

test("an invoice is late from the day after its due date", () => {
  const where = overdueInvoiceWhere(now) as { OR: Array<{ dueDate?: { lt: Date } }> };
  assert.deepEqual(where.OR[1].dueDate?.lt, startOfUtcDay(now));
  assert.equal(daysLate(new Date("2026-10-05T00:00:00.000Z"), now), 3);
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

test("quote expiry matches the editor and the PDF", () => {
  assert.deepEqual(quoteExpiry(quote("ONE_WEEK", "2026-10-01T00:00:00.000Z")), new Date("2026-10-08T00:00:00.000Z"));
  assert.deepEqual(quoteExpiry(quote("ONE_MONTH", "2026-01-31T00:00:00.000Z")), new Date("2026-02-28T00:00:00.000Z"));
  assert.deepEqual(quoteExpiry(quote("CUSTOM", "2026-10-01T00:00:00.000Z", "2026-12-24T00:00:00.000Z")), new Date("2026-12-24T00:00:00.000Z"));
  assert.equal(quoteExpiry(quote("RECEPTION", "2026-10-01T00:00:00.000Z")), null);
  // Anciennes lignes sans date métier : repli sur la date de création.
  assert.deepEqual(quoteExpiry(quote("ONE_WEEK", null)), new Date("2026-01-08T00:00:00.000Z"));
});

test("expiring quotes are those due within a week or already expired, most urgent first", () => {
  const rows = [
    { id: "far", ...quote("ONE_MONTH", "2026-10-01T00:00:00.000Z") },
    { id: "soon", ...quote("ONE_WEEK", "2026-10-03T00:00:00.000Z") },
    { id: "expired", ...quote("ONE_WEEK", "2026-09-20T00:00:00.000Z") },
    { id: "reception", ...quote("RECEPTION", "2026-10-01T00:00:00.000Z") },
  ];
  const result = expiringQuotes(rows, now);
  assert.deepEqual(result.map((row) => [row.id, row.daysLeft]), [["expired", -11], ["soon", 2]]);
});
