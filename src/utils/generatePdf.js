import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getCachedDocumentSettings, normalizeDocumentSettings } from "./documentSettings";

let BLUE = [66, 133, 244];
let BLUE_LIGHT = [232, 240, 254];
let ACTIVE_FONT = "helvetica";
let ACTIVE_TABLE_STYLE = "striped";
let ACTIVE_FOOTER_STYLE = "discreet";
let ACTIVE_THEME = "modern";
const TEXT = [33, 33, 33];
const MUTED = [117, 117, 117];
const BORDER = [224, 224, 224];
const WHITE = [255, 255, 255];
const BG_LIGHT = [248, 249, 250];
const PAGE_BOTTOM = 276;

const _fmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function hexToRgb(hex, fallback = [66, 133, 244]) {
  const value = String(hex || "").trim();
  const match = value.match(/^#([0-9a-f]{6})$/i);
  if (!match) return fallback;
  const int = parseInt(match[1], 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function mixWithWhite(rgb, amount = 0.86) {
  return rgb.map(channel => Math.round(channel + (255 - channel) * amount));
}

function applyDesignSettings(settings) {
  BLUE = hexToRgb(settings.primaryColor);
  BLUE_LIGHT = mixWithWhite(BLUE, settings.pdfTheme === "premium" ? 0.9 : 0.86);
  ACTIVE_FONT = settings.pdfTypography === "serif" ? "times" : settings.pdfTypography === "mono" ? "courier" : "helvetica";
  ACTIVE_TABLE_STYLE = settings.tableStyle || "striped";
  ACTIVE_FOOTER_STYLE = settings.footerStyle || "discreet";
  ACTIVE_THEME = settings.pdfTheme || "modern";
}

function toNumber(value) {
  if (typeof value === "string") {
    const normalized = value.trim().replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyPdf(amount) {
  return _fmt.format(toNumber(amount)).replace(/[\u00a0\u202f]/g, " ");
}

function cleanText(value) {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  if (!text || text === "undefined" || text === "null" || text === "NaN") return "";
  return text;
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("otabill_user") || "{}");
  } catch {
    return {};
  }
}

function getSettings() {
  return getCachedDocumentSettings();
}

function drawDecoCircles(doc) {
  if (ACTIVE_THEME === "minimal") return;

  doc.setFillColor(...BLUE);
  doc.circle(8, 8, 12, "F");
  doc.setFillColor(...BLUE_LIGHT);
  doc.circle(25, 18, 6, "F");
  doc.setFillColor(...mixWithWhite(BLUE, 0.75));
  doc.circle(12, 26, 3.5, "F");

  doc.setFillColor(...BLUE_LIGHT);
  doc.circle(198, 282, 10, "F");
  doc.setFillColor(...mixWithWhite(BLUE, 0.75));
  doc.circle(185, 290, 5, "F");
}

function ensureSpace(doc, y, needed = 24) {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  drawDecoCircles(doc);
  return 20;
}

function drawLogoMark(doc, settings) {
  if (!settings.showLogo) return;
  const user = getUser();
  const company = cleanText(user.company) || cleanText(user.name) || "OtaBill";
  const initials = company.split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase();
  const fill = ACTIVE_THEME === "premium" ? [33, 33, 33] : BLUE;

  doc.setFillColor(...fill);
  doc.roundedRect(20, 18, 16, 16, 3, 3, "F");
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(8);
  doc.setTextColor(...WHITE);
  doc.text(initials || "OB", 28, 28.5, { align: "center" });
}

function drawHeader(doc, docType, docNumber, settings) {
  drawDecoCircles(doc);
  drawLogoMark(doc, settings);

  const number = cleanText(docNumber);
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setTextColor(...(ACTIVE_THEME === "premium" ? TEXT : BLUE));

  if (settings.showDocumentTitle) {
    doc.setFontSize(ACTIVE_THEME === "professional" ? 24 : 28);
    doc.text(docType, 190, 25, { align: "right" });
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(number, 190, 33, { align: "right" });
  } else {
    doc.setFontSize(15);
    doc.text(number, 190, 27, { align: "right" });
  }
}

function drawLabeledBox(doc, title, lines, x, y, width, height) {
  doc.setFillColor(...BG_LIGHT);
  doc.roundedRect(x, y, width, height, 2, 2, "F");

  doc.setFontSize(7);
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setTextColor(...BLUE);
  doc.text(title, x + 5, y + 7);

  let ly = y + 14;
  lines.forEach((item, index) => {
    if (!item) return;
    const split = doc.splitTextToSize(item, width - 10);
    doc.setFontSize(index === 0 ? 9.5 : 8);
    doc.setFont(ACTIVE_FONT, index === 0 ? "bold" : "normal");
    doc.setTextColor(index === 0 ? TEXT[0] : MUTED[0], index === 0 ? TEXT[1] : MUTED[1], index === 0 ? TEXT[2] : MUTED[2]);
    split.forEach(line => {
      doc.text(line, x + 5, ly);
      ly += index === 0 ? 5 : 4.2;
    });
  });
}

function buildEmitterLines(user, settings) {
  const lines = [cleanText(user.company) || "Entreprise", cleanText(user.name)].filter(Boolean);
  if (settings.showEmail && cleanText(user.email)) lines.push(cleanText(user.email));
  if (settings.showPhone && cleanText(user.phone)) lines.push(cleanText(user.phone));
  if (settings.showAddress) {
    if (cleanText(user.address)) lines.push(cleanText(user.address));
    const cityLine = [cleanText(user.postalCode), cleanText(user.city)].filter(Boolean).join(" ");
    if (cityLine) lines.push(cityLine);
    if (cleanText(user.country)) lines.push(cleanText(user.country));
  }
  if (settings.showSiret && cleanText(user.siret)) lines.push("SIRET : " + cleanText(user.siret));
  if (settings.showVatNumber && cleanText(user.vatNumber)) lines.push("TVA : " + cleanText(user.vatNumber));
  return lines;
}

function buildClientLines(client) {
  const safeClient = client || {};
  return [
    cleanText(safeClient.name) || "Client",
    cleanText(safeClient.contact),
    cleanText(safeClient.email),
    cleanText(safeClient.phone),
    cleanText(safeClient.city),
  ].filter(Boolean);
}

function drawInfoBlock(doc, client, date, y, settings) {
  const user = getUser();
  const emitterLines = buildEmitterLines(user, settings);
  const clientLines = buildClientLines(client);
  const leftX = 20;
  const rightX = 115;
  const boxH = Math.max(52, Math.max(emitterLines.length, clientLines.length) * 4.8 + 24);

  drawLabeledBox(doc, "ÉMETTEUR", emitterLines, leftX, y, 82, boxH);
  drawLabeledBox(doc, "CLIENT", clientLines, rightX, y, 75, boxH);

  let nextY = y + boxH + 6;
  doc.setFontSize(7);
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setTextColor(...BLUE);
  doc.text("Date d'émission", leftX + 5, y + boxH - 11);
  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...TEXT);
  doc.text(cleanText(date) || "-", leftX + 5, y + boxH - 6);

  nextY = drawTextPanel(doc, "Notes", settings.headerNotes, nextY, { compact: true });
  return nextY;
}

function normalizedLines(lines = []) {
  return (Array.isArray(lines) ? lines : []).map(line => {
    const qty = toNumber(line?.qty ?? line?.quantity ?? 0);
    const price = toNumber(line?.price ?? line?.unitPrice ?? 0);
    return {
      label: cleanText(line?.label) || "Prestation",
      description: cleanText(line?.description),
      qty,
      price,
      amount: qty * price,
    };
  });
}

function drawLinesTable(doc, lines, y) {
  const rows = normalizedLines(lines);
  const bordered = ACTIVE_TABLE_STYLE === "bordered";
  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    head: [["#", "Désignation et description", "Unité", "Quantité", "Prix unitaire", "Montant HT"]],
    body: rows.map((l, i) => [
      String(i + 1),
      l.description ? l.label + "\n" + l.description : l.label,
      "unité",
      String(l.qty || 0),
      formatCurrencyPdf(l.price),
      formatCurrencyPdf(l.amount),
    ]),
    styles: {
      font: ACTIVE_FONT,
      fontSize: 8,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
      textColor: TEXT,
      lineColor: bordered ? BLUE : BORDER,
      lineWidth: bordered ? 0.35 : ACTIVE_TABLE_STYLE === "simple" ? 0 : 0.2,
    },
    headStyles: {
      fillColor: ACTIVE_THEME === "minimal" ? WHITE : BLUE,
      textColor: ACTIVE_THEME === "minimal" ? BLUE : WHITE,
      fontStyle: "bold",
      fontSize: 7.5,
      lineColor: BLUE,
      lineWidth: ACTIVE_THEME === "minimal" ? 0.35 : 0,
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
    alternateRowStyles: ACTIVE_TABLE_STYLE === "striped" ? { fillColor: BLUE_LIGHT } : {},
  });

  return doc.lastAutoTable.finalY;
}

function getVatMention(settings, fallbackLegal) {
  if (!settings.showVatMention) return "";
  return cleanText(settings.vatMention) || cleanText(fallbackLegal) || "TVA non applicable, art. 293 B du CGI";
}

function drawTotalBar(doc, total, y, settings, fallbackLegal) {
  y = ensureSpace(doc, y + 2, 26);
  const barX = 20;
  const barW = 170;
  const barH = ACTIVE_THEME === "minimal" ? 10 : 12;

  if (ACTIVE_THEME === "minimal") {
    doc.setDrawColor(...BLUE);
    doc.roundedRect(barX, y, barW, barH, 2, 2, "S");
    doc.setTextColor(...BLUE);
  } else {
    doc.setFillColor(...BLUE);
    doc.roundedRect(barX, y, barW, barH, 2, 2, "F");
    doc.setTextColor(...WHITE);
  }

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(10);
  doc.text("Total HT", barX + 6, y + 8);
  doc.setFontSize(11);
  doc.text(formatCurrencyPdf(total), barX + barW - 6, y + 8, { align: "right" });

  y += barH + 4;
  const vatMention = getVatMention(settings, fallbackLegal);
  if (vatMention) {
    doc.setFont(ACTIVE_FONT, "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(vatMention, 170);
    doc.text(lines, 20, y);
    y += lines.length * 3.6 + 4;
  }

  return y;
}

function drawMetaRows(doc, rows, y) {
  const visibleRows = rows.filter(row => cleanText(row.value));
  if (!visibleRows.length) return y;
  y = ensureSpace(doc, y, visibleRows.length * 5 + 4);
  doc.setFontSize(7.5);
  doc.setFont(ACTIVE_FONT, "normal");
  doc.setTextColor(...MUTED);
  visibleRows.forEach(row => {
    doc.text(row.label + " : " + cleanText(row.value), 20, y);
    y += 4.5;
  });
  return y + 2;
}

function drawTextPanel(doc, title, text, y, options = {}) {
  const content = cleanText(text);
  if (!content) return y;
  const lines = doc.splitTextToSize(content, 166);
  const height = lines.length * 3.7 + (options.compact ? 12 : 16);
  y = ensureSpace(doc, y, height);

  if (!options.compact) {
    doc.setFillColor(...BLUE_LIGHT);
    doc.roundedRect(20, y, 170, height, 2, 2, "F");
  }

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...BLUE);
  doc.text(title, 24, y + 6);

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...TEXT);
  doc.text(lines, 24, y + 11);
  return y + height + 4;
}

