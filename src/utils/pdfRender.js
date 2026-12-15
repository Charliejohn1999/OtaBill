// Routeur de moteur PDF.
//
// Source de vérité unique : l'aperçu de l'éditeur et le PDF final passent tous
// par le backend puis le microservice WeasyPrint (`pdf-service`). Il n'existe
// plus de chemin jsPDF actif côté client.
import {
  fetchDocumentPdfBlob,
  fetchPreviewPdfBlob,
  buildPreviewBody,
  triggerDownload,
} from "./serverPdf";
import { documentPdfFilename } from "./documentFile";

// Conservé pour compatibilité d'API (choix de debounce de l'aperçu).
export const isClassicTheme = () => false;

// Renvoie un blob PDF pour un document enregistré (liste, zip groupé).
// kind: "devis" | "factures".
export async function getDocumentPdfBlob(kind, doc) {
  return fetchDocumentPdfBlob(kind, doc.id);
}

// Télécharge le PDF d'un document enregistré (rendu serveur unique).
export async function downloadDocumentPdfRouted(kind, doc) {
  const blob = await getDocumentPdfBlob(kind, doc);
  triggerDownload(blob, documentPdfFilename(kind, doc));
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
