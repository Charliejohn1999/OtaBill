// Routeur de moteur PDF.
//
// Le thème « épuré » (app) restitue l'ANCIEN design via le moteur jsPDF
// (`generatePdf.js`) — pixel-identique à l'historique. Le thème « default »
// utilise le nouveau rendu serveur WeasyPrint (`pdf-service`).
//
// Ce module choisit le bon moteur pour : téléchargement (listes), zip groupé,
// et aperçu de l'éditeur.
import { today } from "./index";
import { getCachedDocumentSettings } from "./documentSettings";
import {
  fetchDocumentPdfBlob,
  fetchPreviewPdfBlob,
  buildPreviewBody,
  triggerDownload,
} from "./serverPdf";
import { getDevisPdfBlob, getFacturePdfBlob } from "./generatePdf";

// Le thème « épuré » route vers l'ancien moteur jsPDF.
export const isClassicTheme = (theme) => theme === "epure";

function docTheme(doc) {
  return doc?.pdfSettings?.pdfTheme || getCachedDocumentSettings()?.pdfTheme || "default";
}

// Force le rendu jsPDF « default » (= ancien design classique), quel que soit
// le thème stocké : le thème « épuré » de l'app == ancien design par défaut.
function classicPdfSettings(pdfSettings) {
  return { ...(pdfSettings || {}), pdfTheme: "default" };
}

const FALLBACK_CLIENT = { name: "—", contact: "", email: "", phone: "", city: "" };

function classicDevisParams(doc, client) {
  return {
    docId: doc.number,
    date: doc.date || today(),
    client: client || FALLBACK_CLIENT,
    lines: doc.lines || [],
    total: doc.amount,
    payment: doc.payment,
    legal: doc.legal,
    pdfSettings: classicPdfSettings(doc.pdfSettings),
    subtitle: doc.showSubtitle ? doc.subtitle : null,
  };
}

function classicFactureParams(doc, client) {
  return {
    docId: doc.number,
    date: doc.date || today(),
    client: client || FALLBACK_CLIENT,
    amount: doc.amount,
    status: doc.status,
    fromDevis: doc.fromDevisNumber || "",
    dueDate: doc.dueDate || "",
    lines: doc.lines || [],
    payment: doc.payment,
    legal: doc.legal,
    pdfSettings: classicPdfSettings(doc.pdfSettings),
    subtitle: doc.showSubtitle ? doc.subtitle : null,
  };
}

function classicBlob(kind, doc, client) {
  return kind === "devis"
    ? getDevisPdfBlob(classicDevisParams(doc, client))
    : getFacturePdfBlob(classicFactureParams(doc, client));
}

// Renvoie un blob PDF pour un document de liste (utilisé par le zip groupé).
// kind: "devis" | "factures".
export async function getDocumentPdfBlob(kind, doc, client) {
  if (isClassicTheme(docTheme(doc))) return classicBlob(kind, doc, client);
  return fetchDocumentPdfBlob(kind, doc.id);
}

// Télécharge le PDF d'un document enregistré (liste), moteur selon son thème.
export async function downloadDocumentPdfRouted(kind, doc, client) {
  const blob = await getDocumentPdfBlob(kind, doc, client);
  triggerDownload(blob, `${doc.number || "document"}.pdf`);
}

// Aperçu de l'éditeur (état non enregistré) -> Blob PDF, moteur selon le thème
// courant des réglages PDF. type: "devis" | "facture".
export async function renderPreviewBlob(type, params, { signal } = {}) {
  if (isClassicTheme(params?.pdfSettings?.pdfTheme)) {
    const fn = type === "devis" ? getDevisPdfBlob : getFacturePdfBlob;
    return fn({ ...params, pdfSettings: classicPdfSettings(params.pdfSettings) });
  }
  const kind = type === "devis" ? "devis" : "factures";
  return fetchPreviewPdfBlob(kind, buildPreviewBody(type, params), { signal });
}

// Variante renvoyant une object URL (pour l'aperçu plein écran en iframe).
export async function renderPreviewUrl(type, params, { signal } = {}) {
  const blob = await renderPreviewBlob(type, params, { signal });
  return URL.createObjectURL(blob);
}
