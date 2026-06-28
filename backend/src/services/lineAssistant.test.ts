import assert from "node:assert/strict";
import test from "node:test";
import { detectExplicitLineItems, detectLinePrice, findJsonObject, getClarificationQuestion, normalizeLineAssistantResponse } from "./lineAssistant.js";

test("detects a price written with euros", () => {
  assert.equal(detectLinePrice("CRM avec migration des données et formation 1200€"), 1200);
  assert.equal(detectLinePrice("SEO local pour une pharmacie à 850 euros"), 850);
});

test("omits detectedPrice when no price is present", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "SEO local pour pharmacie",
      description: "Optimisation de la visibilité locale et des pages clés.",
    },
    "SEO local pour une pharmacie",
  );

  assert.equal(result.status, "ready");
  assert.equal(Object.hasOwn(result.lines[0], "detectedPrice"), false);
});

test("uses the user prompt price before the model price", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "Implémentation CRM",
      description: "Configuration du CRM et accompagnement utilisateur.",
      detectedPrice: 900,
    },
    "Implémentation CRM 1200€",
  );

  assert.equal(result.status, "ready");
  assert.equal(result.lines[0].detectedPrice, 1200);
});

test("normalizes a simple generated line", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "Refonte WordPress responsive",
      description: "Refonte du site WordPress avec optimisation mobile et amélioration de l'expérience utilisateur.",
    },
    "Refonte d'un site WordPress avec optimisation mobile.",
  );

  assert.equal(result.status, "ready");
  assert.equal(result.lines.length, 1);
  assert.equal(result.lines[0].title, "Refonte WordPress responsive");
  assert.match(result.lines[0].description, /optimisation mobile/i);
});

test("detects multiple explicit line items", () => {
  const items = detectExplicitLineItems("CRM 1200€\nSEO 900€\nSite vitrine 3500€");

  assert.deepEqual(items, [
    { title: "CRM", detectedPrice: 1200 },
    { title: "SEO", detectedPrice: 900 },
    { title: "Site vitrine", detectedPrice: 3500 },
  ]);
});

test("normalizes multiple generated lines", () => {
  const result = normalizeLineAssistantResponse(
    {
      status: "ready",
      lines: [
        { title: "CRM", description: "Configuration du CRM." },
        { title: "SEO", description: "Optimisation SEO." },
        { title: "Site vitrine", description: "Création du site vitrine." },
      ],
    },
    "CRM 1200€\nSEO 900€\nSite vitrine 3500€",
  );

  assert.equal(result.status, "ready");
  assert.equal(result.lines.length, 3);
  assert.deepEqual(result.lines.map((line) => [line.title, line.detectedPrice]), [
    ["CRM", 1200],
    ["SEO", 900],
    ["Site vitrine", 3500],
  ]);
});

test("uses explicit prompt prices even when the model price is wrong", () => {
  const result = normalizeLineAssistantResponse(
    {
      status: "ready",
      lines: [
        { title: "CRM", description: "Configuration du CRM.", detectedPrice: 1 },
        { title: "SEO", description: "Optimisation SEO.", detectedPrice: 2 },
      ],
    },
    "CRM 1200€\nSEO 900€",
  );

  assert.equal(result.status, "ready");
  assert.deepEqual(result.lines.map((line) => line.detectedPrice), [1200, 900]);
});

test("falls back to multiple lines when the model returns a single line for explicit items", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "Prestations web",
      description: "Ensemble de prestations web.",
    },
    "CRM 1200€\nSEO 900€\nSite vitrine 3500€",
  );

  assert.equal(result.status, "ready");
  assert.equal(result.lines.length, 3);
  assert.deepEqual(result.lines.map((line) => line.detectedPrice), [1200, 900, 3500]);
});

test("does not ask clarification when multiple explicit priced services are present", () => {
  const result = normalizeLineAssistantResponse(
    { status: "clarification", question: "Une seule ligne ou plusieurs ?" },
    "CRM 1200€\nSEO 900€",
  );

  assert.equal(result.status, "ready");
  assert.equal(result.lines.length, 2);
});

test("returns a clarification for ambiguous bundled work", () => {
  const question = getClarificationQuestion("CRM avec migration des données et formation utilisateur");

  assert.match(question || "", /plusieurs lignes distinctes/);

  const result = normalizeLineAssistantResponse(
    { status: "ready", lines: [{ title: "CRM complet", description: "Prestation complète." }] },
    "CRM avec migration des données et formation utilisateur",
  );

  assert.equal(result.status, "clarification");
  assert.match(result.question, /Que souhaitez-vous/);
});

test("extracts JSON from a partial text response", () => {
  const result = findJsonObject('Voici la proposition : {"title":"Audit SEO","description":"Audit technique et recommandations.","detectedPrice":1200}');

  assert.deepEqual(result, {
    title: "Audit SEO",
    description: "Audit technique et recommandations.",
    detectedPrice: 1200,
  });
});
