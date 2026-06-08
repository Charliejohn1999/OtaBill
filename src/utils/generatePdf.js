import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getCachedDocumentSettings, normalizeDocumentSettings } from "./documentSettings";

let ACCENT = [91, 87, 224];
let ACCENT_SOFT = [240, 240, 253];
let SECONDARY = [110, 106, 99];
let ACTIVE_FONT = "helvetica";
let ACTIVE_TABLE_STYLE = "striped";
let ACTIVE_FOOTER_STYLE = "discreet";
let ACTIVE_THEME = "modern";
let ACTIVE_DECORATION = "none";
const TEXT = [33, 33, 33];
const TEXT_SECONDARY = [80, 80, 85];
const MUTED = [140, 140, 148];
const BORDER = [225, 225, 228];
const WHITE = [255, 255, 255];
const PAGE_BOTTOM = 276;

let ML = 20;
let MR = 20;

function pw() { return 210 - ML - MR; }
function rx() { return 210 - MR; }

const _fmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function hexToRgb(hex, fallback = [91, 87, 224]) {
  const value = String(hex || "").trim();
  const match = value.match(/^#([0-9a-f]{6})$/i);
  if (!match) return fallback;
  const int = parseInt(match[1], 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function mixWithWhite(rgb, amount = 0.88) {
  return rgb.map(ch => Math.round(ch + (255 - ch) * amount));
}

function applyDesignSettings(settings) {
  ACCENT = hexToRgb(settings.primaryColor);
  ACCENT_SOFT = mixWithWhite(ACCENT, settings.pdfTheme === "premium" || settings.pdfTheme === "elegant" ? 0.92 : 0.88);
  SECONDARY = hexToRgb(settings.secondaryColor, [110, 106, 99]);
  ACTIVE_FONT = settings.pdfTypography === "serif" ? "times" : settings.pdfTypography === "mono" ? "courier" : "helvetica";
  ACTIVE_TABLE_STYLE = settings.tableStyle || "striped";
  ACTIVE_FOOTER_STYLE = settings.footerStyle || "discreet";
  ACTIVE_THEME = settings.pdfTheme || "modern";
  ACTIVE_DECORATION = settings.showDecorations !== false ? (settings.decorationStyle || "none") : "none";

  const margin = settings.pdfMargin || "comfortable";
  ML = margin === "compact" ? 16 : margin === "spacious" ? 26 : 20;
  MR = ML;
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
  return _fmt.format(toNumber(amount)).replace(/[  ]/g, " ");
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

/* ═══════════════════════════════════════════════════
   Decorations
   ═══════════════════════════════════════════════════ */

function drawDecorations(doc, position) {
  if (ACTIVE_DECORATION === "none") return;

  const soft = mixWithWhite(ACCENT, 0.82);
  const vsoft = mixWithWhite(ACCENT, 0.92);

  if (position === "header") {
    if (ACTIVE_DECORATION === "geometric") {
      doc.setFillColor(...vsoft);
      doc.circle(200, 8, 16, "F");
      doc.setFillColor(...soft);
      doc.circle(192, 20, 5, "F");
      doc.setFillColor(...vsoft);
      doc.circle(205, 28, 3, "F");
    } else if (ACTIVE_DECORATION === "sidebar") {
      doc.setFillColor(...ACCENT);
      doc.rect(0, 0, 4, 297, "F");
      doc.setFillColor(...soft);
      doc.rect(4, 0, 1.5, 297, "F");
    } else if (ACTIVE_DECORATION === "abstract") {
      doc.setFillColor(...vsoft);
      doc.ellipse(195, 15, 20, 12, "F");
      doc.setFillColor(...soft);
      doc.ellipse(205, 10, 8, 5, "F");
    } else if (ACTIVE_DECORATION === "header-deco") {
      doc.setFillColor(...ACCENT);
      doc.rect(0, 0, 210, 3, "F");
      doc.setFillColor(...soft);
      doc.rect(0, 3, 210, 1.5, "F");
    }
  }

  if (position === "footer") {
    if (ACTIVE_DECORATION === "geometric") {
      doc.setFillColor(...vsoft);
      doc.circle(15, 290, 12, "F");
      doc.setFillColor(...soft);
      doc.circle(25, 285, 4, "F");
    } else if (ACTIVE_DECORATION === "footer-deco") {
      doc.setFillColor(...soft);
      doc.rect(0, 280, 210, 1.5, "F");
      doc.setFillColor(...ACCENT);
      doc.rect(0, 281.5, 210, 2.5, "F");
    } else if (ACTIVE_DECORATION === "abstract") {
      doc.setFillColor(...vsoft);
      doc.ellipse(20, 288, 14, 8, "F");
    }
  }
}

function drawTopStripe(doc) {
  if (ACTIVE_THEME === "minimal" && ACTIVE_DECORATION === "none") return;
  if (ACTIVE_DECORATION === "header-deco" || ACTIVE_DECORATION === "sidebar") return;
  doc.setFillColor(...ACCENT);
  doc.rect(0, 0, 210, 2.5, "F");
}

function drawNewPageDecorations(doc) {
  drawDecorations(doc, "header");
  drawTopStripe(doc);
}

function ensureSpace(doc, y, needed = 24) {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  drawNewPageDecorations(doc);
  return 20;
}

/* ═══════════════════════════════════════════════════
   Header — Logo + Company + Doc type + Number + Date + Status
   Everything consolidated in one zone, no separate date bar
   ═══════════════════════════════════════════════════ */

function drawLogoMark(doc, settings) {
  if (!settings.showLogo) return 0;

  const logoData = cleanText(settings.logoImage);
  if (logoData && logoData.startsWith("data:image")) {
    try {
      doc.addImage(logoData, ML, 9, 18, 18);
      return 22;
    } catch { /* fall through to initials */ }
  }

  const user = getUser();
  const company = cleanText(user.company) || cleanText(user.name) || "OtaBill";
  const initials = company.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
  const isElegant = ACTIVE_THEME === "premium" || ACTIVE_THEME === "elegant";
  const fill = isElegant ? TEXT : ACCENT;

  doc.setFillColor(...fill);
  doc.roundedRect(ML, 10, 16, 16, 3.5, 3.5, "F");
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...WHITE);
  doc.text(initials || "OB", ML + 8, 20.5, { align: "center" });
  return 20;
}

function drawHeader(doc, docType, docNumber, settings, statusLabel, date, validityDate) {
  const logoOffset = drawLogoMark(doc, settings);
  const user = getUser();
  const company = cleanText(user.company) || cleanText(user.name) || "OtaBill";
  const textX = ML + (logoOffset ? logoOffset + 2 : 0);

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(14);
  doc.setTextColor(...TEXT);
  doc.text(company, textX, 19);

  const subtitle = cleanText(user.name) && cleanText(user.company) ? cleanText(user.name) : "";
  if (subtitle) {
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(subtitle, textX, 25);
  }

  const right = rx();
  const number = cleanText(docNumber);
  const displayNumber = number === "APERÇU" ? "" : number;
  let rightY = 20;

  if (settings.showDocumentTitle) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(28);
    doc.setTextColor(...ACCENT);
    doc.text(docType, right, rightY, { align: "right" });
    rightY += 8;
  }

  if (displayNumber) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(11);
    doc.setTextColor(...TEXT);
    doc.text(displayNumber, right, rightY, { align: "right" });
    rightY += 5.5;
  }

  if (cleanText(date)) {
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(cleanText(date), right, rightY, { align: "right" });
    rightY += 4.5;
  }

  if (cleanText(validityDate)) {
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Valide jusqu'au " + cleanText(validityDate), right, rightY, { align: "right" });
    rightY += 5;
  }

  if (statusLabel) {
    const isPaid = statusLabel === "Réglée";
    const badgeColor = isPaid ? [22, 163, 74] : [202, 138, 4];
    const badgeBg = isPaid ? [220, 252, 231] : [254, 249, 195];
    const badgeText = isPaid ? "RÉGLÉE" : "À RÉGLER";
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(7);
    const tw = doc.getTextWidth(badgeText);
    const bw = tw + 10;
    const bx = right - bw;
    doc.setFillColor(...badgeBg);
    doc.roundedRect(bx, rightY, bw, 7.5, 2, 2, "F");
    doc.setTextColor(...badgeColor);
    doc.text(badgeText, bx + 5, rightY + 5.2);
    rightY += 10;
  }

  const leftBottom = subtitle ? 28 : 22;
  return Math.max(leftBottom, rightY) + 2;
}

/* ═══════════════════════════════════════════════════
   Separator
   ═══════════════════════════════════════════════════ */

function drawSeparator(doc, y) {
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(ML, y, rx(), y);
  return y + 6;
}

/* ═══════════════════════════════════════════════════
   Emitter / Client — Two columns with section labels
   ═══════════════════════════════════════════════════ */

function buildEmitterLines(user, settings) {
  const lines = [];
  const personName = cleanText(user.name);
  const company = cleanText(user.company);
  if (personName && company && personName !== company) lines.push(personName);
  if (settings.showEmail && cleanText(user.email)) lines.push(cleanText(user.email));
  if (settings.showPhone && cleanText(user.phone)) lines.push(cleanText(user.phone));
  if (settings.showAddress) {
    if (cleanText(user.address)) lines.push(cleanText(user.address));
    const cityLine = [cleanText(user.postalCode), cleanText(user.city)].filter(Boolean).join(" ");
    if (cityLine) lines.push(cityLine);
    if (cleanText(user.country)) lines.push(cleanText(user.country));
  }
  if (settings.showSiret && cleanText(user.siret)) lines.push("N° SIRET : " + cleanText(user.siret));
  if (settings.showVatNumber && cleanText(user.vatNumber)) lines.push("N° TVA : " + cleanText(user.vatNumber));
  return lines;
}

function buildClientLines(client) {
  const c = client || {};
  return [
    cleanText(c.contact),
    cleanText(c.email),
    cleanText(c.phone),
    cleanText(c.address),
    [cleanText(c.postalCode), cleanText(c.city)].filter(Boolean).join(" "),
    cleanText(c.country),
    cleanText(c.siret) ? "N° SIRET : " + cleanText(c.siret) : "",
  ].filter(Boolean);
}

function drawInfoColumn(doc, label, name, lines, x, y, w) {
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(7);
  doc.setTextColor(...ACCENT);
  doc.text(label, x, y);
  y += 5;

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT);
  const nameWrapped = doc.splitTextToSize(name, w);
  nameWrapped.forEach(nl => { doc.text(nl, x, y); y += 4.8; });

  if (lines.length) {
    y += 1;
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_SECONDARY);
    lines.forEach(line => {
      const split = doc.splitTextToSize(line, w);
      split.forEach(s => { doc.text(s, x, y); y += 4; });
    });
  }

  return y;
}

