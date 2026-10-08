import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let api;

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
  };
}

describe("quote to invoice conversion API", () => {
  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ api } = await import("./api.js"));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("maps converted invoices like any other invoice, keeping version, unit and VAT code", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({
      results: [
        {
          devisId: "devis-1",
          devisNumber: "D-2026-0001",
          success: true,
          facture: {
            id: "facture-1",
            version: 0,
            number: "F-2026-0001",
            kind: "INVOICE",
            clientId: "client-1",
            devisId: "devis-1",
            devis: { id: "devis-1", number: "D-2026-0001" },
            amount: 1080,
            currency: "CHF",
            status: "brouillon",
            date: "08 oct. 2026",
            subtitle: "Refonte",
            showSubtitle: true,
            lines: [
              { label: "Atelier", description: null, quantity: 2, unitPrice: 500, unit: "day", vatRateCode: "STANDARD" },
              { label: "Frais", description: "Déplacement", quantity: 1, unitPrice: 80, unit: null, vatRateCode: null },
            ],
          },
        },
        { devisId: "devis-2", devisNumber: "D-2026-0002", success: false, error: "Ce devis est déjà lié à une facture" },
      ],
    })));

    const { results } = await api.devis.bulkConvert(["devis-1", "devis-2"]);
    const facture = results[0].facture;

    expect(facture.version).toBe(0);
    expect(facture.currency).toBe("CHF");
    expect(facture.fromDevis).toBe("devis-1");
    expect(facture.fromDevisNumber).toBe("D-2026-0001");
    expect(facture.subtitle).toBe("Refonte");
    expect(facture.showSubtitle).toBe(true);
    expect(facture.lines).toEqual([
      { label: "Atelier", description: "", qty: 2, price: 500, unit: "day", vatRateCode: "STANDARD" },
      { label: "Frais", description: "Déplacement", qty: 1, price: 80, unit: "flat", vatRateCode: null },
    ]);
    expect(results[1]).toEqual({ devisId: "devis-2", devisNumber: "D-2026-0002", success: false, error: "Ce devis est déjà lié à une facture" });
  });
});
