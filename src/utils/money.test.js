import { describe, expect, it } from "vitest";
import { documentNumber, money } from "./index";

// Le séparateur de milliers fr-FR dépend de la version ICU (espace fine
// insécable ou insécable) : on compare au même formateur que le helper.
const fr = (n) => n.toLocaleString("fr-FR");

// Régression : l'UI affichait « € » en dur quelle que soit la devise du
// document — un devis CHF apparaissait en euros dans l'éditeur alors que la
// preview PDF affichait correctement CHF.
describe("money", () => {
  it("affiche la devise du document", () => {
    expect(money(1250, "CHF")).toBe(`${fr(1250)} CHF`);
    expect(money(1250, "EUR")).toBe(`${fr(1250)} €`);
    expect(money(99.5, "USD")).toBe(`${fr(99.5)} $`);
    expect(money(10, "GBP")).toBe(`${fr(10)} £`);
  });

  it("retombe sur l'euro uniquement sans devise (documents historiques)", () => {
    expect(money(1250)).toBe(`${fr(1250)} €`);
    expect(money(1250, null)).toBe(`${fr(1250)} €`);
  });

  it("normalise le code et affiche tel quel une devise inconnue", () => {
    expect(money(5, " chf ")).toBe("5 CHF");
    expect(money(5, "SEK")).toBe("5 SEK");
  });

  it("assainit les montants non numériques", () => {
    expect(money(NaN, "CHF")).toBe("0 CHF");
    expect(money(undefined, "CHF")).toBe("0 CHF");
  });
});

// Le numéro d'une facture est attribué à l'émission : un brouillon n'en a pas.
describe("documentNumber", () => {
  it("écrit « Brouillon » tant que la facture n'a pas de numéro", () => {
    expect(documentNumber({ number: "F-2026-0007" })).toBe("F-2026-0007");
    expect(documentNumber({ number: "" })).toBe("Brouillon");
    expect(documentNumber({ number: null })).toBe("Brouillon");
    expect(documentNumber(undefined)).toBe("Brouillon");
  });
});
