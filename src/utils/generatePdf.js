import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const BLUE = [66, 133, 244];
const BLUE_LIGHT = [232, 240, 254];
const TEXT = [33, 33, 33];
const MUTED = [117, 117, 117];
const BORDER = [224, 224, 224];
const WHITE = [255, 255, 255];
const BG_LIGHT = [248, 249, 250];

const _fmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
function formatCurrencyPdf(amount) {
  const n = typeof amount === "number" && isFinite(amount) ? amount : 0;
  return _fmt.format(n).replace(/[  ]/g, " ");
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("otabill_user") || "{}");
  } catch { return {}; }
}

function drawDecoCircles(doc) {
  doc.setFillColor(66, 133, 244);
  doc.circle(8, 8, 12, "F");
  doc.setFillColor(180, 210, 255);
  doc.circle(25, 18, 6, "F");
  doc.setFillColor(210, 228, 255);
  doc.circle(12, 26, 3.5, "F");

  doc.setFillColor(210, 228, 255);
  doc.circle(198, 282, 10, "F");
  doc.setFillColor(180, 210, 255);
  doc.circle(185, 290, 5, "F");
}

function drawHeader(doc, docType, docNumber) {
  drawDecoCircles(doc);

  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BLUE);
  doc.text(docType, 190, 25, { align: "right" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text(docNumber, 190, 33, { align: "right" });
}

function drawInfoBlock(doc, client, date, y) {
  const user = getUser();
  const companyName = user.company || "Entreprise";
  const userName = user.name || "Nom";
  const userEmail = user.email || "";

  const leftX = 20;
  const rightX = 115;

  let emitterLines = 3;
  if (userEmail) emitterLines++;
  if (user.phone) emitterLines++;
  if (user.address) emitterLines++;
  if (user.postalCode || user.city) emitterLines++;
  if (user.country) emitterLines++;
  if (user.siret) emitterLines++;
  if (user.vatNumber) emitterLines++;
  const boxH = Math.max(52, emitterLines * 4.5 + 22);

  doc.setFillColor(...BG_LIGHT);
  doc.roundedRect(leftX, y, 82, boxH, 2, 2, "F");
  doc.roundedRect(rightX, y, 75, boxH, 2, 2, "F");

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BLUE);
  doc.text("ÉMETTEUR", leftX + 5, y + 7);

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...TEXT);
  doc.text(companyName, leftX + 5, y + 14);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  const userAddress = user.address || "";
  let ly = y + 20;
  doc.text(userName, leftX + 5, ly); ly += 4.5;
  if (userEmail) { doc.text(userEmail, leftX + 5, ly); ly += 4.5; }
  if (user.phone) { doc.text(user.phone, leftX + 5, ly); ly += 4.5; }
  if (userAddress) {
    const addrLines = doc.splitTextToSize(userAddress, 72);
    addrLines.forEach(line => { doc.text(line, leftX + 5, ly); ly += 4; });
  }
  const cityLine = [user.postalCode, user.city].filter(Boolean).join(" ");
  if (cityLine) { doc.text(cityLine, leftX + 5, ly); ly += 4; }
  if (user.country) { doc.text(user.country, leftX + 5, ly); ly += 4; }
  if (user.siret) { doc.text("SIRET : " + user.siret, leftX + 5, ly); ly += 4; }
  if (user.vatNumber) { doc.text("TVA : " + user.vatNumber, leftX + 5, ly); ly += 4; }

  ly += 3;
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BLUE);
  doc.text("Date d'émission", leftX + 5, ly);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...TEXT);
  doc.setFontSize(8);
  doc.text(date || "—", leftX + 5, ly + 5);

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BLUE);
  doc.text("CLIENT", rightX + 5, y + 7);

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...TEXT);
  doc.text(client.name || "—", rightX + 5, y + 14);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  let ry = y + 20;
  if (client.contact) { doc.text(client.contact, rightX + 5, ry); ry += 4.5; }
  if (client.email) { doc.text(client.email, rightX + 5, ry); ry += 4.5; }
  if (client.phone) { doc.text(client.phone, rightX + 5, ry); ry += 4.5; }
  if (client.city) { doc.text(client.city, rightX + 5, ry); ry += 4.5; }

  return y + boxH + 6;
}

function drawLinesTable(doc, lines, y) {
  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    head: [["#", "Désignation et description", "Unité", "Quantité", "Prix unitaire", "Montant HT"]],
    body: lines.map((l, i) => [
      String(i + 1),
      l.description ? l.label + "\n" + l.description : l.label,
      "unité",
      String(l.qty),
      formatCurrencyPdf(l.price),
      formatCurrencyPdf(l.qty * l.price),
    ]),
    styles: {
      fontSize: 8,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
      textColor: TEXT,
      lineColor: BORDER,
      lineWidth: 0.3,
    },
    headStyles: {
      fillColor: BLUE,
      textColor: WHITE,
      fontStyle: "bold",
      fontSize: 7.5,
      cellPadding: { top: 3.5, bottom: 3.5, left: 4, right: 4 },
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 18, halign: "center" },
      3: { cellWidth: 20, halign: "center" },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: 28, halign: "right", fontStyle: "bold" },
    },
    alternateRowStyles: { fillColor: [245, 248, 255] },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 1) {
        const raw = data.cell.text.join("\n");
        const parts = raw.split("\n");
        if (parts.length > 1) {
          data.cell.styles.textColor = TEXT;
        }
      }
    },
    didDrawCell(data) {
      if (data.section === "body" && data.column.index === 1) {
        const raw = data.cell.raw;
        if (typeof raw === "string") {
          const parts = raw.split("\n");
          if (parts.length > 1) {
            const x = data.cell.x + 4;
            const baseY = data.cell.y + 4;
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(...TEXT);
            doc.text(parts[0], x, baseY + 3);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7);
            doc.setTextColor(...MUTED);
            doc.text(parts.slice(1).join("\n"), x, baseY + 7.5);
          }
        }
      }
    },
  });

  return doc.lastAutoTable.finalY;
}