function drawInfoBlock(doc, client, startY, settings) {
  const user = getUser();
  const showEmitter = settings.showCompanyInfo !== false;
  const showClient = settings.showClientInfo !== false;

  if (!showEmitter && !showClient) {
    if (settings.showNotes !== false) return drawTextPanel(doc, "Notes", settings.headerNotes, startY, { compact: true });
    return startY;
  }

  const gap = 16;
  const colW = (pw() - gap) / 2;
  const leftX = ML;
  const rightX = ML + colW + gap;

  let ly = startY;
  let ry = startY;

  if (showEmitter) {
    const emitterName = cleanText(user.company) || cleanText(user.name) || "Entreprise";
    const emitterLines = buildEmitterLines(user, settings);
    ly = drawInfoColumn(doc, "ÉMETTEUR", emitterName, emitterLines, leftX, startY, colW);
  }

  if (showClient) {
    const cx = showEmitter ? rightX : leftX;
    const clientName = cleanText(client?.name) || "Client";
    const clientLines = buildClientLines(client);
    ry = drawInfoColumn(doc, "CLIENT", clientName, clientLines, cx, startY, colW);
  }

  let nextY = Math.max(ly, ry) + 6;

  if (settings.showNotes !== false) nextY = drawTextPanel(doc, "Notes", settings.headerNotes, nextY, { compact: true });
  return nextY;
}

