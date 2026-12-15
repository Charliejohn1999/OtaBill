import { describe, it, expect } from "vitest";
import { qrBillHint } from "./qrBill.js";

// Régression : le QR-facture absent sans explication. Ce hint guide
// l'utilisateur ; il doit rester silencieux quand tout est prêt.

describe("qrBillHint", () => {
  it("silencieux quand IBAN suisse et adresse complets", () => {
    expect(qrBillHint({ countryCode: "CH", iban: "CH93 0076 2011 6238 5295 7", postalCode: "1007", city: "Lausanne" })).toBeNull();
    expect(qrBillHint({ countryCode: "CH", qrIban: "CH44 3199 9123 0008 8901 2", postalCode: "1007", city: "Lausanne" })).toBeNull();
  });

  it("accepte un IBAN du Liechtenstein ou suisse dont le compte porte des lettres", () => {
    expect(qrBillHint({ countryCode: "CH", iban: "LI21 0881 0000 2324 013A A", postalCode: "9490", city: "Vaduz" })).toBeNull();
    expect(qrBillHint({ countryCode: "CH", iban: "CH30 0020 6206 P097 4630 0", postalCode: "1007", city: "Lausanne" })).toBeNull();
  });

  it("silencieux pour un compte non suisse", () => {
    expect(qrBillHint({ countryCode: "FR", iban: "FR76 3000 4009 6400 0007 6591 344" })).toBeNull();
  });

  it("signale l'IBAN français (cas de l'ancienne seed)", () => {
    const hint = qrBillHint({ countryCode: "CH", iban: "FR76 3000 4009 6400 0007 6591 344", postalCode: "1007", city: "Lausanne" });
    expect(hint).toMatch(/IBAN.*suisse/i);
  });

  it("signale l'IBAN absent", () => {
    const hint = qrBillHint({ countryCode: "CH", postalCode: "1007", city: "Lausanne" });
    expect(hint).toMatch(/IBAN/);
  });

  it("signale l'adresse incomplète", () => {
    const hint = qrBillHint({ countryCode: "CH", iban: "CH93 0076 2011 6238 5295 7", postalCode: "", city: "" });
    expect(hint).toMatch(/code postal|ville/i);
  });

  it("countryCode absent est traité comme CH (défaut)", () => {
    const hint = qrBillHint({ iban: "FR76 3000 4009 6400 0007 6591 344" });
    expect(hint).toMatch(/IBAN/);
  });

  it("signale un IBAN suisse dont la clé de contrôle est invalide", () => {
    const hint = qrBillHint({ countryCode: "CH", iban: "CH00 3199 9123 0008 8901 2", postalCode: "1007", city: "Lausanne" });
    expect(hint).toMatch(/IBAN.*valide/i);
  });

  it("reste silencieux si un QR-IBAN invalide accompagne un IBAN suisse valide", () => {
    expect(qrBillHint({
      countryCode: "CH",
      qrIban: "CH00 3199 9123 0008 8901 2",
      iban: "CH93 0076 2011 6238 5295 7",
      postalCode: "1007",
      city: "Lausanne",
    })).toBeNull();
  });

  // PDF-01 (audit 12/2026) : une longueur refusée par la norme QR se voit dès
  // la saisie, pas seulement à l'émission.
  it("prévient quand le nom ou l'adresse du client dépasse la norme QR", () => {
    const user = { countryCode: "CH", iban: "CH93 0076 2011 6238 5295 7", company: "Studio Exemple", address: "Rue de l'Exemple 1", postalCode: "1007", city: "Lausanne" };
    const client = { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "1201", city: "Genève" };
    expect(qrBillHint(user, client)).toBeNull();
    expect(qrBillHint(user, { ...client, name: "N".repeat(70), city: "é".repeat(35) })).toBeNull();

    const longName = qrBillHint(user, { ...client, name: "N".repeat(71) });
    expect(longName).toBe("La QR-facture suisse ne pourra pas être générée : le nom du client (70 caractères au plus). Raccourcissez dans la fiche du client avant d'émettre.");

    const several = qrBillHint(user, { ...client, addressLine1: "R".repeat(71), postalCode: "1".repeat(17), city: "V".repeat(36) });
    expect(several).toContain("la première ligne de son adresse (70 caractères au plus)");
    expect(several).toContain("son code postal (16 caractères au plus)");
    expect(several).toContain("sa ville (35 caractères au plus)");

    // Seule la première ligne de l'adresse part dans la QR-facture.
    expect(qrBillHint(user, { ...client, addressLine1: `Grand-Rue 10\n${"x".repeat(200)}` })).toBeNull();
  });

  it("prévient quand le nom de l'entreprise dépasse la norme QR", () => {
    const hint = qrBillHint({ countryCode: "CH", iban: "CH93 0076 2011 6238 5295 7", company: "E".repeat(71), postalCode: "1007", city: "Lausanne" });
    expect(hint).toBe("La QR-facture suisse ne pourra pas être générée : le nom de votre entreprise (70 caractères au plus). Raccourcissez dans Réglages avant d'émettre.");
    // Hors de Suisse, pas de QR-facture : aucune remarque.
    expect(qrBillHint({ countryCode: "FR", company: "E".repeat(71) }, { name: "N".repeat(71) })).toBeNull();
  });
});
