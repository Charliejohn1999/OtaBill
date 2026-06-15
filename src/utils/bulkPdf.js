import JSZip from "jszip";
import { getDocumentPdfBlob } from "./pdfRender";

// kind: "devis" | "factures". Le moteur (jsPDF ancien / WeasyPrint) est choisi
// par document selon son thème.
export async function downloadBulkPdf(docs, clients, kind) {
  const apiKind = kind === "devis" ? "devis" : "factures";
  const getClient = (clientId) => clients.find((c) => c.id === clientId) || null;
  const zip = new JSZip();

  for (const doc of docs) {
    const blob = await getDocumentPdfBlob(apiKind, doc, getClient(doc.clientId));
    zip.file(doc.number + ".pdf", blob);
  }

  const now = new Date();
  const dateStr = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `otabill-documents-${dateStr}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
