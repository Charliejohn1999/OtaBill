import assert from "node:assert/strict";
import test from "node:test";
import { validatedDraftResult } from "./ai.js";

test("historical AI drafts gain their legacy EUR currency only when their full output is valid", () => {
  const result = validatedDraftResult({
    intent: "draft_devis",
    quote: {
      title: "Audit", summary: "Audit", total: 900,
      lines: [{ label: "Audit", description: "", quantity: 1, unitPrice: 900, priceSource: "explicit" }],
      paymentTerms: "", legalMentions: "",
    },
    warnings: [],
  });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.currency, "EUR");
});

test("malformed or action-bearing stored AI output is not exposed as a usable draft", () => {
  const malformed = validatedDraftResult({ action: "send", quote: { lines: [] } });
  assert.equal(malformed.success, false);
});
