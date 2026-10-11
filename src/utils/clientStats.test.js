import { describe, expect, it } from "vitest";
import { CLIENT_SORTS, clientStats, formatAmounts, matchesClientSearch } from "./clientStats";

const past = "2026-01-05T00:00:00.000Z";
const future = "2099-01-05T00:00:00.000Z";

const factures = [
  { id: "f1", clientId: "c1", status: "payée", amount: 450, currency: "CHF", date: "01 sept. 2026" },
  { id: "f2", clientId: "c1", status: "envoyée", amount: 800, currency: "CHF", dueDate: past, date: "01 août 2026" },
  { id: "f3", clientId: "c1", status: "émise", amount: 300, currency: "EUR", dueDate: future, date: "02 oct. 2026" },
  { id: "f4", clientId: "c1", status: "brouillon", amount: 999, currency: "CHF", date: "03 oct. 2026" },
  { id: "a1", clientId: "c1", kind: "CREDIT_NOTE", status: "émise", amount: 100, currency: "CHF", date: "04 oct. 2026" },
  { id: "f5", clientId: "c2", status: "payée", amount: 70, currency: "CHF", date: "01 juin 2026" },
];
const devis = [
  { id: "d1", clientId: "c1", status: "envoyé", amount: 900, currency: "CHF", date: "2026-10-05" },
  { id: "d2", clientId: "c1", status: "accepté", amount: 3200, currency: "CHF", date: "2026-09-20" },
  { id: "d3", clientId: "c1", status: "brouillon", amount: 100, currency: "CHF", date: "2026-10-06" },
];

describe("client figures", () => {
  it("separates paid, outstanding and overdue amounts per currency, ignoring drafts and credit notes", () => {
    const s = clientStats("c1", devis, factures);
    expect(s.devisCount).toBe(3);
    expect(s.factureCount).toBe(4);
    expect(s.paid).toEqual({ CHF: 450 });
    expect(s.outstanding).toEqual({ CHF: 800, EUR: 300 });
    expect(s.overdue).toEqual({ CHF: 800 });
    expect(s.overdueCount).toBe(1);
    expect(s.openQuoteCount).toBe(2);
    expect(s.openQuotes).toEqual({ CHF: 1000 });
    expect(s.lastActivity).toEqual(new Date(2026, 9, 6));
  });

  it("never adds two currencies together", () => {
    expect(formatAmounts({ CHF: 800, EUR: 300 })).toBe(`${(800).toLocaleString("fr-FR")} CHF + 300 €`);
    expect(formatAmounts({})).toBe("—");
  });

  it("puts late payers first, then what is still due", () => {
    const rows = ["c2", "c1"].map((id) => ({ client: { id, name: id === "c1" ? "Zoé" : "Alain" }, stats: clientStats(id, devis, factures) }));
    expect([...rows].sort(CLIENT_SORTS.priority).map((r) => r.client.id)).toEqual(["c1", "c2"]);
    expect([...rows].sort(CLIENT_SORTS.name).map((r) => r.client.id)).toEqual(["c2", "c1"]);
  });

  it("searches name, contact, email, phone and city", () => {
    const client = { name: "Boulangerie Dupuis", email: "contact@dupuis.ch", city: "Genève", phone: "+41 22 555" };
    expect(matchesClientSearch(client, "dupuis")).toBe(true);
    expect(matchesClientSearch(client, "GENÈVE")).toBe(true);
    expect(matchesClientSearch(client, "555")).toBe(true);
    expect(matchesClientSearch(client, "favre")).toBe(false);
    expect(matchesClientSearch(client, "")).toBe(true);
  });
});


it("uses net receivables and recorded cash receipts after credits", () => {
  const result = clientStats("c", [], [
    { clientId: "c", status: "envoyée", amount: 100, outstandingAmount: 75, currency: "CHF", dueDate: past },
    { clientId: "c", status: "annulée", amount: 100, receivedAmount: 100, currency: "EUR" },
  ]);
  expect(result.outstanding).toEqual({ CHF: 75 });
  expect(result.overdue).toEqual({ CHF: 75 });
  expect(result.paid).toEqual({ EUR: 100 });
});