/* ═══════════════════════════════════════════════════
   Table des prestations
   ═══════════════════════════════════════════════════ */

function normalizedLines(lines = []) {
  return (Array.isArray(lines) ? lines : []).map(line => {
    const qty = toNumber(line?.qty ?? line?.quantity ?? 0);
    const price = toNumber(line?.price ?? line?.unitPrice ?? 0);
    return {
      label: cleanText(line?.label) || "Prestation",
      description: cleanText(line?.description),
      unit: cleanText(line?.unit),
      qty,
      price,
      amount: qty * price,
    };
  });
}

function buildTableColumns(settings) {
  const cols = [];
  if (settings.showColumnNumber !== false) cols.push({ key: "num", header: "#", width: 12, halign: "center" });
  if (settings.showColumnDesignation !== false) cols.push({ key: "label", header: "Désignation et description", width: "auto" });
  if (settings.showColumnUnit) cols.push({ key: "unit", header: "Unité", width: 22, halign: "center" });
  if (settings.showColumnQuantity !== false) cols.push({ key: "qty", header: "Quantité", width: 22, halign: "center" });
  if (settings.showColumnUnitPrice !== false) cols.push({ key: "price", header: "Prix unitaire", width: 30, halign: "right" });
  if (settings.showColumnAmountHT !== false) cols.push({ key: "ht", header: "Montant HT", width: 30, halign: "right", fontStyle: "bold" });
  if (settings.showColumnAmountTTC) cols.push({ key: "ttc", header: "Montant TTC", width: 30, halign: "right", fontStyle: "bold" });
  if (!cols.length) cols.push({ key: "label", header: "Désignation", width: "auto" });
  return cols;
}

