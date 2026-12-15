import { getDocumentPdfBlob } from "./pdfRender";
import { documentPdfFilename } from "./documentFile";

// kind: "devis" | "factures". Tous les documents passent par le rendu serveur.
export async function downloadBulkPdf(docs, _clients, kind) {
  const apiKind = kind === "devis" ? "devis" : "factures";
  // JSZip (~95 Ko) ne sert qu'à l'export groupé : chargé à la demande.
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();

  // Une facture en brouillon n'a pas encore de numéro : son PDF de travail
  // est nommé à part, avec un rang pour ne pas écraser le précédent.
  let drafts = 0;
  for (const doc of docs) {
    const blob = await getDocumentPdfBlob(apiKind, doc);
    zip.file(documentPdfFilename(apiKind, doc, { rank: doc.number ? undefined : ++drafts }), blob);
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
