import assert from "node:assert/strict";
import test from "node:test";
import { generateDocumentPdf, buildPayload, PDF_CONTRACT_VERSION, resolveDocumentCurrency, serializeLines, serializePreviewLines } from "./pdfService.js";
import { serializeLine } from "../utils/serialization.js";

// Régression : l'aperçu PDF reçoit des lignes au format API (unités
// flottantes), les documents enregistrés sortent du format base (entiers).
// Le refactor domaine avait fait passer l'aperçu par le sérialiseur base →
// quantités NaN dans la preview de l'éditeur.

test("preview lines keep API-shaped quantities and prices, unit as label", () => {
  const lines = serializePreviewLines([
    { label: "Design", quantity: 1.5, unitPrice: 480.1, unit: "hour" },
    { label: "Dev", description: "Sprint", quantity: 6, unitPrice: 100 },
  ]);

  assert.deepEqual(lines, [
    { label: "Design", description: null, quantity: 1.5, unitPrice: 480.1, amount: 720.15, unit: "Heure" },
    { label: "Dev", description: "Sprint", quantity: 6, unitPrice: 100, amount: 600, unit: "Forfait" },
  ]);
});

// PDF-03 (audit de décembre 2026) : le PDF refaisait quantité × prix en
// nombres à virgule, arrondi « au pair ». 1,5 h à 33,35 donnait 50,02 sur la
// ligne et 50,03 au total. Le montant de ligne part du backend, en entiers.
test("every PDF line carries its amount, computed in integers with commercial rounding", () => {
  const preview = serializePreviewLines([
    { label: "Conseil", quantity: 1.5, unitPrice: 33.35, unit: "hour" },
    { label: "Demi-centime", quantity: 2.5, unitPrice: 0.01 },
    { label: "Remise", quantity: 1.5, unitPrice: -33.35 },
    { label: "Tiers", quantity: 0.333, unitPrice: 10.05 },
  ]);
  assert.deepEqual(preview.map((line) => line.amount), [50.03, 0.03, -50.03, 3.35]);

  const stored = serializeLines([
    { label: "Conseil", quantityMilli: 1500, unitPriceCts: 3335, unit: "hour" },
    { label: "Demi-centime", quantityMilli: 2500, unitPriceCts: 1 },
    { label: "Remise", quantityMilli: 1500, unitPriceCts: -3335 },
    { label: "Tiers", quantityMilli: 333, unitPriceCts: 1005 },
  ]);
  // Aperçu et PDF enregistré donnent le même montant, ligne par ligne.
  assert.deepEqual(stored.map((line) => line.amount), preview.map((line) => line.amount));
});

test("preview lines sanitize non-numeric values instead of producing NaN", () => {
  const lines = serializePreviewLines([
    { label: "X", quantity: undefined as any, unitPrice: "abc" as any },
  ]);

  assert.equal(lines[0].quantity, 0);
  assert.equal(lines[0].unitPrice, 0);
  assert.ok(!Number.isNaN(lines[0].quantity));
});

test("stored lines convert integer columns back to units", () => {
  const line = serializeLine({
    id: "l1",
    label: "Design",
    description: null,
    quantityMilli: 1500,
    unitPriceCts: 48010,
    vatRateCode: null,
    vatRatePpm: null,
  } as any);

  assert.equal(line.quantity, 1.5);
  assert.equal(line.unitPrice, 480.1);
  assert.ok(!("quantityMilli" in line));
});

test("preview and final share a versioned currency-aware PDF contract builder", () => {
  const payload = buildPayload({
    docType: "facture",
    currency: "CHF",
    theme: "default",
    document: { number: "F-2026-0042", amount: 100 },
    client: { name: "Client SA" },
    emitter: null,
    settings: {},
  });

  assert.equal(payload.contractVersion, PDF_CONTRACT_VERSION);
  assert.equal(payload.contractVersion, 2);
  assert.equal(payload.currency, "CHF");
  assert.equal((payload.document as any).number, "F-2026-0042");
});

// Régression : l'aperçu d'un brouillon sans devise retombait sur la devise du
// Country Pack (CH → CHF) au lieu de la devise des réglages — éditeur en EUR,
// preview en CHF. La chaîne de repli doit être document → réglages → pays.
test("document currency falls back to account settings before country pack", () => {
  // Brouillon non enregistré, compte suisse configuré en EUR : l'aperçu doit
  // montrer EUR, la devise que le document recevra à l'enregistrement.
  assert.equal(resolveDocumentCurrency(null, "EUR", "CHF"), "EUR");
  // La devise explicite du document gagne toujours sur les réglages.
  assert.equal(resolveDocumentCurrency("CHF", "EUR", "CHF"), "CHF");
  // Sans réglage de devise, la devise du Country Pack reste le dernier repli.
  assert.equal(resolveDocumentCurrency(null, null, "CHF"), "CHF");
  assert.equal(resolveDocumentCurrency(undefined, "  eur ", "CHF"), "EUR");
  // Un réglage invalide ne doit pas produire une devise hors contrat.
  assert.equal(resolveDocumentCurrency(null, "BTC", "CHF"), "CHF");
});

