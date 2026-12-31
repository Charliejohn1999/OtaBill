// Nom du fichier PDF d'un document, le même que côté serveur
// (backend/src/domain/documentFile.ts) : le type puis le numéro,
// « Facture F-2026-0042.pdf ». Une facture en brouillon n'a pas de numéro.
// kind : "devis", "facture" ou "factures" (nom de la ressource d'API).
export function documentFileLabel(kind, doc) {
  if (kind === "devis") return "Devis";
  return doc?.kind === "CREDIT_NOTE" ? "Avoir" : "Facture";
}

export function documentPdfFilename(kind, doc, { rank } = {}) {
  const number = String(doc?.number ?? "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  // Dans une archive, plusieurs brouillons sans numéro prennent un rang.
  const name = number || (rank ? `brouillon ${rank}` : "brouillon");
  return `${documentFileLabel(kind, doc)} ${name}.pdf`;
}