function drawLinesTable(doc, lines, y, settings) {
  const rows = normalizedLines(lines);
  const bordered = ACTIVE_TABLE_STYLE === "bordered";
  const columns = buildTableColumns(settings);
  const labelColIdx = columns.findIndex(c => c.key === "label");

  const head = [columns.map(c => c.header)];
  const body = rows.map((l, i) => columns.map(c => {
    if (c.key === "num") return String(i + 1);
    if (c.key === "label") return l.description ? l.label + "\n" + l.description : l.label;
    if (c.key === "unit") return l.unit || "";
    if (c.key === "qty") return String(l.qty || 0);
    if (c.key === "price") return formatCurrencyPdf(l.price);
    if (c.key === "ht") return formatCurrencyPdf(l.amount);
    if (c.key === "ttc") return formatCurrencyPdf(l.amount);
    return "";
  }));

  const columnStyles = {};
  columns.forEach((c, i) => {
    const s = {};
    if (c.width) s.cellWidth = c.width;
    if (c.halign) s.halign = c.halign;
    if (c.fontStyle) s.fontStyle = c.fontStyle;
    if (Object.keys(s).length) columnStyles[i] = s;
  });

  const altFill = ACTIVE_TABLE_STYLE === "striped" ? mixWithWhite(ACCENT, 0.96) : false;

  autoTable(doc, {
    startY: y,
    margin: { left: ML, right: MR },
    head,
    body,
    styles: {
      font: ACTIVE_FONT,
      fontSize: 9,
      cellPadding: { top: 7, bottom: 7, left: 5, right: 5 },
      textColor: TEXT,
      lineColor: BORDER,
      lineWidth: 0,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: ACCENT,
      textColor: WHITE,
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: { top: 5, bottom: 5, left: 5, right: 5 },
    },
    columnStyles,
    alternateRowStyles: altFill ? { fillColor: altFill } : {},
    didDrawCell(data) {
      if (data.section === "body") {
        if (labelColIdx >= 0 && data.column.index === labelColIdx && data.row.index < rows.length) {
          const row = rows[data.row.index];
          if (row.description) {
            const cell = data.cell;
            const cellBg = cell.styles.fillColor || WHITE;
            const bg = cellBg === false ? WHITE : (Array.isArray(cellBg) ? cellBg : WHITE);

            doc.setFillColor(...bg);
            doc.rect(cell.x + 0.2, cell.y + 0.2, cell.width - 0.4, cell.height - 0.4, "F");

            const maxW = cell.width - 10;
            const tx = cell.x + 5;
            const ty = cell.y + 7;

            doc.setFont(ACTIVE_FONT, "bold");
            doc.setFontSize(9);
            doc.setTextColor(...TEXT);
            const titleLines = doc.splitTextToSize(row.label, maxW);
            doc.text(titleLines, tx, ty + 3);

            const titleH = titleLines.length * 4.5;
            doc.setFont(ACTIVE_FONT, "normal");
            doc.setFontSize(8);
            doc.setTextColor(...TEXT_SECONDARY);
            const descLines = doc.splitTextToSize(row.description, maxW);
            doc.text(descLines, tx, ty + 3 + titleH + 1);
          }
        }

        doc.setDrawColor(...(bordered ? mixWithWhite(ACCENT, 0.65) : BORDER));
        doc.setLineWidth(bordered ? 0.3 : 0.15);
        doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
      }
    },
    didDrawPage() {
      drawNewPageDecorations(doc);
    },
  });

  return doc.lastAutoTable.finalY + 4;
}