test("the PDF payload carries country labels and the emitter's VAT mention", () => {
  const swissFranchise = buildPayload({
    docType: "facture",
    currency: "CHF",
    theme: "default",
    document: { number: "F-2026-0042", amount: 100 },
    client: { name: "Client SAS", country: "France", siret: "90123456700019" },
    emitter: { countryCode: "CH", siret: "CHE-123.456.789" } as any,
    settings: { vatMention: "TVA non applicable, art. 293 B du CGI" },
    vat: { regime: "FRANCHISE", exempt: true, mention: "TVA non applicable — prestataire non assujetti (art. 10 LTVA).", totals: { net: 100, vat: 0, total: 100, byRate: [] } },
  });
  assert.equal((swissFranchise.emitter as any).idLabel, "N° IDE");
  assert.equal(swissFranchise.client.idLabel, "N° SIRET");
  assert.equal(swissFranchise.settings.vatMention, "TVA non applicable — prestataire non assujetti (art. 10 LTVA).");

  const swissVat = buildPayload({
    docType: "facture",
    currency: "CHF",
    theme: "default",
    document: { number: "F-2026-0043", amount: 108.1 },
    client: { name: "Client SA", country: "CH" },
    emitter: { countryCode: "CH" } as any,
    settings: { vatMention: "TVA non applicable, art. 293 B du CGI" },
    vat: { regime: "ASSUJETTI", exempt: false, mention: null, totals: { net: 100, vat: 8.1, total: 108.1, byRate: [{ label: "TVA 8,1 %", base: 100, amount: 8.1 }] } },
  });
  assert.equal(swissVat.settings.vatMention, null);
  assert.equal(swissVat.client.idLabel, "N° IDE");
});


test("PDF-04 the payment labels come from the emitter's country pack, the typed legal mention is printed", () => {
  const base = {
    docType: "facture" as const,
    currency: "CHF" as const,
    theme: "default",
    client: { name: "Client SA", country: "CH" },
    vat: { regime: "FRANCHISE", exempt: true, mention: "TVA non applicable — prestataire non assujetti (art. 10 LTVA).", totals: { net: 100, vat: 0, total: 100, byRate: [] } },
    mentions: { terms: "Conditions du compte", mediator: null },
  };
  // Compte suisse : aucun escompte ; l'ancien défaut « art. 293 B du CGI »
  // enregistré sur le document ne s'imprime pas, ce que l'utilisateur a écrit si.
  const swiss = buildPayload({
    ...base,
    document: { number: "F-2026-0042", amount: 100, legal: "TVA non applicable, art. 293 B du CGI.\nPrestation réalisée à Lausanne." },
    emitter: { countryCode: "CH" } as any,
    settings: {},
  });
  assert.deepEqual(swiss.settings.paymentLabels, { delay: "Délai de paiement", earlyPayment: null });
  assert.equal(swiss.mentions.legal, "Prestation réalisée à Lausanne.");
  assert.equal((swiss.mentions as any).terms, "Conditions du compte");

  // Compte français : l'escompte reste, c'est une mention que la loi y exige.
  const french = buildPayload({
    ...base,
    currency: "EUR",
    document: { number: "F-2026-0043", amount: 100, legal: "TVA non applicable, art. 293 B du CGI." },
    emitter: { countryCode: "FR" } as any,
    settings: {},
    vat: { regime: "FRANCHISE", exempt: true, mention: "TVA non applicable, art. 293 B du CGI.", totals: { net: 100, vat: 0, total: 100, byRate: [] } },
  });
  assert.deepEqual(french.settings.paymentLabels, {
    delay: "Délai de paiement",
    earlyPayment: { label: "Escompte", text: "Pas d’escompte en cas de paiement anticipé" },
  });
  assert.equal(french.mentions.legal, null);

  // La mention TVA déjà imprimée sous les totaux n'est pas répétée en bas de
  // page ; le motif d'un avoir, lui, s'imprime.
  const credit = buildPayload({
    ...base,
    document: { number: "A-2026-0001", amount: -100, legal: "tva non applicable - prestataire non assujetti (art. 10 LTVA)\nMotif de l'avoir : erreur de prix" },
    emitter: { countryCode: "CH" } as any,
    settings: { vatMention: "TVA non applicable - prestataire non assujetti (art. 10 LTVA)." },
    mentions: null,
  });
  assert.equal(credit.mentions.legal, "Motif de l'avoir : erreur de prix");
});

test("issuance renders only its frozen source and never transmits account secrets", async (t) => {
  let payload: any;
  t.mock.method(globalThis, "fetch", async (_url: unknown, options: any) => {
    payload = JSON.parse(options.body);
    return new Response("%PDF-frozen", { status: 200 });
  });
  const prisma = new Proxy({}, { get() { throw new Error("Issuance renderer must not reread live data"); } });
  const result = await generateDocumentPdf(prisma as any, {
    userId: "user", docType: "facture", docId: "invoice",
    issuanceSource: {
      user: { name: "Frozen emitter", company: "Frozen company", countryCode: "CH", defaultCurrency: "CHF", vatRegime: "FRANCHISE", passwordHash: "must-not-leave-backend" },
      settings: {},
      facture: { id: "invoice", number: "A-1", kind: "CREDIT_NOTE", amountCts: -500, currency: "CHF",
        client: { name: "Frozen client" }, lines: [{ label: "Frozen line", quantityMilli: 1000, unitPriceCts: -500, vatRatePpm: 0 }] },
    },
  });
  assert.equal(result.buffer.toString(), "%PDF-frozen");
  assert.equal(payload.document.amount, -5);
  assert.equal(payload.client.name, "Frozen client");
  assert.equal(payload.emitter.company, "Frozen company");
  assert.ok(!JSON.stringify(payload).includes("must-not-leave-backend"));
  assert.ok(!("passwordHash" in payload.emitter));
});
