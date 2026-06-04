import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const ACCENT = [91, 87, 224];
const ACCENT_SOFT = [236, 236, 251];
const TEXT = [27, 26, 24];
const MUTED = [110, 106, 99];
const BORDER = [232, 230, 225];
const WHITE = [255, 255, 255];

const eur = (n) => (typeof n === "number" && !isNaN(n) ? n : 0).toLocaleString("fr-FR") + " €";

function drawHeader(doc, docType, docNumber, date) {
  doc.setFillColor(...ACCENT);
  doc.roundedRect(20, 15, 36, 14, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...WHITE);
  doc.text("OtaBill", 38, 24, { align: "center" });

  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Otarie Studio · EI", 20, 35);
  doc.text("charles@otarie.studio", 20, 40);

  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...TEXT);
  doc.text(docType, 190, 20, { align: "right" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...ACCENT);
  doc.text(docNumber, 190, 28, { align: "right" });

  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Date : " + date, 190, 34, { align: "right" });

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(20, 46, 190, 46);
}

function drawClientBlock(doc, client, y) {
  doc.setFillColor(250, 250, 248);
  doc.roundedRect(20, y, 170, 30, 2, 2, "F");
  doc.setDrawColor(...BORDER);
  doc.roundedRect(20, y, 170, 30, 2, 2, "S");

  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("DESTINATAIRE", 26, y + 7);

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...TEXT);
  doc.text(client.name, 26, y + 14);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  const info = [client.contact, client.email, client.phone, client.city].filter(Boolean).join("  ·  ");
  doc.text(info, 26, y + 21);

  return y + 38;
}

function drawLinesTable(doc, lines, y) {
  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    head: [["Prestation", "Unité", "Qté", "P.U. HT", "Total HT"]],
    body: lines.map(l => [
      l.label,
      l.unit || "—",
      String(l.qty),
      eur(l.price),
      eur(l.qty * l.price),
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: { top: 4, bottom: 4, left: 5, right: 5 },
      textColor: TEXT,
      lineColor: BORDER,
      lineWidth: 0.3,
    },
    headStyles: {
      fillColor: [250, 250, 248],
      textColor: MUTED,
      fontStyle: "bold",
      fontSize: 7,
    },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { cellWidth: 22, halign: "center" },
      2: { cellWidth: 16, halign: "center" },
      3: { cellWidth: 28, halign: "right", font: "helvetica" },
      4: { cellWidth: 30, halign: "right", fontStyle: "bold" },
    },
    alternateRowStyles: { fillColor: [252, 252, 250] },
    didParseCell(data) {
      if (data.section === "body" && data.column.index >= 3) {
        data.cell.styles.font = "helvetica";
      }
    },
  });

  return doc.previousAutoTable.finalY;
}

function drawOptionsSection(doc, options, y) {
  if (!options || options.length === 0) return y;

  y += 4;
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...MUTED);
  doc.text("OPTIONS SÉLECTIONNÉES", 20, y);
  y += 5;

  options.forEach((o) => {
    doc.setFillColor(...ACCENT_SOFT);
    doc.roundedRect(20, y - 3, 170, 9, 1.5, 1.5, "F");
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...ACCENT);
    doc.text("+ " + o.label, 25, y + 2.5);
    doc.setFont("helvetica", "bold");
    doc.text(eur(o.price), 185, y + 2.5, { align: "right" });
    y += 12;
  });

  return y;
}

function drawTotals(doc, base, optTotal, total, y) {
  y += 4;
  const x = 120;
  const w = 70;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(x, y, x + w, y);

  y += 7;
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Sous-total prestations", x, y);
  doc.setTextColor(...TEXT);
  doc.text(eur(base), x + w, y, { align: "right" });

  if (optTotal > 0) {
    y += 7;
    doc.setTextColor(...MUTED);
    doc.text("Options", x, y);
    doc.setTextColor(...TEXT);
    doc.text("+ " + eur(optTotal), x + w, y, { align: "right" });
  }

  y += 4;
  doc.setDrawColor(...BORDER);
  doc.line(x, y, x + w, y);

  y += 3;
  doc.setFillColor(...ACCENT);
  doc.roundedRect(x - 2, y, w + 4, 14, 2, 2, "F");
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...WHITE);
  doc.text("Total HT", x + 3, y + 9.5);
  doc.setFontSize(12);
  doc.text(eur(total), x + w, y + 9.5, { align: "right" });

  return y + 22;
}

function drawFooterInfo(doc, payment, legal, y) {
  if (y > 250) {
    doc.addPage();
    y = 20;
  }

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(20, y, 190, y);
  y += 7;

  if (payment) {
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...MUTED);
    doc.text("CONDITIONS DE PAIEMENT", 20, y);
    y += 5;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT);
    doc.text(payment, 20, y);
    y += 8;
  }

  if (legal) {
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...MUTED);
    doc.text("MENTIONS LÉGALES", 20, y);
    y += 5;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT);
    doc.text(legal, 20, y);
    y += 8;
  }

  return y;
}

function drawPageFooter(doc) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(
      "OtaBill — Otarie Studio · EI — Document généré automatiquement",
      105, 287,
      { align: "center" }
    );
    if (pageCount > 1) {
      doc.text("Page " + i + " / " + pageCount, 190, 287, { align: "right" });
    }
  }
}

export function generateDevisPdf({ docId, date, client, template, lines, selectedOptions, base, optTotal, total }) {
  const doc = new jsPDF();

  drawHeader(doc, "DEVIS", docId, date);
  let y = drawClientBlock(doc, client, 52);
  y = drawLinesTable(doc, lines, y);

  const opts = (template.options || []).filter((_, i) => (selectedOptions || []).includes(i));
  y = drawOptionsSection(doc, opts, y);
  y = drawTotals(doc, base, optTotal, total, y);
  y = drawFooterInfo(doc, template.payment, template.legal, y);

  drawPageFooter(doc);
  doc.save(docId + ".pdf");
}

export function generateFacturePdf({ docId, date, client, amount, status, fromDevis, lines, template }) {
  const doc = new jsPDF();

  drawHeader(doc, "FACTURE", docId, date);
  let y = drawClientBlock(doc, client, 52);

  if (lines && lines.length > 0) {
    y = drawLinesTable(doc, lines, y);
  }

  const hasLines = lines && lines.length > 0;
  const base = hasLines ? lines.reduce((s, l) => s + l.qty * l.price, 0) : amount;

  y = drawTotals(doc, base, 0, amount, y);

  const infos = [];
  if (fromDevis) infos.push("Devis d'origine : " + fromDevis);
  infos.push("Statut : " + (status === "payé" ? "Réglée" : "À régler"));
  if (status === "payé") infos.push("Échéance : Réglée");
  else infos.push("Échéance : À réception");

  if (y > 250) { doc.addPage(); y = 20; }
  doc.setDrawColor(...BORDER);
  doc.line(20, y, 190, y);
  y += 7;

  infos.forEach(info => {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(info, 20, y);
    y += 5;
  });
  y += 3;

  const payment = template?.payment || "Paiement à réception par virement.";
  const legal = template?.legal || "TVA non applicable, art. 293 B du CGI.";
  y = drawFooterInfo(doc, payment, legal, y);

  drawPageFooter(doc);
  doc.save(docId + ".pdf");
}
