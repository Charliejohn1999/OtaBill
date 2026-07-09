import { describe, it, expect } from "vitest";
import { defaultEmailSubject, defaultEmailBody } from "./documentEmail.js";

// Semaine 8 : pré-remplissage de l'email d'envoi. On verrouille le format du
// sujet et du corps (le serveur reste la source de vérité, mais l'UI doit
// afficher un texte cohérent et éditable avant l'envoi).

const emitter = { company: "Studio Otarie", name: "Alex", defaultCurrency: "CHF" };

describe("defaultEmailSubject", () => {
  it("inclut le type, le numéro et l'expéditeur", () => {
    expect(defaultEmailSubject("devis", { number: "D-2026-0001" }, emitter)).toBe("Devis D-2026-0001 — Studio Otarie");
    expect(defaultEmailSubject("facture", { number: "F-2026-0007" }, emitter)).toBe("Facture F-2026-0007 — Studio Otarie");
  });

  it("retombe sur le nom si pas de société, puis sur le type seul", () => {
    expect(defaultEmailSubject("devis", { number: "D-1" }, { name: "Alex" })).toBe("Devis D-1 — Alex");
    expect(defaultEmailSubject("devis", { number: "D-1" }, {})).toBe("Devis D-1");
  });
});

describe("defaultEmailBody", () => {
  it("salue le contact, mentionne le document et le montant formaté", () => {
    const body = defaultEmailBody("devis", { number: "D-2026-0001", amount: 1234.5 }, emitter, { contact: "Jean Dupont" });
    expect(body).toContain("Bonjour Jean Dupont,");
    expect(body).toContain("le devis D-2026-0001");
    // Montant formaté en CHF (fr-CH), sans dépendre des espaces insécables exacts.
    expect(body).toMatch(/1['’   ]?234[.,]50/);
    expect(body).toContain("Studio Otarie");
  });

  it("retombe sur « Madame, Monsieur » sans contact ni nom", () => {
    const body = defaultEmailBody("facture", { number: "F-1", amount: 100 }, emitter, {});
    expect(body).toContain("Bonjour Madame, Monsieur,");
    expect(body).toContain("la facture F-1");
  });

  it("ajoute les conditions de paiement de la facture quand elles existent", () => {
    const withTerms = defaultEmailBody("facture", { number: "F-1", amount: 100, payment: "30 jours" }, emitter, {});
    expect(withTerms).toContain("Conditions de paiement : 30 jours");
    const withoutTerms = defaultEmailBody("facture", { number: "F-1", amount: 100 }, emitter, {});
    expect(withoutTerms).not.toContain("Conditions de paiement");
  });

  it("ne laisse jamais deux lignes vides consécutives", () => {
    const body = defaultEmailBody("facture", { number: "F-1", amount: 100 }, emitter, {});
    expect(body).not.toMatch(/\n\n\n/);
  });
});
