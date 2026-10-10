import assert from "node:assert/strict";
import test from "node:test";
import { invoiceBalance } from "./invoiceBalance.js";

test("issued credits reduce the receivable while drafts do not", () => {
  const balance = invoiceBalance({ amountCts: 10000, status: "SENT", avoirs: [
    { amountCts: -2500, issuedAt: new Date() }, { amountCts: -1000, issuedAt: null },
  ] });
  assert.equal(balance.outstandingCts, 7500);
  assert.equal(balance.creditedCts, 2500);
});

test("credits after payment do not rewrite the recorded cash receipt", () => {
  const balance = invoiceBalance({ amountCts: 10000, status: "CANCELLED", paidAmountCts: 7500,
    avoirs: [{ amountCts: -10000, issuedAt: new Date() }] });
  assert.equal(balance.receivedCts, 7500);
  assert.equal(balance.outstandingCts, 0);
});
