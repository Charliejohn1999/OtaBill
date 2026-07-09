// Routeur de moteur PDF.
//
// Depuis l'uniformisation des modèles, TOUS les thèmes (« default » bleu,
// « épuré » navy) passent par le rendu serveur WeasyPrint (`pdf-service`) :
// l'aperçu de l'éditeur et le PDF final sont produits par le même moteur, à
// partir des mêmes données normalisées et des mêmes options documentaires.
// Le moteur jsPDF (`generatePdf.js`) est conservé pour compatibilité mais
// n'est plus branché ici — le thème n'est plus qu'une couche de présentation.
import {
  fetchDocumentPdfBlob,
  fetchPreviewPdfBlob,
  buildPreviewBody,
  triggerDownload,
} from "./serverPdf";

// Conservé pour compatibilité d'API (débounce de l'aperçu). Plus de chemin
// jsPDF : tous les thèmes sont rendus côté serveur.
export const isClassicTheme = () => false;

// Renvoie un blob PDF pour un document enregistré (liste, zip groupé).
// kind: "devis" | "factures".
export async function getDocumentPdfBlob(kind, doc) {
  return fetchDocumentPdfBlob(kind, doc.id);
}

// Télécharge le PDF d'un document enregistré (rendu serveur, thème inclus).
export async function downloadDocumentPdfRouted(kind, doc) {
  const blob = await getDocumentPdfBlob(kind, doc);
  triggerDownload(blob, `${doc.number || "document"}.pdf`);
}

// Aperçu de l'éditeur (état non enregistré) -> Blob PDF, rendu serveur.
// type: "devis" | "facture".
export async function renderPreviewBlob(type, params, { signal } = {}) {
  const kind = type === "devis" ? "devis" : "factures";
  return fetchPreviewPdfBlob(kind, buildPreviewBody(type, params), { signal });
}

// Variante renvoyant une object URL (aperçu plein écran en iframe).
export async function renderPreviewUrl(type, params, { signal } = {}) {
  const blob = await renderPreviewBlob(type, params, { signal });
  return URL.createObjectURL(blob);
}
