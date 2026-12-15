import assert from "node:assert/strict";
import test from "node:test";
import { quoteDeleteRefusal, quoteEditRefusal } from "./quoteLifecycle.js";

test("only a draft quote can be edited", () => {
  assert.equal(quoteEditRefusal({ status: "DRAFT" }), null);
  assert.equal(quoteEditRefusal({ status: "SENT" })?.code, "QUOTE_SENT_LOCKED");
  for (const status of ["ACCEPTED", "REFUSED", "CANCELLED"]) {
    assert.equal(quoteEditRefusal({ status })?.code, "QUOTE_FINAL");
  }
  // Une preuve d'acceptation fige le devis quel que soit son statut.
  assert.equal(quoteEditRefusal({ status: "DRAFT", acceptance: { devisId: "d1" } })?.code, "QUOTE_FINAL");
});

test("a sent or accepted quote cannot be deleted", () => {
  for (const status of ["DRAFT", "REFUSED", "CANCELLED"]) assert.equal(quoteDeleteRefusal({ status }), null);
  assert.equal(quoteDeleteRefusal({ status: "SENT" })?.code, "QUOTE_SENT_LOCKED");
  assert.equal(quoteDeleteRefusal({ status: "ACCEPTED" })?.code, "QUOTE_ACCEPTED");
  assert.equal(quoteDeleteRefusal({ status: "SENT", acceptance: { devisId: "d1" } })?.code, "QUOTE_ACCEPTED");
});
