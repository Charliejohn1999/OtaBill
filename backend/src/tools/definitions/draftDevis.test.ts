import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeBriefForValidation } from "./draftDevis.js";

function baseBrief(detectedBudget?: unknown) {
  const draft: Record<string, unknown> = {
    intent: "draft_devis",
    client: { name: "Mireille Grodo" },
    quote: {
      title: "Site vitrine",
      summary: "Creation d'un site vitrine responsive.",
      lines: [
        {
          label: "Site vitrine",
          description: "Creation du site",
          quantity: 1,
          unitPrice: 1200,
          priceSource: "estimated",
        },
      ],
      paymentTerms: "Paiement a reception.",
      legalMentions: "TVA non applicable.",
    },
    warnings: [],
  };

  if (arguments.length > 0) draft.detectedBudget = detectedBudget;
  return draft;
}

test("omits detectedBudget when the prompt has no budget", () => {
  const sanitized = sanitizeBriefForValidation(baseBrief()) as Record<string, unknown>;

  assert.equal(Object.hasOwn(sanitized, "detectedBudget"), false);
});

test("keeps a positive detectedBudget from a 3500 euro prompt", () => {
  const sanitized = sanitizeBriefForValidation(baseBrief(3500)) as Record<string, unknown>;

  assert.equal(sanitized.detectedBudget, 3500);
});

test("removes detectedBudget when the model returns 0 euro", () => {
  const sanitized = sanitizeBriefForValidation(baseBrief(0)) as Record<string, unknown>;

  assert.equal(Object.hasOwn(sanitized, "detectedBudget"), false);
});

test("removes invalid detectedBudget values", () => {
  for (const invalidBudget of [null, Number.NaN, -500, "budget inconnu"]) {
    const sanitized = sanitizeBriefForValidation(baseBrief(invalidBudget)) as Record<string, unknown>;

    assert.equal(Object.hasOwn(sanitized, "detectedBudget"), false);
  }
});
