import assert from "node:assert/strict";
import test from "node:test";
import { IssueValidationError, issueDatesFor } from "./issuance.js";

// Audit de décembre 2026, MET-02 : la facture porte la date du jour où elle
// est émise, et son échéance part de ce jour.
const ISSUED_AT = new Date("2026-12-15T09:30:00.000Z");

test("an old draft issued today is dated today and its delay starts today", () => {
  const draft = { kind: "INVOICE", dueMode: "NET_30", dueDays: 30, dueDate: new Date("2026-12-25T10:00:00.000Z"), due: null };
  const dates = issueDatesFor(draft, ISSUED_AT);
  assert.equal(dates.date, "15 déc. 2026");
  assert.deepEqual(dates.issueDate, ISSUED_AT);
  // 15 décembre + 30 jours, fin de journée suisse.
  assert.deepEqual(dates.dueDate, new Date("2027-01-14T22:59:59.999Z"));
  assert.equal(dates.dueDays, 30);
});

test("« à réception » is due on the issue day and keeps its label", () => {
  const dates = issueDatesFor({ kind: "INVOICE", dueMode: "RECEPTION", dueDate: null, due: "À réception" }, ISSUED_AT);
  assert.deepEqual(dates.dueDate, new Date("2026-12-15T22:59:59.999Z"));
  assert.equal(dates.due, "À réception");
});

test("an invoice without any due information gets the default term at issuance", () => {
  const dates = issueDatesFor({ kind: "INVOICE", dueMode: null, dueDate: null, due: null }, ISSUED_AT);
  assert.equal(dates.dueMode, "RECEPTION");
  assert.deepEqual(dates.dueDate, new Date("2026-12-15T22:59:59.999Z"));
});

test("a custom due date before the issue day blocks the issuance", () => {
  const past = { kind: "INVOICE", dueMode: "CUSTOM", dueDate: new Date("2026-12-10T22:59:59.999Z"), due: null };
  assert.throws(() => issueDatesFor(past, ISSUED_AT), (error: unknown) => {
    assert.ok(error instanceof IssueValidationError);
    assert.match(error.message, /10\.12\.2026.*15\.12\.2026/);
    return true;
  });
  assert.throws(() => issueDatesFor({ kind: "INVOICE", dueMode: "CUSTOM", dueDate: null }, ISSUED_AT), IssueValidationError);
  // Le jour même et plus tard : accepté, à la fin du jour choisi.
  const sameDay = issueDatesFor({ kind: "INVOICE", dueMode: "CUSTOM", dueDate: new Date("2026-12-15T00:00:00.000Z") }, ISSUED_AT);
  assert.deepEqual(sameDay.dueDate, new Date("2026-12-15T22:59:59.999Z"));
});

test("legacy free-text terms and credit notes keep their due fields", () => {
  const legacy = issueDatesFor({ kind: "INVOICE", dueMode: null, dueDate: null, due: "45 jours fin de mois" }, ISSUED_AT);
  assert.equal(legacy.due, "45 jours fin de mois");
  assert.equal(legacy.dueDate, null);
  const credit = issueDatesFor({ kind: "CREDIT_NOTE", dueMode: null, dueDate: null, due: null }, ISSUED_AT);
  assert.equal(credit.date, "15 déc. 2026");
  assert.equal(credit.dueDate, null);
  assert.equal(credit.dueMode, null);
});

test("the issue day is the Swiss day, not the UTC day", () => {
  const dates = issueDatesFor({ kind: "INVOICE", dueMode: "NET_15" }, new Date("2026-12-31T23:30:00.000Z"));
  assert.equal(dates.date, "01 jan. 2027");
  assert.deepEqual(dates.dueDate, new Date("2027-01-16T22:59:59.999Z"));
});