/* ═══════════════════════════════════════════════════
   Total Block — Always shows Total HT + TVA + Total TTC
   ═══════════════════════════════════════════════════ */

function getVatMention(settings, fallbackLegal) {
  if (!settings.showVatMention) return "";
  return cleanText(settings.vatMention) || cleanText(fallbackLegal) || "TVA non applicable, art. 293 B du CGI";
}

function drawTotalBlock(doc, total, y, settings, fallbackLegal) {
  y = ensureSpace(doc, y, 45);
  const right = rx();
  const blockW = 84;
  const blockX = right - blockW;

  const vatMention = getVatMention(settings, fallbackLegal);
  const isTVAExempt = vatMention.includes("293 B") || vatMention.includes("non applicable");
  const vatAmount = isTVAExempt ? 0 : total * 0.2;
  const ttcAmount = total + vatAmount;

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_SECONDARY);
  doc.text("Total HT", blockX + 4, y + 5);
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT);
  doc.text(formatCurrencyPdf(total), right - 4, y + 5, { align: "right" });
  y += 9;

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_SECONDARY);
  doc.text(isTVAExempt ? "TVA" : "TVA (20%)", blockX + 4, y + 5);
  doc.setTextColor(...TEXT);
  doc.text(formatCurrencyPdf(vatAmount), right - 4, y + 5, { align: "right" });
  y += 10;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(blockX, y, right, y);
  y += 2;

  doc.setFillColor(...ACCENT);
  doc.roundedRect(blockX, y, blockW, 13, 3, 3, "F");
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("Total TTC", blockX + 6, y + 8.5);
  doc.setFontSize(12);
  doc.text(formatCurrencyPdf(ttcAmount), right - 6, y + 8.5, { align: "right" });

  y += 17;

  if (vatMention) {
    doc.setFont(ACTIVE_FONT, "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    const vatLines = doc.splitTextToSize(vatMention, blockW);
    doc.text(vatLines, blockX, y);
    y += vatLines.length * 3.6 + 3;
  }

  return y;
}

/* ═══════════════════════════════════════════════════
   Meta rows
   ═══════════════════════════════════════════════════ */

function drawMetaRows(doc, rows, y) {
  const visibleRows = rows.filter(row => cleanText(row.value));
  if (!visibleRows.length) return y;
  y = ensureSpace(doc, y, visibleRows.length * 5.5 + 5);

  visibleRows.forEach(row => {
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(row.label, ML, y);
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setTextColor(...TEXT);
    doc.text(cleanText(row.value), ML + 42, y);
    y += 5;
  });
  return y + 2;
}