function bankRowsForDocument(user, settings, docKind) {
  const showIbanForDoc = docKind === "facture" ? settings.showIbanOnInvoices : settings.showIbanOnQuotes;
  const showBicForDoc = docKind === "facture" ? settings.showBicOnInvoices : settings.showBicOnQuotes;
  const iban = settings.showIban && showIbanForDoc ? cleanText(user.iban) : "";
  const bic = settings.showBic && showBicForDoc ? cleanText(user.bic) : "";
  const bankName = cleanText(user.bankName);
  const rows = [];

  if (bankName && (iban || bic || (!cleanText(user.iban) && !cleanText(user.bic)))) rows.push("Banque : " + bankName);
  if (iban) rows.push("IBAN : " + iban);
  if (bic) rows.push("BIC : " + bic);
  return rows;
}

function drawPaymentAndNotes(doc, { docKind, payment, settings }, y) {
  y = ensureSpace(doc, y, 34);

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(20, y, 190, y);
  y += 6;

  const user = getUser();
  const leftX = 20;
  const rightX = 112;
  const paymentText = cleanText(payment) || cleanText(user.paymentTerms) || "Paiement à réception par virement bancaire.";
  const payLines = doc.splitTextToSize(paymentText, 80);

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(8);
  doc.setTextColor(...BLUE);
  doc.text("Conditions de paiement", leftX, y);
  y += 5;

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT);
  doc.text(payLines, leftX, y);
  let payY = y + payLines.length * 3.5 + 3;

  const bankRows = bankRowsForDocument(user, settings, docKind);
  if (bankRows.length) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(7);
    doc.setTextColor(...BLUE);
    doc.text("Coordonnées bancaires", leftX, payY);
    payY += 4;

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(7);
    doc.setTextColor(...TEXT);
    bankRows.forEach(row => {
      doc.text(row, leftX, payY);
      payY += 3.8;
    });
  }

  let rightY = y - 5;
  if (docKind === "devis" && settings.showApprovalMention && cleanText(settings.approvalMention)) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(8);
    doc.setTextColor(...BLUE);
    doc.text(cleanText(settings.approvalMention), rightX, rightY);

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(rightX, rightY + 3, 78, 34, 2, 2, "S");

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text("Signé le : ____________________", rightX + 4, rightY + 11);
    doc.text("À : ____________________________", rightX + 4, rightY + 19);
    rightY += 40;
  }

  y = Math.max(payY, rightY) + 7;
  y = drawTextPanel(doc, "Conditions générales de vente", settings.termsAndConditions, y);
  y = drawTextPanel(doc, "Mention médiateur", settings.mediatorMention, y);
  if (settings.showAgaMention) y = drawTextPanel(doc, "Mention AGA", settings.agaMention, y);
  y = drawTextPanel(doc, "Notes", settings.footerNotes, y);

  return y;
}

