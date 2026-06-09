import JSZip from "jszip";
import { getDevisPdfBlob, getFacturePdfBlob } from "./generatePdf";
import { today } from "./index";
import { isInvoicePaid } from "./invoiceActions";

function buildDevisParams(d, client) {
  return {
    docId: d.number,
    date: d.date || today(),
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    lines: d.lines || [],
    total: d.amount,
    payment: d.payment,
    legal: d.legal,
    pdfSettings: d.pdfSettings,
  };
}

function buildFactureParams(f, client) {
  return {
    docId: f.number,
    date: f.date || today(),
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    amount: f.amount,
    status: isInvoicePaid(f) ? "payé" : "envoyée",
    fromDevis: f.fromDevisNumber || "",
    lines: f.lines || [],
    payment: f.payment,
    legal: f.legal,
    pdfSettings: f.pdfSettings,
  };
}

export async function downloadBulkPdf(docs, clients, kind) {
  const zip = new JSZip();
  const getClient = (clientId) => clients.find(c => c.id === clientId) || null;

  for (const doc of docs) {
    const client = getClient(doc.clientId);
    const blob = kind === "devis"
      ? await getDevisPdfBlob(buildDevisParams(doc, client))
      : await getFacturePdfBlob(buildFactureParams(doc, client));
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
