// Facture née d'un devis (audit de décembre 2026, FE-01). Les listes ne
// chargent qu'une partie des documents : « déjà facturé » ne peut pas dépendre
// des seules factures chargées. Le serveur joint à chaque devis sa facture
// (`invoice`) ; une facture chargée, plus complète et plus fraîche, passe avant.

export function quoteInvoice(quote, factures = []) {
  if (!quote?.id) return null;
  return factures.find((f) => f.fromDevis === quote.id) || quote.invoice || null;
}

export function isQuoteInvoiced(quote, factures = []) {
  return Boolean(quoteInvoice(quote, factures));
}

// Après création, mise à jour ou émission d'une facture issue d'un devis :
// le devis chargé reprend le lien, comme s'il venait d'être relu.
export function linkInvoices(quotes, invoices) {
  const byQuote = new Map(invoices.filter((f) => f?.fromDevis).map((f) => [f.fromDevis, f]));
  if (!byQuote.size) return quotes;
  return quotes.map((quote) => {
    const invoice = byQuote.get(quote.id);
    return invoice ? { ...quote, invoice: { id: invoice.id, number: invoice.number || null, status: invoice.status } } : quote;
  });
}

// Après suppression de factures : leurs devis redeviennent « à facturer ».
export function unlinkInvoices(quotes, invoiceIds) {
  const ids = new Set(invoiceIds);
  return quotes.map((quote) => (quote.invoice && ids.has(quote.invoice.id) ? { ...quote, invoice: null } : quote));
}
