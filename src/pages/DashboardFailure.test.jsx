import React from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const SAMPLE_SUMMARY = {
  currency: "EUR",
  paid: { count: 2, amountCts: 250000, averageCts: 125000 },
  unpaid: { count: 1, amountCts: 50000 },
  overdue: { count: 0, amountCts: 0 },
  overdueCount: 0,
  devis: [
    { status: "SENT", count: 1, amountCts: 120000 },
  ],
  factures: [],
  monthlyRevenue: [],
  movements: [],
  topClients: [],
  todo: {
    overdueCount: 0,
    overdue: [],
    expiringCount: 0,
    expiring: [],
    toInvoiceCount: 0,
    toInvoice: [],
  },
};

const SAMPLE_CLIENTS = [{ id: "c-1", name: "Client SA" }];
const SAMPLE_DEVIS = [{
  id: "d-1",
  number: "D-2026-0001",
  clientId: "c-1",
  status: "envoyé",
  amount: 1200,
  currency: "EUR",
  date: "2026-07-10",
  lines: [{ label: "Audit", qty: 1, price: 1200 }],
}];

describe("dashboard and suivi failure isolation rendering", () => {
  let Dashboard;
  let SuiviFinancier;
  let ResourceErrorState;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ Dashboard } = await import("./Dashboard.jsx"));
    ({ SuiviFinancier } = await import("./SuiviFinancier.jsx"));
    ({ ResourceErrorState } = await import("../components/ResourceErrorState.jsx"));
  });

  it("renders an explicit error with retry instead of silent zeroed stats when dashboard summary fails", () => {
    const html = renderToString(
      <Dashboard
        go={vi.fn()}
        clients={SAMPLE_CLIENTS}
        devis={SAMPLE_DEVIS}
        factures={[]}
        summary={null}
        summaryError="Agrégation indisponible (HTTP 500)"
        summaryLoading={false}
        onRetrySummary={vi.fn()}
        user={{ name: "Alice", defaultCurrency: "EUR" }}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Impossible de charger le tableau de bord");
    expect(html).toContain("Agrégation indisponible (HTTP 500)");
    expect(html).toContain("Réessayer");
    expect(html).not.toContain("Chiffre d&#x27;affaires encaissé");
  });

  it("keeps the error state and disables retry while dashboard retry is in flight", () => {
    const html = renderToString(
      <Dashboard
        go={vi.fn()}
        clients={SAMPLE_CLIENTS}
        devis={SAMPLE_DEVIS}
        factures={[]}
        summary={null}
        summaryError="Agrégation indisponible"
        summaryLoading={true}
        onRetrySummary={vi.fn()}
        user={{ name: "Alice", defaultCurrency: "EUR" }}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Nouvel essai…");
    expect(html).toContain("disabled");
  });

  it("keeps previously loaded KPIs and displays a retry banner when a dashboard refresh fails", () => {
    const html = renderToString(
      <Dashboard
        go={vi.fn()}
        clients={SAMPLE_CLIENTS}
        devis={SAMPLE_DEVIS}
        factures={[]}
        summary={SAMPLE_SUMMARY}
        summaryError="Timeout réseau"
        summaryLoading={false}
        onRetrySummary={vi.fn()}
        user={{ name: "Alice", defaultCurrency: "EUR" }}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Les indicateurs n&#x27;ont pas pu être actualisés");
    expect(html).toContain("Réessayer");
    expect(html).toContain("Chiffre d&#x27;affaires encaissé");
  });

  it("renders normal dashboard without alert when summary is loaded", () => {
    const html = renderToString(
      <Dashboard
        go={vi.fn()}
        clients={SAMPLE_CLIENTS}
        devis={SAMPLE_DEVIS}
        factures={[]}
        summary={SAMPLE_SUMMARY}
        summaryError={null}
        summaryLoading={false}
        onRetrySummary={vi.fn()}
        user={{ name: "Alice", defaultCurrency: "EUR" }}
      />,
    );

    expect(html).not.toContain('role="alert"');
    expect(html).toContain("Chiffre d&#x27;affaires encaissé");
  });

  it("keeps SuiviFinancier cards usable while warning that global totals failed to load", () => {
    const html = renderToString(
      <SuiviFinancier
        go={vi.fn()}
        clients={SAMPLE_CLIENTS}
        devis={SAMPLE_DEVIS}
        factures={[]}
        summary={null}
        summaryError="Résumé indisponible"
        summaryLoading={false}
        onRetrySummary={vi.fn()}
        user={{ name: "Alice", defaultCurrency: "EUR" }}
        toast={vi.fn()}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("totaux globaux du compte sont temporairement indisponibles");
    expect(html).toContain("Réessayer");
    expect(html).toContain("D-2026-0001");
  });

  it("renders ResourceErrorState with retry and optional logout action for total outages", () => {
    const html = renderToString(
      <ResourceErrorState
        fullScreen
        onRetry={vi.fn()}
        secondaryAction={{ label: "Se déconnecter", onClick: vi.fn() }}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Impossible de charger vos données");
    expect(html).toContain("Réessayer");
    expect(html).toContain("Se déconnecter");
  });
});
