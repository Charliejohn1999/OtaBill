import JSZip from "jszip";
import { fetchDocumentPdfBlob } from "./serverPdf";

// kind: "devis" | "factures" (correspond aux préfixes de route /api/<kind>/:id/pdf)
export async function downloadBulkPdf(docs, _clients, kind) {
  const apiKind = kind === "devis" ? "devis" : "factures";
  const zip = new JSZip();

  for (const doc of docs) {
    const blob = await fetchDocumentPdfBlob(apiKind, doc.id);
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
