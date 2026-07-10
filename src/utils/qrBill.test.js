import { describe, it, expect } from "vitest";
import { qrBillHint } from "./qrBill.js";

// Régression : le QR-facture absent sans explication. Ce hint guide
// l'utilisateur ; il doit rester silencieux quand tout est prêt.

describe("qrBillHint", () => {
  it("silencieux quand IBAN suisse et adresse complets", () => {
    expect(qrBillHint({ countryCode: "CH", iban: "CH93 0076 2011 6238 5295 7", postalCode: "1007", city: "Lausanne" })).toBeNull();
    expect(qrBillHint({ countryCode: "CH", qrIban: "CH44 3199 9123 0008 8901 2", postalCode: "1007", city: "Lausanne" })).toBeNull();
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
});
