import assert from "node:assert/strict";
import test from "node:test";
import { documentPdfFilename, inlinePdfDisposition } from "./documentFile.js";

test("PDF-05 a PDF is named after its type and number, never a technical id", () => {
  assert.equal(documentPdfFilename({ docType: "facture", kind: "INVOICE", number: "F-2026-0042" }), "Facture F-2026-0042.pdf");
  assert.equal(documentPdfFilename({ docType: "facture", kind: "CREDIT_NOTE", number: "A-2026-0001" }), "Avoir A-2026-0001.pdf");
  assert.equal(documentPdfFilename({ docType: "devis", number: "D-2026-0007" }), "Devis D-2026-0007.pdf");
  // Une facture en brouillon n'a pas encore de numéro.
  assert.equal(documentPdfFilename({ docType: "facture", number: null }), "Facture brouillon.pdf");
  assert.equal(documentPdfFilename({ docType: "devis", number: "" }), "Devis brouillon.pdf");
});

test("PDF-05 a number cannot break the header or the file system", () => {
  assert.equal(documentPdfFilename({ docType: "facture", number: 'F-2026/0042"\r\nX-Evil: 1' }), "Facture F-2026-0042-X-Evil-1.pdf");
  assert.equal(inlinePdfDisposition({ docType: "devis", number: "D-2026-0007" }), 'inline; filename="Devis D-2026-0007.pdf"');
});
