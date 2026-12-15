import React from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

// Audit de décembre 2026, MET-04 et FE-02 : devise déduite du pays, confirmée
// une fois, et brouillon qui peut en changer.

function jsonResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data) };
}

describe("currency confirmation", () => {
  let CurrencyConfirmModal;
  let suggestedCurrency;
  let DraftCurrencyNotice;
  let DevisEditor;
  let FactureEditor;
  let api;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ CurrencyConfirmModal, suggestedCurrency } = await import("./CurrencyConfirmModal.jsx"));
    ({ DraftCurrencyNotice } = await import("../components/EditorShared.jsx"));
    ({ DevisEditor } = await import("../pages/DevisEditor.jsx"));
    ({ FactureEditor } = await import("../pages/FactureEditor.jsx"));
    ({ api } = await import("../utils/api.js"));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const swissInEuro = { defaultCurrency: "EUR", countryCurrency: "CHF", currencyConfirmed: false };

  it("suggests the country's currency unless the account already bills in another one", () => {
    expect(suggestedCurrency({ defaultCurrency: "CHF", countryCurrency: "CHF" })).toBe("CHF");
    // Compte suisse resté en euros sans document : on propose le franc.
    expect(suggestedCurrency(swissInEuro, [])).toBe("CHF");
    expect(suggestedCurrency(swissInEuro, [{ currency: "CHF" }])).toBe("CHF");
    // Il facture déjà en euros : on ne lui propose pas d'en changer d'office.
    expect(suggestedCurrency(swissInEuro, [{ currency: "EUR" }])).toBe("EUR");
    expect(suggestedCurrency({ defaultCurrency: "EUR", countryCurrency: "EUR" })).toBe("EUR");
  });

  it("asks a Swiss account left in euros, with the franc selected first", () => {
    const html = renderToString(
      <CurrencyConfirmModal user={swissInEuro} documents={[]} onConfirmed={vi.fn()} onLater={vi.fn()} />,
    );
    expect(html).toContain("Votre devise de facturation");
    expect(html).toContain("réglé sur l&#x27;euro (EUR)");
    expect(html).toContain("est le franc suisse (CHF)");
    expect(html).toMatch(/aria-pressed="true"[^>]*>CHF</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>EUR</);
    expect(html).toContain("Facturer en CHF");
    expect(html).toContain("Plus tard");
  });

  it("asks a new Swiss account to confirm the franc", () => {
    const html = renderToString(
      <CurrencyConfirmModal user={{ defaultCurrency: "CHF", countryCurrency: "CHF", currencyConfirmed: false }} onConfirmed={vi.fn()} onLater={vi.fn()} />,
    );
    expect(html).toContain("seront créés en francs suisses (CHF), la devise de votre pays");
    expect(html).toMatch(/aria-pressed="true"[^>]*>CHF</);
    expect(html).toContain("Facturer en CHF");
  });

  it("keeps the euro selected for a Swiss account that already bills in euros", () => {
    const html = renderToString(
      <CurrencyConfirmModal user={swissInEuro} documents={[{ currency: "EUR" }]} onConfirmed={vi.fn()} onLater={vi.fn()} />,
    );
    expect(html).toMatch(/aria-pressed="true"[^>]*>EUR</);
    expect(html).toContain("Facturer en EUR");
  });

  it("offers a draft in another currency to switch, then to come back", () => {
    const before = renderToString(<DraftCurrencyNotice original="EUR" current="EUR" account="CHF" onChange={vi.fn()} />);
    expect(before).toContain("Brouillon en EUR");
    expect(before).toContain("Passer en CHF");
    expect(before).toContain("ne convertit pas les montants");

    const after = renderToString(<DraftCurrencyNotice original="EUR" current="CHF" account="CHF" onChange={vi.fn()} />);
    expect(after).toContain("Brouillon passé en CHF");
    expect(after).toContain("Revenir à EUR");

    expect(renderToString(<DraftCurrencyNotice original="CHF" current="CHF" account="CHF" onChange={vi.fn()} />)).toBe("");
    expect(renderToString(<DraftCurrencyNotice original={null} current="CHF" account="CHF" onChange={vi.fn()} />)).toBe("");
  });

  const clients = [{ id: "client-1", name: "Client SA", city: "Lausanne" }];
  const lines = [{ label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" }];
  const swissUser = { defaultCurrency: "CHF", countryCurrency: "CHF", currencyConfirmed: true };
  const quote = { id: "devis-1", number: "D-2026-0001", clientId: "client-1", status: "brouillon", date: "2026-07-10", amount: 1200, currency: "EUR", lines };
  const invoice = { id: "facture-1", number: "", clientId: "client-1", status: "brouillon", date: "2026-07-10", amount: 1200, currency: "EUR", lines };

  it("shows the notice on a draft quote and a draft invoice left in euros", () => {
    const quoteHtml = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[quote]} user={swissUser} onSave={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(quoteHtml).toContain("Brouillon en EUR");
    expect(quoteHtml).toContain("Passer en CHF");

    const invoiceHtml = renderToString(
      <FactureEditor go={vi.fn()} toast={vi.fn()} id="facture-1" clients={clients} devis={[]} factures={[invoice]} user={swissUser} onSave={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(invoiceHtml).toContain("Brouillon en EUR");
    expect(invoiceHtml).toContain("Passer en CHF");
  });

  it("does not offer it on a sent quote, an issued invoice or an invoice made from a quote", () => {
    const sent = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[{ ...quote, status: "envoyé" }]} user={swissUser} onSave={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(sent).not.toContain("Passer en CHF");

    const issued = renderToString(
      <FactureEditor go={vi.fn()} toast={vi.fn()} id="facture-1" clients={clients} devis={[]}
        factures={[{ ...invoice, number: "F-2026-0001", status: "émise", issuedAt: "2026-07-12T10:00:00.000Z" }]} user={swissUser} onSave={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(issued).not.toContain("Passer en CHF");

    const fromQuote = renderToString(
      <FactureEditor go={vi.fn()} toast={vi.fn()} id="facture-1" clients={clients} devis={[quote]}
        factures={[{ ...invoice, fromDevis: "devis-1" }]} user={swissUser} onSave={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(fromQuote).not.toContain("Passer en CHF");
  });

  it("sends the currency of a draft only when the screen gives one", async () => {
    const bodies = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      bodies.push(JSON.parse(init.body));
      return jsonResponse({ id: "doc-1", version: 1, clientId: "client-1", status: "DRAFT", lines: [] });
    }));

    await api.devis.update({ ...quote, version: 0, currency: "CHF" });
    await api.devis.update({ ...quote, version: 1, currency: null });
    await api.factures.update({ ...invoice, version: 0, currency: "CHF" });
    await api.factures.update({ ...invoice, version: 1, currency: undefined });

    expect(bodies[0].currency).toBe("CHF");
    expect("currency" in bodies[1]).toBe(false);
    expect(bodies[2].currency).toBe("CHF");
    expect("currency" in bodies[3]).toBe(false);
  });
});
