// Récupération des PDF rendus côté serveur (microservice WeasyPrint).
// Source de vérité unique pour le PDF officiel et l'aperçu live :
// GET /api/devis/:id/pdf, GET /api/factures/:id/pdf et POST /preview-pdf.

import { documentPdfFilename } from "./documentFile";
import { discardBody, fetchWithTimeout, timeoutMessage } from "./fetchWithTimeout";

const API = import.meta.env.VITE_API_URL || "/api";

// kind: "devis" | "factures"
export async function fetchDocumentPdfBlob(kind, id, { theme } = {}) {
  if (!id) throw new Error("Document non enregistré : impossible de générer le PDF.");
  const qs = theme ? `?theme=${encodeURIComponent(theme)}` : "";
  return fetchWithTimeout(`${API}/${kind}/${id}/pdf${qs}`, { credentials: "include" }, { handle: readPdfResponse });
}

// Lit la réponse d'un rendu : le PDF, ou le message d'erreur du serveur.
async function readPdfResponse(res) {
  if (res.status === 401) {
    await discardBody(res);
    throw new Error("Session expirée.");
  }
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      message = data.error || data.message || message;
    } catch {
      /* corps non JSON */
    }
    throw new Error(message);
  }
  return res.blob();
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// doc: objet mappé avec { id, number }
export async function downloadDocumentPdf(kind, doc, { theme } = {}) {
  const blob = await fetchDocumentPdfBlob(kind, doc.id, { theme });
  triggerDownload(blob, documentPdfFilename(kind, doc));
}

// Réglages par-document transmis à l'aperçu (le reste vient des réglages enregistrés).
const PREVIEW_SETTING_KEYS = [
  "vatMention", "showVatMention", "approvalMention", "showApprovalMention",
  "showEmail", "showPhone", "showAddress", "showSiret", "showVatNumber",
  "showLogo", "logoImage", "showFooter", "footerText", "showDocumentTitle",
  "showIbanOnQuotes", "showIbanOnInvoices", "showBicOnQuotes", "showBicOnInvoices",
  "primaryColor", "showDecorations", "showColumnNumber", "termsAndConditions", "mediatorMention",
  "showCompanyInfo", "showClientInfo", "showPaymentTerms",
];

// Convertit l'état courant de l'éditeur (pdfParams) en corps d'aperçu serveur.
export function buildPreviewBody(type, params = {}) {
  const s = params.pdfSettings || {};
  const settings = {};
  for (const key of PREVIEW_SETTING_KEYS) {
    if (s[key] !== undefined) settings[key] = s[key];
  }

  const body = {
    number: params.docId && params.docId !== "APERÇU" ? params.docId : "",
    currency: params.currency || null,
    date: params.date || null,
    payment: params.payment || null,
    legal: params.legal || null,
    subtitle: params.subtitle || null,
    showSubtitle: params.showSubtitle !== undefined ? Boolean(params.showSubtitle) : Boolean(params.subtitle),
    amount: Number(params.total ?? params.amount ?? 0),
    theme: s.pdfTheme || undefined,
    client: {
      name: params.client?.name || "",
      contact: params.client?.contact || null,
      email: params.client?.email || null,
      phone: params.client?.phone || null,
      address: params.client?.address || params.client?.addressLine1 || null,
      postalCode: params.client?.postalCode || null,
      city: params.client?.city || null,
      country: params.client?.country || null,
      siret: params.client?.siret || null,
      vatNumber: params.client?.vatNumber || null,
    },
    lines: (params.lines || []).map((l) => ({
      label: l.label || "",
      description: l.description || null,
      quantity: Number(l.qty ?? l.quantity ?? 0),
      unitPrice: Number(l.price ?? l.unitPrice ?? 0),
      unit: l.unit || null,
      vatRateCode: l.vatRateCode || null,
    })),
    settings,
  };

  if (type === "facture") {
    body.sourceQuote = params.fromDevis || null;
    if (params.dueDate) body.dueDate = params.dueDate;
    if (params.due) body.due = params.due;
  } else {
    body.validityMode = params.validityMode || null;
    body.validityDate = params.validityDate || null;
    body.clientReference = params.clientReference || null;
  }
  return body;
}

// kind: "devis" | "factures". Rend l'aperçu de l'état courant (non enregistré).
export async function fetchPreviewPdfBlob(kind, body, { signal } = {}) {
  // Un aperçu ne crée rien : son délai dépassé se lit comme celui d'une lecture.
  try {
    return await fetchWithTimeout(`${API}/${kind}/preview-pdf`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal,
    }, { handle: readPdfResponse });
  } catch (error) {
    if (error?.code === "TIMEOUT") error.message = timeoutMessage("GET");
    throw error;
  }
}

// Helper combiné pour l'aperçu plein écran (modale) : renvoie une object URL.
export async function fetchPreviewPdfUrl(type, params) {
  const kind = type === "devis" ? "devis" : "factures";
  const blob = await fetchPreviewPdfBlob(kind, buildPreviewBody(type, params));
  return URL.createObjectURL(blob);
}
