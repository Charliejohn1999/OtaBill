import { describe, expect, it } from "vitest";
import { buildDuplicatePrefill, canDuplicate } from "./duplicateDocument";

const lines = [
  { label: "Atelier", description: "Deux jours", qty: 2, price: 500, unit: "day", vatRateCode: "STANDARD" },
  { label: "Frais", description: "", qty: 1, price: 80, unit: "flat", vatRateCode: null },
];

describe("document duplication", () => {
  it("copies the quote content only, never its identity or history", () => {
    const devis = {
      id: "devis-1", version: 4, number: "D-2026-0007", status: "accepté", date: "2026-05-02",
      clientId: "client-1", lines, payment: "30 jours", legal: "Mentions", subtitle: "Refonte",
      pdfSettings: { primaryColor: "#0E9C8A" }, validityMode: "ONE_WEEK", validityDate: "2026-05-16",
      attachments: [{ id: "att-1" }],
    };
    const prefill = buildDuplicatePrefill("devis", devis);

    expect(prefill).toEqual({
      duplicateOf: "D-2026-0007",
      clientId: "client-1",
      lines,
      payment: "30 jours",
      legal: "Mentions",
      pdfSettings: { primaryColor: "#0E9C8A" },
      subtitle: "Refonte",
      validityMode: "ONE_WEEK",
    });
    expect(prefill.lines).not.toBe(devis.lines);
  });

  it("drops a fixed validity or due date, which belongs to the original", () => {
    expect(buildDuplicatePrefill("devis", { id: "d", lines: [], validityMode: "CUSTOM" }).validityMode).toBe("ONE_MONTH");
    expect(buildDuplicatePrefill("factures", { id: "f", lines: [], dueMode: "CUSTOM" }).dueMode).toBe("RECEPTION");
    expect(buildDuplicatePrefill("factures", { id: "f", lines: [], dueMode: "NET_30" }).dueMode).toBe("NET_30");
  });

  it("duplicates an issued invoice as content only, without payment or source quote", () => {
    const facture = {
      id: "facture-1", number: "F-2026-0012", kind: "INVOICE", status: "payée", issuedAt: "2026-06-01T10:00:00Z",
      paidAt: "2026-06-10", paymentMethod: "Virement", fromDevis: "devis-1", clientId: "client-1", lines,
      payment: "À réception", legal: "", subtitle: "Maintenance juin", showSubtitle: true, dueMode: "NET_15",
    };
    const prefill = buildDuplicatePrefill("factures", facture);

    expect(prefill).toMatchObject({ duplicateOf: "F-2026-0012", clientId: "client-1", subtitle: "Maintenance juin", showSubtitle: true, dueMode: "NET_15" });
    for (const key of ["id", "number", "status", "issuedAt", "paidAt", "paymentMethod", "fromDevis", "date"]) {
      expect(prefill).not.toHaveProperty(key);
    }
  });

  it("never duplicates a credit note or an unsaved document", () => {
    expect(canDuplicate("factures", { id: "a", kind: "CREDIT_NOTE" })).toBe(false);
    expect(canDuplicate("factures", { id: "f", kind: "INVOICE" })).toBe(true);
    expect(canDuplicate("devis", { id: "d" })).toBe(true);
    expect(canDuplicate("devis", null)).toBe(false);
  });
});
