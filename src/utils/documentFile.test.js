import { describe, expect, it } from "vitest";
import { documentPdfFilename } from "./documentFile.js";

describe("nom du fichier PDF (PDF-05)", () => {
  it("porte le type et le numéro du document", () => {
    expect(documentPdfFilename("factures", { number: "F-2026-0042", kind: "INVOICE" })).toBe("Facture F-2026-0042.pdf");
    expect(documentPdfFilename("facture", { number: "A-2026-0001", kind: "CREDIT_NOTE" })).toBe("Avoir A-2026-0001.pdf");
    expect(documentPdfFilename("devis", { number: "D-2026-0007" })).toBe("Devis D-2026-0007.pdf");
  });

  it("nomme un brouillon sans numéro, avec un rang dans une archive", () => {
    expect(documentPdfFilename("factures", { number: null })).toBe("Facture brouillon.pdf");
    expect(documentPdfFilename("factures", { number: "" }, { rank: 2 })).toBe("Facture brouillon 2.pdf");
    expect(documentPdfFilename("devis", null)).toBe("Devis brouillon.pdf");
  });

  it("retire ce qui ne tient pas dans un nom de fichier", () => {
    expect(documentPdfFilename("devis", { number: "D/2026:0007" })).toBe("Devis D-2026-0007.pdf");
  });
});