/* ═══════════════════════════════════════════════════
   Text Panel
   ═══════════════════════════════════════════════════ */

function drawTextPanel(doc, title, text, y, options = {}) {
  const content = cleanText(text);
  if (!content) return y;
  const maxW = pw() - 12;
  const lines = doc.splitTextToSize(content, maxW);
  const height = lines.length * 4 + (options.compact ? 12 : 16);
  y = ensureSpace(doc, y, height);

  if (!options.compact) {
    doc.setFillColor(...mixWithWhite(ACCENT, 0.95));
    doc.roundedRect(ML, y, pw(), height, 3, 3, "F");
  }

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(7);
  doc.setTextColor(...ACCENT);
  doc.text(title.toUpperCase(), ML + 6, y + 6);

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...TEXT);
  doc.text(lines, ML + 6, y + 12);
  return y + height + 4;
}

/* ═══════════════════════════════════════════════════
   Bank Info
   ═══════════════════════════════════════════════════ */

function bankRowsForDocument(user, settings, docKind) {
  const showIbanForDoc = docKind === "facture" ? settings.showIbanOnInvoices : settings.showIbanOnQuotes;
  const showBicForDoc = docKind === "facture" ? settings.showBicOnInvoices : settings.showBicOnQuotes;
  const iban = settings.showIban && showIbanForDoc ? cleanText(user.iban) : "";
  const bic = settings.showBic && showBicForDoc ? cleanText(user.bic) : "";
  const bankName = cleanText(user.bankName);
  const rows = [];
  if (bankName && (iban || bic)) rows.push({ label: "Banque", value: bankName });
  if (iban) rows.push({ label: "IBAN", value: iban });
  if (bic) rows.push({ label: "BIC", value: bic });
  return rows;
}

/* ═══════════════════════════════════════════════════
   Payment Conditions + Signature
   ═══════════════════════════════════════════════════ */

function drawPaymentAndNotes(doc, { docKind, payment, settings }, y) {
  y = ensureSpace(doc, y, 36);

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(ML, y, rx(), y);
  y += 8;

  const user = getUser();
  const leftX = ML;
  const gap = 12;
  const colW = (pw() - gap) / 2;
  const rightX = ML + colW + gap;

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...ACCENT);
  doc.text("Conditions de paiement", leftX, y);
  y += 6;

  const paymentText = cleanText(payment) || cleanText(user.paymentTerms) || "Paiement à réception par virement bancaire.";
  const payLines = doc.splitTextToSize(paymentText, colW);

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT);
  doc.text(payLines, leftX, y);
  let payY = y + payLines.length * 4 + 5;

  const bankRows = bankRowsForDocument(user, settings, docKind);
  if (bankRows.length) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT);
    doc.text("Relevé d'identité Bancaire", leftX, payY);
    payY += 5;

    bankRows.forEach(row => {
      doc.setFont(ACTIVE_FONT, "normal");
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_SECONDARY);
      const labelW = doc.getTextWidth(row.label + "  ");
      doc.text(row.label, leftX, payY);
      doc.setFont(ACTIVE_FONT, "bold");
      doc.setTextColor(...TEXT);
      doc.text(row.value, leftX + labelW, payY);
      payY += 4.5;
    });
    payY += 2;
  }

  let rightY = y;
  if (docKind === "devis" && settings.showApprovalMention && cleanText(settings.approvalMention)) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(9);
    doc.setTextColor(...TEXT);
    doc.text(cleanText(settings.approvalMention), rightX, rightY);

    const sigH = 22;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    doc.roundedRect(rightX, rightY + 3, colW, sigH, 2, 2, "S");

    doc.setFont(ACTIVE_FONT, "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text("Signé le :          /          /", rightX + 4, rightY + 12);
    doc.text("À :", rightX + 4, rightY + 19);
    rightY += sigH + 8;
  }

  y = Math.max(payY, rightY) + 4;
  y = drawTextPanel(doc, "Conditions générales de vente", settings.termsAndConditions, y);
  y = drawTextPanel(doc, "Mention médiateur", settings.mediatorMention, y);
  if (settings.showAgaMention) y = drawTextPanel(doc, "Mention AGA", settings.agaMention, y);
  y = drawTextPanel(doc, "Notes", settings.footerNotes, y);

  return y;
}

