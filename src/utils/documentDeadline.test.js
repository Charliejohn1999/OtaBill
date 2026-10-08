import { describe, expect, it } from "vitest";
import { devisExpiry, documentDeadline, formatListDate, parseDocumentDate } from "./documentDeadline";

const now = new Date(2026, 9, 8, 15, 30); // 8 oct. 2026, après-midi

describe("list dates", () => {
  it("reads every date format found in documents and prints a single one", () => {
    expect(formatListDate("2026-10-01")).toBe("1 oct. 2026");
    expect(formatListDate("01 oct. 2026")).toBe("1 oct. 2026");
    expect(formatListDate("08 févr. 2026")).toBe("8 févr. 2026");
    expect(formatListDate("08 fév. 2026")).toBe("8 févr. 2026");
    expect(formatListDate("12/03/2026")).toBe("12 mars 2026");
    expect(formatListDate("")).toBe("—");
    expect(formatListDate(new Date(2026, 9, 6, 23, 30))).toBe("6 oct. 2026");
    expect(parseDocumentDate("pas une date")).toBeNull();
  });
});

describe("quote deadline", () => {
  it("derives the expiry like the editor: quote date plus the validity delay", () => {
    expect(devisExpiry({ date: "2026-10-01", validityMode: "ONE_WEEK" })).toEqual(new Date(2026, 9, 8));
    expect(devisExpiry({ date: "2026-01-31", validityMode: "ONE_MONTH" })).toEqual(new Date(2026, 1, 28));
    expect(devisExpiry({ date: "2026-10-01", validityMode: "CUSTOM", validityDate: "2026-12-24T00:00:00.000Z" })).toEqual(new Date(2026, 11, 24));
    expect(devisExpiry({ date: "2026-10-01", validityMode: "RECEPTION" })).toBeNull();
  });

  it("says how long a pending quote stays valid", () => {
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-01", validityMode: "ONE_MONTH" }, { now }))
      .toEqual({ label: "Expire dans 24 jours", tone: "neutral" });
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-03", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Expire dans 2 jours", tone: "warning" });
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-01", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Expire aujourd'hui", tone: "warning" });
    expect(documentDeadline("devis", { status: "brouillon", date: "2026-09-30", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Expiré depuis 1 jour", tone: "danger" });
  });

  it("tells whether an accepted quote is invoiced", () => {
    const devis = { id: "d1", status: "accepté", date: "2026-10-01" };
    expect(documentDeadline("devis", devis, { now })).toEqual({ label: "À facturer", tone: "warning" });
    expect(documentDeadline("devis", devis, { now, factures: [{ fromDevis: "d1", number: "F-2026-0004" }] }))
      .toEqual({ label: "Facturé F-2026-0004", tone: "success" });
    expect(documentDeadline("devis", { status: "refusé" }, { now })).toEqual({ label: "—", tone: "muted" });
  });
});

describe("invoice deadline", () => {
  it("counts down to the due date and flags late invoices", () => {
    expect(documentDeadline("factures", { status: "envoyée", dueDate: "2026-10-20T00:00:00.000Z" }, { now }))
      .toEqual({ label: "Échéance dans 12 jours", tone: "neutral" });
    expect(documentDeadline("factures", { status: "émise", dueDate: "2026-10-10T00:00:00.000Z" }, { now }))
      .toEqual({ label: "Échéance dans 2 jours", tone: "warning" });
    expect(documentDeadline("factures", { status: "émise", dueDate: "2026-10-08T00:00:00.000Z" }, { now }))
      .toEqual({ label: "Échue aujourd'hui", tone: "warning" });
    expect(documentDeadline("factures", { status: "envoyée", dueDate: "2026-10-05T00:00:00.000Z" }, { now }))
      .toEqual({ label: "En retard de 3 jours", tone: "danger" });
  });

  it("covers paid, draft and credit notes", () => {
    expect(documentDeadline("factures", { status: "payée", paidAt: "2026-10-02T09:00:00.000Z" }, { now }))
      .toEqual({ label: "Payée le 2 oct. 2026", tone: "success" });
    expect(documentDeadline("factures", { status: "brouillon" }, { now })).toEqual({ label: "Non émise", tone: "muted" });
    expect(documentDeadline("factures", { kind: "CREDIT_NOTE", status: "émise" }, { now })).toEqual({ label: "Avoir", tone: "muted" });
  });
});
