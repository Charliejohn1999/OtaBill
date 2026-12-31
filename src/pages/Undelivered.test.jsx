import React from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { shouldOfferClientEmailUpdate, undeliveredSummary } from "../utils/deliveryIssue";

// MAIL-01 (audit de décembre 2026) : un e-mail rejeté se voit sur l'accueil
// et dans l'éditeur, avec l'action qui le corrige.

const issue = { kind: "bounced", toEmail: "cliant@exemple.ch", sentAt: "2026-12-10T09:00:00.000Z", bouncedAt: "2026-12-10T09:00:05.000Z" };
const clients = [{ id: "client-1", name: "Client SA", city: "Lausanne", email: "cliant@exemple.ch" }];
const line = { label: "Audit", description: "", qty: 1, price: 1200, unit: "hour" };
const quote = { id: "devis-1", number: "D-2026-0001", clientId: "client-1", status: "envoyé", date: "2026-12-10", amount: 1200, currency: "CHF", lines: [line], deliveryIssue: issue };
const invoice = { id: "facture-1", number: "F-2026-0001", clientId: "client-1", status: "envoyée", issuedAt: "2026-12-10T09:00:00.000Z", date: "2026-12-10", amount: 1200, currency: "CHF", lines: [line], deliveryIssue: issue };

const summary = {
  currency: "CHF",
  paid: { count: 0, amountCts: 0, averageCts: 0 },
  unpaid: { count: 1, amountCts: 120000 },
  overdue: { count: 0, amountCts: 0 },
  overdueCount: 0,
  devis: [{ status: "SENT", count: 1, amountCts: 120000 }],
  factures: [],
  monthlyRevenue: [],
  movements: [],
  topClients: [],
  todo: {
    overdueCount: 0, overdue: [], expiringCount: 0, expiring: [], toInvoiceCount: 0, toInvoice: [],
    undeliveredCount: 1,
    undelivered: [{ id: "devis-1", docType: "devis", number: "D-2026-0001", client: "Client SA", amountCts: 120000, currency: "CHF", toEmail: issue.toEmail, bouncedAt: issue.bouncedAt }],
  },
};

describe("undelivered e-mail", () => {
  let Dashboard;
  let DevisEditor;
  let FactureEditor;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ Dashboard } = await import("./Dashboard.jsx"));
    ({ DevisEditor } = await import("./DevisEditor.jsx"));
    ({ FactureEditor } = await import("./FactureEditor.jsx"));
  });

  it("names the rejected address and the day of the e-mail", () => {
    expect(undeliveredSummary(issue)).toBe("La messagerie de cliant@exemple.ch a rejeté l'e-mail du 10 déc. 2026.");
    expect(undeliveredSummary(null)).toBe("");
  });

  it("offers to save a corrected address on the client record, not the rejected one", () => {
    const client = clients[0];
    expect(shouldOfferClientEmailUpdate(issue, "client@exemple.ch", client)).toBe(true);
    expect(shouldOfferClientEmailUpdate(issue, " Cliant@Exemple.ch ", client)).toBe(false);
    expect(shouldOfferClientEmailUpdate(issue, "client@exemple.ch", { ...client, email: "client@exemple.ch" })).toBe(false);
    expect(shouldOfferClientEmailUpdate(null, "client@exemple.ch", client)).toBe(false);
    expect(shouldOfferClientEmailUpdate(issue, "pas-une-adresse", client)).toBe(false);
    expect(shouldOfferClientEmailUpdate(issue, "client@exemple.ch", null)).toBe(false);
  });

  it("lists the document first on the home screen, with the action to send it again", () => {
    const html = renderToString(
      <Dashboard go={vi.fn()} clients={clients} devis={[quote]} factures={[]} summary={summary} user={{ name: "Alice", defaultCurrency: "CHF", countryCode: "CH" }} />,
    );
    expect(html).toContain("Non remis");
    expect(html).toContain("e-mail rejeté");
    expect(html).toContain("Renvoyer");
    expect(html).toContain("D-2026-0001");
    // Sans rejet, le groupe n'apparaît pas.
    const calm = renderToString(
      <Dashboard go={vi.fn()} clients={clients} devis={[quote]} factures={[]} summary={{ ...summary, todo: { ...summary.todo, undeliveredCount: 0, undelivered: [] } }} user={{ name: "Alice", defaultCurrency: "CHF", countryCode: "CH" }} />,
    );
    expect(calm).not.toContain("Non remis");
  });

  it("warns in the quote and invoice editors and proposes to correct the address", () => {
    const quoteHtml = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[quote]} onSave={vi.fn()} onSend={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(quoteHtml).toContain("E-mail non remis");
    expect(quoteHtml).toContain("La messagerie de cliant@exemple.ch a rejeté");
    expect(quoteHtml).toContain("Corriger l&#x27;adresse et renvoyer");

    const invoiceHtml = renderToString(
      <FactureEditor go={vi.fn()} toast={vi.fn()} id="facture-1" clients={clients} devis={[]} factures={[invoice]} onSave={vi.fn()} onSend={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(invoiceHtml).toContain("E-mail non remis");
    expect(invoiceHtml).toContain("Corriger l&#x27;adresse et renvoyer");

    const delivered = renderToString(
      <DevisEditor go={vi.fn()} toast={vi.fn()} id="devis-1" clients={clients} devis={[{ ...quote, deliveryIssue: null }]} onSave={vi.fn()} onSend={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(delivered).not.toContain("E-mail non remis");
  });
});
