// Nom du fichier PDF d'un document, le même partout où il sort : téléchargement,
// page publique, pièce jointe d'un e-mail. Le type du document puis son numéro
// (« Facture F-2026-0042.pdf »), jamais un identifiant technique (audit de
// décembre 2026, PDF-05).
export type DocumentFileInput = {
  docType: "devis" | "facture";
  kind?: string | null;
  number?: string | null;
};

export function documentFileLabel(doc: DocumentFileInput): string {
  if (doc.docType === "devis") return "Devis";
  return doc.kind === "CREDIT_NOTE" ? "Avoir" : "Facture";
}

export function documentPdfFilename(doc: DocumentFileInput): string {
  // Le numéro part dans un en-tête HTTP et sur le disque du destinataire :
  // seuls lettres, chiffres, point, tiret et soulignement y restent.
  const number = String(doc.number ?? "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${documentFileLabel(doc)} ${number || "brouillon"}.pdf`;
}

// En-tête Content-Disposition d'un PDF affiché dans le navigateur : le nom
// sert quand l'utilisateur l'enregistre depuis la visionneuse.
export function inlinePdfDisposition(doc: DocumentFileInput): string {
  return `inline; filename="${documentPdfFilename(doc)}"`;
}
