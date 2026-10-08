import React from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const clients = [{ id: "client-1", name: "Client SA", city: "Lausanne" }];
const quote = {
  id: "devis-1",
  number: "D-2026-0001",
  clientId: "client-1",
  status: "brouillon",
  date: "2026-07-10",
  amount: 1200,
  lines: [{ label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" }],
};
const invoice = {
  id: "facture-1",
  number: "F-2026-0001",
  clientId: "client-1",
  status: "impayé",
  date: "2026-07-10",
  amount: 1200,
  lines: [{ label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" }],
};

describe("document editors render", () => {
  let DevisEditor;
  let FactureEditor;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ DevisEditor } = await import("./DevisEditor.jsx"));
    ({ FactureEditor } = await import("./FactureEditor.jsx"));
  });

  it("renders the quote editor without crashing", () => {
    const html = renderToString(
      <DevisEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="devis-1"
        clients={clients}
        devis={[quote]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition du devis");
  });

  it("renders a new quote editor with an ISO issue date", () => {
    const html = renderToString(
      <DevisEditor
        go={vi.fn()}
        toast={vi.fn()}
        clients={clients}
        devis={[]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition du devis");
    expect(html).toMatch(/type="date"[^>]+value="\d{4}-\d{2}-\d{2}"/);
  });

  it("renders the invoice editor without crashing", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="facture-1"
        clients={clients}
        devis={[quote]}
        factures={[invoice]}
        onSave={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Édition de la facture");
  });

  it("renders a new invoice as a draft with an explicit issue action", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        clients={clients}
        devis={[]}
        factures={[]}
        onSave={vi.fn()}
        onIssue={vi.fn()}
        onSend={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Brouillon");
    expect(html).toContain("Émettre");
    expect(html).not.toContain(">Envoyer<");
  });

  it("renders an issued invoice as immutable and sendable", () => {
    const html = renderToString(
      <FactureEditor
        go={vi.fn()}
        toast={vi.fn()}
        id="facture-1"
        clients={clients}
        devis={[]}
        factures={[{ ...invoice, status: "envoyée", issuedAt: "2026-07-12T10:00:00.000Z" }]}
        onSave={vi.fn()}
        onIssue={vi.fn()}
        onSend={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(html).toContain("Facture émise");
    expect(html).toContain("Envoyer");
    expect(html).not.toContain(">Enregistrer<");
  });
});
