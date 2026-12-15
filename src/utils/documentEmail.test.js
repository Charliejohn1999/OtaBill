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
    expect(body).toMatch(/1['\u2019 \u00a0\u202f]?234[.,]50/);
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

describe("relance", () => {
  it("annonce une relance dans le sujet et rappelle l'échéance de la facture", () => {
    const doc = { number: "F-2026-0007", amount: 800, reminder: true, dueLabel: "2 oct. 2026" };
    expect(defaultEmailSubject("facture", doc, emitter)).toBe("Relance : facture F-2026-0007 — Studio Otarie");
    const body = defaultEmailBody("facture", doc, emitter, { contact: "Jean Dupont" });
    expect(body).toContain("la facture F-2026-0007");
    expect(body).toContain("arrivée à échéance le 2 oct. 2026");
    expect(body).toContain("reste à régler");
  });

  it("relance un devis sans réponse sur un ton de suivi", () => {
    const doc = { number: "D-2026-0003", amount: 900, reminder: true };
    expect(defaultEmailSubject("devis", doc, emitter)).toBe("Relance : devis D-2026-0003 — Studio Otarie");
    expect(defaultEmailBody("devis", doc, emitter, {})).toContain("revenir vers vous au sujet du devis D-2026-0003");
  });
});


it("reminds the net outstanding balance without changing the original invoice amount", () => {
  const body = defaultEmailBody("facture", { number: "F-1", amount: 800, outstandingAmount: 600, currency: "CHF", reminder: true }, emitter, {});
  expect(body).toContain("600");
  expect(body).not.toContain("800");
});

// MAIL-03 (audit de décembre 2026) : l'avoir a son propre texte.
describe("credit note e-mail", () => {
  const credit = { number: "A-2026-0001", amount: -500, currency: "CHF", payment: "30 jours", kind: "CREDIT_NOTE", relatedNumber: "F-2026-0042" };

  it("names the credit note and its invoice, and asks for no payment", () => {
    expect(defaultEmailSubject("facture", credit, emitter)).toBe("Avoir A-2026-0001 — Studio Otarie");
    const body = defaultEmailBody("facture", credit, emitter, { contact: "Jean Dupont" });
    expect(body).toMatch(/l'avoir A-2026-0001 d'un montant de 500\.00\sCHF, établi sur la facture F-2026-0042\./);
    expect(body).toContain("n'appelle aucun règlement de votre part");
    expect(body).not.toMatch(/-\s?500|remercie par avance|Conditions de paiement|ci-joint la facture/);
  });

  it("stays correct when the original invoice is unknown, and leaves invoices unchanged", () => {
    const alone = defaultEmailBody("facture", { ...credit, relatedNumber: null }, emitter, {});
    expect(alone).toMatch(/l'avoir A-2026-0001 d'un montant de 500\.00\sCHF\.\nIl n'appelle aucun règlement de votre part\./);
    expect(defaultEmailSubject("facture", { number: "F-2026-0042", kind: "INVOICE" }, emitter)).toBe("Facture F-2026-0042 — Studio Otarie");
    expect(defaultEmailBody("facture", { number: "F-2026-0042", amount: 500, kind: "INVOICE" }, emitter, {})).toContain("remercie par avance de son règlement");
  });
});
