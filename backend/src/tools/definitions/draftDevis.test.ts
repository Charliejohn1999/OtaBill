import assert from "node:assert/strict";
import test from "node:test";
import { detectSingleServiceQuote, findJsonObject, normalizeAiBrief } from "./draftDevis.js";

const defaults = {
  paymentTerms: "Acompte 30%, solde a livraison.",
  legalMentions: "TVA non applicable test.",
};

function line(overrides: Record<string, unknown> = {}) {
  return {
    label: "Site vitrine",
    description: "Creation d'un site vitrine responsive.",
    quantity: 1,
    unitPrice: 1200,
    priceSource: "estimated",
    ...overrides,
  };
}

function rawBrief(overrides: Record<string, unknown> = {}) {
  return {
    intent: "draft_devis",
    client: { name: "Mireille Grodo", email: "mireille@example.com", phone: "0600000000", city: "Lyon" },
    quote: {
      title: "Site vitrine",
      summary: "Creation d'un site vitrine responsive.",
      lines: [line()],
      paymentTerms: "Paiement a reception.",
      legalMentions: "TVA non applicable.",
    },
    warnings: ["Verifier le brief."],
    ...overrides,
  };
}

function assertSingleServiceQuote(prompt: string, label: string, price: number, clientName = "") {
  const draft = detectSingleServiceQuote(prompt, defaults);

  assert.ok(draft);
  assert.equal(draft.client.name, clientName);
  assert.equal(draft.quote.lines.length, 1);
  assert.equal(draft.quote.lines[0].label, label);
  assert.equal(draft.quote.lines[0].quantity, 1);
  assert.equal(draft.quote.lines[0].unitPrice, price);
  assert.equal(draft.quote.lines[0].priceSource, "explicit");
  assert.equal(draft.quote.total, price);
}

test("removes detectedBudget when the model returns 0", () => {
  const normalized = normalizeAiBrief(rawBrief({ detectedBudget: 0 }), "Site vitrine", defaults);

  assert.equal(Object.hasOwn(normalized, "detectedBudget"), false);
});

test("removes detectedBudget when the model returns null", () => {
  const normalized = normalizeAiBrief(rawBrief({ detectedBudget: null }), "Site vitrine", defaults);

  assert.equal(Object.hasOwn(normalized, "detectedBudget"), false);
});

test("fills missing quote summary", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, summary: null } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.summary, "Brouillon de devis généré à partir du brief utilisateur.");
});

test("fills missing quote title", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, title: "" } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.title, "Brouillon de devis");
});

test("fills missing payment terms from user defaults", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, paymentTerms: null } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.paymentTerms, defaults.paymentTerms);
});

test("fills missing legal mentions from user defaults", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, legalMentions: null } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.legalMentions, defaults.legalMentions);
});

test("normalizes missing warnings to an empty array", () => {
  const normalized = normalizeAiBrief(rawBrief({ warnings: null }), "Site vitrine", defaults);

  assert.deepEqual(normalized.warnings.filter((warning) => warning === "Verifier le brief."), []);
});

test("normalizes null priceSource to estimated", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: [line({ priceSource: null })] } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.lines[0].priceSource, "estimated");
});

test("normalizes absent priceSource to estimated", () => {
  const rawLine: Record<string, unknown> = line();
  delete rawLine.priceSource;
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: [rawLine] } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.lines[0].priceSource, "estimated");
});

test("converts numeric string unitPrice", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: [line({ unitPrice: "1490,50" })] } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.lines[0].unitPrice, 1490.5);
});

test("normalizes null unitPrice to zero with a warning", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: [line({ unitPrice: null })] } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.lines[0].unitPrice, 0);
  assert.ok(normalized.warnings.some((warning) => warning.includes("Prix manquant ou invalide")));
});

test("normalizes null quantity to one", () => {
  const normalized = normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: [line({ quantity: null })] } }), "Site vitrine", defaults);

  assert.equal(normalized.quote.lines[0].quantity, 1);
});

test("normalizes absent client without blocking generation", () => {
  const normalized = normalizeAiBrief(rawBrief({ client: undefined }), "Site vitrine", defaults);

  assert.deepEqual(normalized.client, { name: "", email: "", phone: "", city: "" });
});

test("keeps empty client.name without blocking generation", () => {
  const normalized = normalizeAiBrief(rawBrief({ client: { name: "" } }), "Site vitrine", defaults);

  assert.equal(normalized.client.name, "");
});

test("applies explicit prices from the user prompt", () => {
  const normalized = normalizeAiBrief(
    rawBrief({
      quote: {
        ...rawBrief().quote,
        lines: [
          line({ label: "SEO", unitPrice: 0 }),
          line({ label: "Formulaire de contact", unitPrice: 0 }),
          line({ label: "Maintenance", unitPrice: 0 }),
          line({ label: "Formation", unitPrice: 0 }),
        ],
      },
    }),
    "SEO à 500 €. Formulaire de contact à 300 €. Maintenance à 80 €/mois. Formation 250 €.",
    defaults,
  );

  assert.deepEqual(
    normalized.quote.lines.map((item) => [item.label, item.unitPrice, item.priceSource]),
    [
      ["SEO", 500, "explicit"],
      ["Formulaire de contact", 300, "explicit"],
      ["Maintenance", 80, "explicit"],
      ["Formation", 250, "explicit"],
    ],
  );
});

test("detects a single SEO service quote at exactly 900 euros", () => {
  assertSingleServiceQuote("SEO à 900 €", "SEO", 900);
});

test("detects a single formation service quote at exactly 300 euros", () => {
  assertSingleServiceQuote("Formation à 300 €", "Formation", 300);
});

test("detects a single monthly maintenance service quote at exactly 80 euros", () => {
  assertSingleServiceQuote("Maintenance à 80 €/mois", "Maintenance mensuelle", 80);
});

test("detects a single audit service quote at exactly 1200 euros", () => {
  assertSingleServiceQuote("Audit à 1200 €", "Audit", 1200);
});

test("detects a single SEO service quote with client without doubling the total", () => {
  assertSingleServiceQuote(
    "créer moi un devis pour du seo à 900 euros pour le client CPTS Montreuil",
    "SEO",
    900,
    "CPTS Montreuil",
  );
});

test("uses global budget detected from the user prompt before the model value", () => {
  const normalized = normalizeAiBrief(rawBrief({ detectedBudget: 1000 }), "Budget global environ 3500 €.", defaults);

  assert.equal(normalized.detectedBudget, 3500);
});

test("omits detectedBudget when the user prompt has no budget", () => {
  const normalized = normalizeAiBrief(rawBrief(), "Site vitrine sans budget precise.", defaults);

  assert.equal(Object.hasOwn(normalized, "detectedBudget"), false);
});

test("rejects a response without lines", () => {
  assert.throws(
    () => normalizeAiBrief(rawBrief({ quote: { ...rawBrief().quote, lines: undefined } }), "Site vitrine", defaults),
    /Impossible de générer des lignes de devis/,
  );
});

test("rejects totally invalid JSON extraction", () => {
  assert.throws(() => findJsonObject("Hermes a repondu sans JSON exploitable."), /Aucun objet JSON/);
});