function drawTotalBar(doc, total, y) {
  y += 2;
  const barX = 20;
  const barW = 170;
  const barH = 12;

  doc.setFillColor(...BLUE);
  doc.roundedRect(barX, y, barW, barH, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...WHITE);
  doc.text("Total HT", barX + 6, y + 8);
  doc.setFontSize(11);
  doc.text(formatCurrencyPdf(total), barX + barW - 6, y + 8, { align: "right" });

  y += barH + 4;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  const user = getUser();
  doc.text(user.legalMentions || "TVA non applicable, art. 293 B du CGI", 20, y);

  return y + 8;
}

function drawPaymentAndSignature(doc, payment, legal, y) {
  if (y > 230) {
    doc.addPage();
    drawDecoCircles(doc);
    y = 20;
  }

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(20, y, 190, y);
  y += 6;

  const leftX = 20;
  const rightX = 112;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...BLUE);
  doc.text("Conditions de paiement", leftX, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT);

  const user = getUser();
  const paymentText = payment || user.paymentTerms || "Paiement à réception par virement bancaire.";
  const payLines = doc.splitTextToSize(paymentText, 80);
  doc.text(payLines, leftX, y);
  let payY = y + payLines.length * 3.5 + 2;

  const bankName = user.bankName;
  const iban = user.iban;
  const bic = user.bic;

  if (bankName || iban || bic) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...BLUE);
    doc.text("RIB", leftX, payY);
    payY += 4;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...TEXT);
    if (bankName) { doc.text("Banque : " + bankName, leftX, payY); payY += 3.8; }
    if (iban) { doc.text("IBAN : " + iban, leftX, payY); payY += 3.8; }
    if (bic) { doc.text("BIC : " + bic, leftX, payY); payY += 3.8; }
  }

  const sigY = y - 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...BLUE);
  doc.text("Bon pour accord", rightX, sigY);

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightX, sigY + 3, 78, 34, 2, 2, "S");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("Signé le : ____________________", rightX + 4, sigY + 11);
  doc.text("À : ____________________________", rightX + 4, sigY + 19);

  if (legal) {
    const footerY = Math.max(payY, sigY + 42) + 4;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    const legalLines = doc.splitTextToSize(legal, 170);
    doc.text(legalLines, 20, footerY);
  }

  return Math.max(payY, sigY + 40) + 12;
}

function drawPageFooter(doc) {
  const user = getUser();
  const company = user.company || "OtaBill";
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(
      company + " — Document généré automatiquement",
      105, 289,
      { align: "center" }
    );
    if (pageCount > 1) {
      doc.text("Page " + i + " / " + pageCount, 190, 289, { align: "right" });
    }
  }
}

function buildDevisDoc({ docId, date, client, lines, total, payment, legal }) {
  const doc = new jsPDF();
  drawHeader(doc, "Devis", docId);
  let y = drawInfoBlock(doc, client || {}, date, 42);
  y = drawLinesTable(doc, lines, y);
  y = drawTotalBar(doc, total, y);
  y = drawPaymentAndSignature(doc, payment, legal, y);
  drawPageFooter(doc);
  return doc;
}

function buildFactureDoc({ docId, date, client, amount, status, fromDevis, lines, payment, legal }) {
  const doc = new jsPDF();
  drawHeader(doc, "Facture", docId);
  let y = drawInfoBlock(doc, client || {}, date, 42);

  if (lines && lines.length > 0) {
    y = drawLinesTable(doc, lines, y);
  }

  const total = lines && lines.length > 0
    ? lines.reduce((s, l) => s + l.qty * l.price, 0)
    : amount;

  y = drawTotalBar(doc, total, y);

  if (fromDevis || status) {
    if (y > 250) { doc.addPage(); drawDecoCircles(doc); y = 20; }
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    if (fromDevis) { doc.text("Devis d'origine : " + fromDevis, 20, y); y += 4.5; }
    doc.text("Statut : " + (status === "payé" ? "Réglée" : "À régler"), 20, y); y += 4.5;
    y += 2;
  }

  y = drawPaymentAndSignature(doc, payment || "Paiement à réception par virement bancaire.", legal, y);
  drawPageFooter(doc);
  return doc;
}

export function generateDevisPdf(params) {
  buildDevisDoc(params).save(params.docId + ".pdf");
}

export function generateFacturePdf(params) {
  buildFactureDoc(params).save(params.docId + ".pdf");
}

export function previewDevisPdf(params) {
  const doc = buildDevisDoc(params);
  return URL.createObjectURL(doc.output("blob"));
}

export function previewFacturePdf(params) {
  const doc = buildFactureDoc(params);
  return URL.createObjectURL(doc.output("blob"));
}
