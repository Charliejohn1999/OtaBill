import { describe, expect, it } from "vitest";
import { devisExpiry, documentDeadline, formatListDate, parseDocumentDate } from "./documentDeadline";

const now = new Date("2026-10-08T13:30:00.000Z"); // 8 oct. 2026, 15 h 30 en Suisse

describe("list dates", () => {
  it("reads every date format found in documents and prints a single one", () => {
    expect(formatListDate("2026-10-01")).toBe("1 oct. 2026");
    expect(formatListDate("01 oct. 2026")).toBe("1 oct. 2026");
    expect(formatListDate("08 févr. 2026")).toBe("8 févr. 2026");
    expect(formatListDate("08 fév. 2026")).toBe("8 févr. 2026");
    expect(formatListDate("12/03/2026")).toBe("12 mars 2026");
    expect(formatListDate("")).toBe("—");
    // Un instant est lu en heure suisse : 23 h 30 le 6 en Suisse, puis 0 h 30 le 7.
    expect(formatListDate(new Date("2026-10-06T21:30:00.000Z"))).toBe("6 oct. 2026");
    expect(formatListDate(new Date("2026-10-06T22:30:00.000Z"))).toBe("7 oct. 2026");
    expect(parseDocumentDate("pas une date")).toBeNull();
  });
});

describe("quote deadline", () => {
  it("uses the last valid day computed by the server", () => {
    expect(devisExpiry({ date: "2026-10-01", validityMode: "ONE_WEEK", validUntil: "2026-10-15" })).toEqual(new Date(2026, 9, 15));
  });

  it("falls back to the same rule for a quote not saved yet: quote date plus the validity delay", () => {
    expect(devisExpiry({ date: "2026-10-01", validityMode: "ONE_WEEK" })).toEqual(new Date(2026, 9, 8));
    expect(devisExpiry({ date: "2026-01-31", validityMode: "ONE_MONTH" })).toEqual(new Date(2026, 1, 28));
    expect(devisExpiry({ date: "2026-10-01", validityMode: "CUSTOM", validityDate: "2026-12-24T00:00:00.000Z" })).toEqual(new Date(2026, 11, 24));
    // « À réception » : valable jusqu'au lendemain, comme sur la page du client.
    expect(devisExpiry({ date: "2026-10-01", validityMode: "RECEPTION" })).toEqual(new Date(2026, 9, 2));
  });

  it("says how long a sent quote stays valid", () => {
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-01", validityMode: "ONE_MONTH" }, { now }))
      .toEqual({ label: "Expire dans 24 jours", tone: "neutral" });
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-03", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Expire dans 2 jours", tone: "warning" });
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-01", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Expire aujourd'hui", tone: "warning" });
    expect(documentDeadline("devis", { status: "envoyé", date: "2026-10-05", validityMode: "RECEPTION", validUntil: "2026-10-06" }, { now }))
      .toEqual({ label: "Expiré depuis 2 jours", tone: "danger" });
  });

  it("does not count down a draft: its validity starts when it is sent", () => {
    expect(documentDeadline("devis", { status: "brouillon", date: "2026-09-30", validityMode: "ONE_WEEK" }, { now }))
      .toEqual({ label: "Non envoyé", tone: "muted" });
  });

  it("tells whether an accepted quote is invoiced", () => {
    const devis = { id: "d1", status: "accepté", date: "2026-10-01" };
    expect(documentDeadline("devis", devis, { now })).toEqual({ label: "À facturer", tone: "warning" });
    expect(documentDeadline("devis", devis, { now, factures: [{ fromDevis: "d1", number: "F-2026-0004" }] }))
      .toEqual({ label: "Facturé F-2026-0004", tone: "success" });
    // La facture créée depuis le devis n'a pas de numéro tant qu'elle n'est pas émise.
    expect(documentDeadline("devis", devis, { now, factures: [{ fromDevis: "d1", number: "" }] }))
      .toEqual({ label: "Facture en brouillon", tone: "warning" });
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

  it("reads a due instant as its Swiss day, whatever the browser time zone", () => {
    // Fin de journée suisse du 8 octobre : échue aujourd'hui, pas demain.
    expect(documentDeadline("factures", { status: "émise", dueDate: "2026-10-08T21:59:59.999Z" }, { now }))
      .toEqual({ label: "Échue aujourd'hui", tone: "warning" });
    expect(documentDeadline("factures", { status: "envoyée", dueDate: "2026-10-07T21:59:59.999Z" }, { now }))
      .toEqual({ label: "En retard de 1 jour", tone: "danger" });
  });

  it("keeps « à réception » as a label until the invoice is late", () => {
    expect(documentDeadline("factures", { status: "émise", dueMode: "RECEPTION", dueDate: "2026-10-08T21:59:59.999Z" }, { now }))
      .toEqual({ label: "À réception", tone: "neutral" });
    expect(documentDeadline("factures", { status: "envoyée", dueMode: "RECEPTION", dueDate: "2026-10-05T21:59:59.999Z" }, { now }))
      .toEqual({ label: "En retard de 3 jours", tone: "danger" });
  });

  it("covers paid, draft and credit notes", () => {
    expect(documentDeadline("factures", { status: "payée", paidAt: "2026-10-02T09:00:00.000Z" }, { now }))
      .toEqual({ label: "Payée le 2 oct. 2026", tone: "success" });
    expect(documentDeadline("factures", { status: "brouillon" }, { now })).toEqual({ label: "Non émise", tone: "muted" });
    expect(documentDeadline("factures", { kind: "CREDIT_NOTE", status: "émise" }, { now })).toEqual({ label: "Avoir", tone: "muted" });
  });
});