function drawPageFooter(doc, settings) {
  if (!settings.showFooter) return;

  const footerText = cleanText(settings.footerText);
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6.5);

    if (ACTIVE_FOOTER_STYLE === "band") {
      doc.setFillColor(...BLUE);
      doc.rect(0, 284, 210, 13, "F");
      doc.setTextColor(...WHITE);
      if (footerText) doc.text(footerText, 105, 291, { align: "center" });
    } else {
      doc.setTextColor(...MUTED);
      const align = ACTIVE_FOOTER_STYLE === "signature" ? "left" : "center";
      const x = ACTIVE_FOOTER_STYLE === "signature" ? 20 : 105;
      if (footerText) doc.text(footerText, x, 289, { align });
    }

    if (pageCount > 1) doc.text("Page " + i + " / " + pageCount, 190, 289, { align: "right" });
  }
}

function totalFromLines(lines, fallback) {
  const rows = normalizedLines(lines);
  if (rows.length > 0) return rows.reduce((sum, line) => sum + line.amount, 0);
  return toNumber(fallback);
}

function resolveSettings(pdfSettings) {
  const settings = pdfSettings && typeof pdfSettings === "object" && Object.keys(pdfSettings).length > 0
    ? normalizeDocumentSettings(pdfSettings) : getSettings();
  applyDesignSettings(settings);
  return settings;
}

