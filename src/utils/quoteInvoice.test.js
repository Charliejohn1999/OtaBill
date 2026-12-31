import { describe, expect, it } from "vitest";
import { isQuoteInvoiced, linkInvoices, quoteInvoice, unlinkInvoices } from "./quoteInvoice";

// FE-01 (audit de décembre 2026) : « déjà facturé » ne dépend plus des seules
// factures chargées à l'écran.

const quote = { id: "devis-1", number: "D-2026-0001", status: "accepté" };

describe("invoice born from a quote", () => {
  it("uses the link given by the server when the invoice is not loaded", () => {
    const linked = { ...quote, invoice: { id: "facture-9", number: "F-2026-0009", status: "émise" } };
    expect(isQuoteInvoiced(quote, [])).toBe(false);
    expect(isQuoteInvoiced(linked, [])).toBe(true);
    expect(quoteInvoice(linked, []).number).toBe("F-2026-0009");
  });

  it("prefers the loaded invoice, which is fresher than the link", () => {
    const linked = { ...quote, invoice: { id: "facture-9", number: null, status: "brouillon" } };
    const loaded = { id: "facture-9", number: "F-2026-0009", status: "émise", fromDevis: "devis-1", amount: 1200 };
    expect(quoteInvoice(linked, [loaded])).toBe(loaded);
    expect(quoteInvoice({ id: "devis-2" }, [loaded])).toBe(null);
    expect(quoteInvoice(null, [loaded])).toBe(null);
  });

  it("links a quote when its invoice is created and unlinks it when the invoice is deleted", () => {
    const other = { id: "devis-2", number: "D-2026-0002", status: "accepté", invoice: null };
    const created = { id: "facture-3", number: null, status: "brouillon", fromDevis: "devis-1" };
    const linked = linkInvoices([quote, other], [created, { id: "facture-4", fromDevis: null }]);
    expect(linked[0].invoice).toEqual({ id: "facture-3", number: null, status: "brouillon" });
    expect(linked[1]).toBe(other);
    // Rien à lier : la liste n'est pas recopiée.
    const untouched = [quote, other];
    expect(linkInvoices(untouched, [{ id: "facture-4", fromDevis: null }])).toBe(untouched);

    const unlinked = unlinkInvoices(linked, ["facture-3"]);
    expect(unlinked[0].invoice).toBe(null);
    expect(isQuoteInvoiced(unlinked[0], [])).toBe(false);
    expect(unlinked[1]).toBe(other);
  });
});
