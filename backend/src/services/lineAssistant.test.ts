import assert from "node:assert/strict";
import test from "node:test";
import { detectLinePrice, findJsonObject, normalizeLineAssistantResponse } from "./lineAssistant.js";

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

  assert.equal(Object.hasOwn(result, "detectedPrice"), false);
});

test("uses the user prompt price before the model price", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "Implémentation CRM",
      description: "Configuration du CRM et accompagnement utilisateur.",
      detectedPrice: 900,
    },
    "CRM avec migration des données et formation 1200€",
  );

  assert.equal(result.detectedPrice, 1200);
});

test("normalizes a simple generated line", () => {
  const result = normalizeLineAssistantResponse(
    {
      title: "Refonte WordPress responsive",
      description: "Refonte du site WordPress avec optimisation mobile et amélioration de l'expérience utilisateur.",
    },
    "Refonte d'un site WordPress avec optimisation mobile.",
  );

  assert.equal(result.title, "Refonte WordPress responsive");
  assert.match(result.description, /optimisation mobile/i);
});

test("extracts JSON from a partial text response", () => {
  const result = findJsonObject('Voici la proposition : {"title":"Audit SEO","description":"Audit technique et recommandations.","detectedPrice":1200}');

  assert.deepEqual(result, {
    title: "Audit SEO",
    description: "Audit technique et recommandations.",
    detectedPrice: 1200,
  });
});