function buildDevisDoc({ docId, date, client, lines, total, payment, legal, pdfSettings }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  drawHeader(doc, "Devis", docId, settings);
  let y = drawInfoBlock(doc, client || {}, date, 42, settings);
  y = drawLinesTable(doc, rowData, y);
  y = drawTotalBar(doc, total ?? totalFromLines(rowData, 0), y, settings, legal);
  y = drawPaymentAndNotes(doc, { docKind: "devis", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

function buildFactureDoc({ docId, date, client, amount, status, fromDevis, lines, payment, legal, pdfSettings }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  drawHeader(doc, "Facture", docId, settings);
  let y = drawInfoBlock(doc, client || {}, date, 42, settings);

  if (rowData.length > 0) {
    y = drawLinesTable(doc, rowData, y);
  }

  const total = totalFromLines(rowData, amount);
  y = drawTotalBar(doc, total, y, settings, legal);
  y = drawMetaRows(doc, [
    { label: "Référence devis", value: settings.showSourceQuoteRef ? fromDevis : "" },
    { label: "Statut", value: status === "payé" ? "Réglée" : "À régler" },
  ], y);
  y = drawPaymentAndNotes(doc, { docKind: "facture", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

export function generateDevisPdf(params) {
  buildDevisDoc(params).save(cleanText(params.docId) + ".pdf");
}

export function generateFacturePdf(params) {
  buildFactureDoc(params).save(cleanText(params.docId) + ".pdf");
}

export function previewDevisPdf(params) {
  const doc = buildDevisDoc(params);
  return URL.createObjectURL(doc.output("blob"));
}

export function previewFacturePdf(params) {
  const doc = buildFactureDoc(params);
  return URL.createObjectURL(doc.output("blob"));
}

export function getDevisPdfBlob(params) {
  return buildDevisDoc(params).output("blob");
}

export function getFacturePdfBlob(params) {
  return buildFactureDoc(params).output("blob");
}
