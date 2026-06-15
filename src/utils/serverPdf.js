// Récupération des PDF rendus côté serveur (microservice WeasyPrint).
// Source de vérité pour le PDF « officiel » d'un devis/facture enregistré :
// GET /api/devis/:id/pdf et GET /api/factures/:id/pdf.
// La prévisualisation live de l'éditeur reste en jsPDF (état non enregistré).
import { getToken } from "./api";

const API = import.meta.env.VITE_API_URL || "/api";

// kind: "devis" | "factures"
export async function fetchDocumentPdfBlob(kind, id, { theme } = {}) {
  if (!id) throw new Error("Document non enregistré : impossible de générer le PDF.");
  const token = getToken();
  const qs = theme ? `?theme=${encodeURIComponent(theme)}` : "";
  const res = await fetch(`${API}/${kind}/${id}/pdf${qs}`, {
    headers: token ? { Authorization: "Bearer " + token } : {},
  });

  if (res.status === 401) throw new Error("Session expirée.");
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

function triggerDownload(blob, filename) {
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
  triggerDownload(blob, `${doc.number || "document"}.pdf`);
}
