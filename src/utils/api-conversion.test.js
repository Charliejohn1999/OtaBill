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

  // FE-01 : l'éditeur de facture demande au serveur les devis à convertir,
  // et chaque devis garde le lien vers sa facture et le nom de son client.
  it("asks the server for accepted quotes without an invoice and keeps the invoice link", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({
      items: [
        { id: "devis-1", number: "D-2026-0001", clientId: "client-9", client: { id: "client-9", name: "Client ancien" }, status: "accepté", amount: 500, lines: [], invoice: null },
        { id: "devis-2", number: "D-2026-0002", clientId: "client-9", client: { id: "client-9", name: "Client ancien" }, status: "accepté", amount: 700, lines: [], invoice: { id: "facture-2", number: null, status: "brouillon" } },
      ],
      nextCursor: null,
    }));
    vi.stubGlobal("fetch", fetchMock);

    const page = await api.devis.listPage({ status: "accepté", uninvoiced: true, limit: 100, cursor: null });

    expect(String(fetchMock.mock.calls[0][0])).toContain("/devis/page?status=accept%C3%A9&uninvoiced=true&limit=100");
    expect(page.items[0].invoice).toBe(null);
    expect(page.items[0].clientName).toBe("Client ancien");
    expect(page.items[1].invoice).toEqual({ id: "facture-2", number: null, status: "brouillon" });
    expect(page.nextCursor).toBe(null);
  });
});
