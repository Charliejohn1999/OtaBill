import React from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";

// FE-01 (audit de décembre 2026) : sur un compte de 200 documents, le suivi
// financier n'a que les 50 derniers. Chaque colonne propose la suite, et un
// devis dont la facture n'est pas chargée reste « facturé ».

const clients = [{ id: "client-1", name: "Client SA" }];
const line = { label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" };
const quote = (n, extra = {}) => ({
  id: `devis-${n}`, number: `D-2026-${String(n).padStart(4, "0")}`, clientId: "client-1", status: "accepté",
  date: "2026-12-10", amount: 1200, currency: "CHF", lines: [line], invoice: null, ...extra,
});
const summary = {
  currency: "CHF",
  paid: { count: 0, amountCts: 0, averageCts: 0 },
  unpaid: { count: 0, amountCts: 0 },
  overdue: { count: 0, amountCts: 0 },
  overdueCount: 0,
  // Douze devis acceptés sur le compte, deux seulement chargés.
  devis: [{ status: "ACCEPTED", count: 12, amountCts: 1440000 }],
  factures: [],
  monthlyRevenue: [], movements: [], topClients: [],
  todo: { overdueCount: 0, overdue: [], expiringCount: 0, expiring: [], toInvoiceCount: 9, toInvoice: [], undeliveredCount: 0, undelivered: [] },
};

describe("financial board beyond the loaded documents", () => {
  let SuiviFinancier;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ SuiviFinancier } = await import("./SuiviFinancier.jsx"));
  });

  const render = (props = {}) => renderToString(
    <SuiviFinancier
      go={() => {}} toast={() => {}} clients={clients} factures={[]} summary={summary} user={{ defaultCurrency: "CHF", country: "CH" }}
      devis={[quote(1), quote(2, { invoice: { id: "facture-77", number: "F-2026-0077", status: "émise" } })]}
      onMergeDocs={() => {}}
      {...props}
    />,
  );

  it("offers the rest of a column instead of sending to the list", () => {
    const html = render();
    expect(html).toContain("10 de plus · afficher la suite");
    expect(html).not.toContain("voir la liste");
  });

  it("keeps the link to the list when the screen cannot load more", () => {
    const html = render({ onMergeDocs: undefined });
    expect(html).toContain("10 de plus · voir la liste");
  });

  it("marks as invoiced a quote whose invoice is not loaded, and names a client that is not loaded", () => {
    const html = render({ clients: [], devis: [quote(1, { clientName: "Client d'il y a deux ans" }), quote(2, { clientName: "Client d'il y a deux ans", invoice: { id: "facture-77", number: "F-2026-0077", status: "émise" } })] });
    expect(html).toContain("Client d&#x27;il y a deux ans");
    // Un seul des deux devis est encore à facturer.
    expect((html.match(/> Facturé</g) || []).length).toBe(1);
    expect((html.match(/>Facturer</g) || []).length).toBe(1);
  });
});