/* ═══════════════════════════════════════════════════
   Footer
   ═══════════════════════════════════════════════════ */

function parseFooterLogos(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return arr.filter(s => typeof s === "string" && s.startsWith("data:image"));
  } catch { /* not JSON */ }
  return [];
}

function drawPageFooter(doc, settings) {
  if (!settings.showFooter) return;

  const footerText = cleanText(settings.footerText);
  const logos = parseFooterLogos(settings.footerLogos);
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    if (logos.length > 0) {
      const logoH = 10;
      const logoW = 18;
      const gap = 4;
      const totalW = logos.length * logoW + (logos.length - 1) * gap;
      let lx = 105 - totalW / 2;
      for (const logo of logos) {
        try { doc.addImage(logo, lx, 271, logoW, logoH); } catch { /* skip bad image */ }
        lx += logoW + gap;
      }
    }

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.line(ML, 283, rx(), 283);

    if (ACTIVE_FOOTER_STYLE === "band") {
      doc.setFillColor(...ACCENT);
      doc.rect(0, 285, 210, 12, "F");
      doc.setFontSize(6.5);
      doc.setTextColor(...WHITE);
      if (footerText) doc.text(footerText, 105, 291, { align: "center" });
    } else {
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      if (footerText) {
        const align = ACTIVE_FOOTER_STYLE === "signature" ? "left" : "center";
        const x = ACTIVE_FOOTER_STYLE === "signature" ? ML : 105;
        doc.text(footerText, x, 289, { align });
      }
    }

    if (pageCount > 1) {
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      doc.text("Page " + i + "/" + pageCount, rx(), 289, { align: "right" });
    }
  }
}

/* ═══════════════════════════════════════════════════
   Document Builders
   ═══════════════════════════════════════════════════ */

function drawFirstPageSetup(doc) {
  drawDecorations(doc, "header");
  drawDecorations(doc, "footer");
  drawTopStripe(doc);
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

function buildDevisDoc({ docId, date, client, lines, total, payment, legal, pdfSettings, validityDate }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  drawFirstPageSetup(doc);
  let y = drawHeader(doc, "Devis", docId, settings, null, date, validityDate);
  y = drawSeparator(doc, y);
  y = drawInfoBlock(doc, client || {}, y, settings);
  y = drawLinesTable(doc, rowData, y, settings);
  y = drawTotalBlock(doc, total ?? totalFromLines(rowData, 0), y, settings, legal);
  y = drawPaymentAndNotes(doc, { docKind: "devis", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

function buildFactureDoc({ docId, date, client, amount, status, fromDevis, lines, payment, legal, pdfSettings }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  const statusLabel = status === "payé" ? "Réglée" : "À régler";
  drawFirstPageSetup(doc);
  let y = drawHeader(doc, "Facture", docId, settings, statusLabel, date);
  y = drawSeparator(doc, y);
  y = drawInfoBlock(doc, client || {}, y, settings);
  y = drawLinesTable(doc, rowData, y, settings);

  const total = totalFromLines(rowData, amount);
  y = drawTotalBlock(doc, total, y, settings, legal);
  y = drawMetaRows(doc, [
    { label: "Référence devis", value: settings.showSourceQuoteRef ? fromDevis : "" },
    { label: "Statut", value: status === "payé" ? "Réglée" : "À régler" },
  ], y);
  y = drawPaymentAndNotes(doc, { docKind: "facture", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

/* ═══════════════════════════════════════════════════
   Exports
   ═══════════════════════════════════════════════════ */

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
