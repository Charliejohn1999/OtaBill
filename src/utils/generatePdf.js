import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getCachedDocumentSettings, normalizeDocumentSettings } from "./documentSettings";

/* ═══════════════════════════════════════════════════
   PDF tokens — docs/pdf-spec.md §2
   Mutable: derived from user primaryColor in applyDesignSettings()
   ═══════════════════════════════════════════════════ */

let BLUE_PRIMARY = [26, 115, 232];
let TOTAL_BAR = [91, 155, 213];
let BLUE_ACCENT_FILL = [47, 111, 224];
let TABLE_HEAD_BG = [234, 241, 251];
let LINE_CLR = [215, 227, 244];
let ALT_ROW_BG = [247, 250, 254];
let DECO = { d1: [215, 230, 251], d2: [194, 217, 247], d3: [185, 210, 244], d4: [157, 192, 240], d5: [127, 176, 238] };

const TEXT = [51, 51, 51];
const TEXT_SOFT = [85, 85, 85];
const TEXT_MUTED = [119, 119, 119];
const TEXT_SUB = [136, 147, 164];
const NUM_CLR = [34, 34, 34];
const WHITE = [255, 255, 255];

let ML = 18;
let MR = 18;
const MT = 26;
const PAGE_W = 210;
const PAGE_H = 297;
const PAGE_BOTTOM = PAGE_H - 20;

let ACTIVE_FONT = "helvetica";
let SHOW_DECO = true;
let DECO_STYLE = "geometric";
let THEME = {};

function pw() { return PAGE_W - ML - MR; }
function rx() { return PAGE_W - MR; }

/* ═══════════════════════════════════════════════════
   Utilities
   ═══════════════════════════════════════════════════ */

const _fmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function hexToRgb(hex, fallback = [26, 115, 232]) {
  const v = String(hex || "").trim();
  const m = v.match(/^#([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const i = parseInt(m[1], 16);
  return [(i >> 16) & 255, (i >> 8) & 255, i & 255];
}

function mix(rgb, t = 0.88) {
  return rgb.map(c => Math.round(c + (255 - c) * t));
}

function darken(rgb, factor = 0.15) {
  return rgb.map(c => Math.round(c * (1 - factor)));
}

function toNumber(value) {
  if (typeof value === "string") { const n = Number(value.trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; }
  const n = Number(value); return Number.isFinite(n) ? n : 0;
}

function formatCurrencyPdf(amount) {
  return _fmt.format(toNumber(amount)).replace(/[  ]/g, " ");
}

function cleanText(value) {
  if (value === null || value === undefined) return "";
  const t = String(value).trim();
  return (!t || t === "undefined" || t === "null" || t === "NaN") ? "" : t;
}

function getUser() {
  try { return JSON.parse(localStorage.getItem("otabill_user") || "{}"); } catch { return {}; }
}

function getSettings() { return getCachedDocumentSettings(); }

/* ═══════════════════════════════════════════════════
   Settings + Theme configuration
   ═══════════════════════════════════════════════════ */

function applyDesignSettings(settings) {
  const p = hexToRgb(settings.primaryColor, [26, 115, 232]);
  BLUE_PRIMARY = p;

  const isSpec = p[0] === 26 && p[1] === 115 && p[2] === 232;
  if (isSpec) {
    TOTAL_BAR = [91, 155, 213];
    BLUE_ACCENT_FILL = [47, 111, 224];
    TABLE_HEAD_BG = [234, 241, 251];
    LINE_CLR = [215, 227, 244];
    ALT_ROW_BG = [247, 250, 254];
    DECO = { d1: [215, 230, 251], d2: [194, 217, 247], d3: [185, 210, 244], d4: [157, 192, 240], d5: [127, 176, 238] };
  } else {
    TOTAL_BAR = mix(p, 0.45);
    BLUE_ACCENT_FILL = p.map(c => Math.min(255, Math.round(c * 0.85 + 30)));
    TABLE_HEAD_BG = mix(p, 0.92);
    LINE_CLR = mix(p, 0.85);
    ALT_ROW_BG = mix(p, 0.97);
    DECO = { d1: mix(p, 0.88), d2: mix(p, 0.82), d3: mix(p, 0.78), d4: mix(p, 0.68), d5: mix(p, 0.58) };
  }

  ACTIVE_FONT = settings.pdfTypography === "serif" ? "times" : settings.pdfTypography === "mono" ? "courier" : "helvetica";
  const margin = settings.pdfMargin || "comfortable";
  ML = margin === "compact" ? 16 : margin === "spacious" ? 22 : 18;
  MR = ML;

  DECO_STYLE = settings.decorationStyle || "geometric";
  SHOW_DECO = settings.showDecorations !== false;

  const t = settings.pdfTheme || "modern";
  if (t === "minimal") {
    THEME = {
      name: "minimal",
      headerSize: 24,
      tableHeadFill: null,
      tableHeadTextColor: BLUE_PRIMARY,
      tableBorderWidth: 0.15,
      tableAlternate: false,
      tableFontSize: 8,
      tableHeadFontSize: 7.5,
      tablePadY: 2,
      totalBarH: 0,
      approvalHeaderBar: false,
      footerLine: false,
    };
    SHOW_DECO = false;
  } else if (t === "premium" || t === "elegant") {
    THEME = {
      name: "premium",
      headerSize: 34,
      tableHeadFill: BLUE_PRIMARY,
      tableHeadTextColor: WHITE,
      tableBorderWidth: 0.5,
      tableAlternate: settings.tableStyle !== "simple",
      tableFontSize: 8.5,
      tableHeadFontSize: 8.5,
      tablePadY: 3.2,
      totalBarH: 11,
      approvalHeaderBar: true,
      footerLine: true,
    };
  } else {
    THEME = {
      name: "modern",
      headerSize: 30,
      tableHeadFill: TABLE_HEAD_BG,
      tableHeadTextColor: BLUE_PRIMARY,
      tableBorderWidth: 0.35,
      tableAlternate: settings.tableStyle === "striped",
      tableFontSize: 8,
      tableHeadFontSize: 8,
      tablePadY: 2.5,
      totalBarH: 9,
      approvalHeaderBar: false,
      footerLine: settings.footerStyle === "band",
    };
  }
}

/* ═══════════════════════════════════════════════════
   Decorations — docs/pdf-spec.md §8
   SVG coords -> mm : factor S = 25.4 / 96
   ═══════════════════════════════════════════════════ */

const S = 25.4 / 96;

function drawDecoTopLeft(doc) {
  doc.setFillColor(...DECO.d1);
  doc.circle(40 * S, 35 * S, 34 * S, "F");
  doc.setFillColor(...DECO.d2);
  doc.circle(95 * S, 28 * S, 20 * S, "F");
  doc.setDrawColor(...DECO.d4);
  doc.setLineWidth(2 * S);
  doc.circle(120 * S, 70 * S, 11 * S, "S");
  doc.setFillColor(...DECO.d5);
  doc.circle(150 * S, 20 * S, 5 * S, "F");
  doc.setFillColor(...BLUE_ACCENT_FILL);
  doc.circle(22 * S, 78 * S, 6 * S, "F");
  doc.setDrawColor(...DECO.d4);
  doc.setLineWidth(2 * S);
  doc.circle(78 * S, 72 * S, 8 * S, "S");
  doc.setDrawColor(...DECO.d4);
  doc.setLineWidth(2 * S);
  doc.line(150 * S, 58 * S, 162 * S, 70 * S);
  doc.line(162 * S, 58 * S, 150 * S, 70 * S);
  doc.setFillColor(...DECO.d3);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++)
      doc.circle((186 + c * 12) * S, (40 + r * 12) * S, 2.2 * S, "F");
}

function drawDecoBottomRight(doc) {
  const ox = PAGE_W - 300 * S;
  const oy = PAGE_H - 6 - 120 * S;
  const px = (x) => ox + x * S;
  const py = (y) => oy + y * S;

  doc.setFillColor(...DECO.d3);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      doc.circle(px(120 + c * 12), py(26 + r * 12), 2.2 * S, "F");

  doc.setDrawColor(...DECO.d4);
  doc.setLineWidth(2 * S);
  doc.line(px(178), py(30), px(190), py(42));
  doc.line(px(190), py(30), px(178), py(42));

  doc.setDrawColor(...DECO.d4);
  doc.setLineWidth(2 * S);
  doc.circle(px(265), py(70), 22 * S, "S");

  const qcx = px(265), qcy = py(70), qr = 22 * S;
  const steps = 24;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    pts.push([qcx + qr * Math.cos(a), qcy + qr * Math.sin(a)]);
  }
  pts.push([qcx, qcy]);
  doc.setFillColor(...BLUE_ACCENT_FILL);
  const segs = [];
  for (let i = 1; i < pts.length; i++) segs.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
  doc.lines(segs, pts[0][0], pts[0][1], [1, 1], "F", true);

  doc.setDrawColor(...DECO.d5);
  doc.setLineWidth(3 * S);
  drawWave(doc, px(40), py(102), px(280), 14 * S, 60 * S);
  drawWave(doc, px(40), py(112), px(280), 14 * S, 60 * S);
}

function drawWave(doc, x1, yBase, x2, amp, period) {
  const w = x2 - x1;
  const n = Math.max(80, Math.ceil(w / 0.4));
  const segs = [];
  let py = yBase;
  for (let i = 1; i <= n; i++) {
    const x = (i / n) * w;
    const y = yBase - (amp / 2) * Math.sin((x / period) * 2 * Math.PI);
    segs.push([(w / n), y - py]);
    py = y;
  }
  doc.lines(segs, x1, yBase, [1, 1], "S", false);
}

function drawDecoSidebar(doc) {
  doc.setFillColor(...BLUE_PRIMARY);
  doc.rect(0, 0, 3, PAGE_H, "F");
  doc.setFillColor(...mix(BLUE_PRIMARY, 0.5));
  doc.rect(3, 0, 0.5, PAGE_H, "F");
}

function drawDecoAbstract(doc) {
  doc.setFillColor(...mix(BLUE_PRIMARY, 0.94));
  doc.ellipse(PAGE_W - 20, 50, 50, 35, "F");
  doc.setFillColor(...mix(BLUE_PRIMARY, 0.96));
  doc.ellipse(40, PAGE_H - 40, 45, 25, "F");
}

function drawDecoHeaderDeco(doc) {
  doc.setFillColor(...BLUE_PRIMARY);
  doc.rect(0, 0, PAGE_W, 2.5, "F");
  doc.setFillColor(...mix(BLUE_PRIMARY, 0.6));
  doc.rect(0, 2.5, PAGE_W, 1, "F");
}

function drawDecoFooterDeco(doc) {
  doc.setFillColor(...mix(BLUE_PRIMARY, 0.6));
  doc.rect(0, PAGE_H - 3.5, PAGE_W, 1, "F");
  doc.setFillColor(...BLUE_PRIMARY);
  doc.rect(0, PAGE_H - 2.5, PAGE_W, 2.5, "F");
}

function drawPageDecorations(doc) {
  if (!SHOW_DECO) return;
  const style = DECO_STYLE || "geometric";
  if (style === "geometric") { drawDecoTopLeft(doc); drawDecoBottomRight(doc); }
  else if (style === "sidebar") drawDecoSidebar(doc);
  else if (style === "abstract") drawDecoAbstract(doc);
  else if (style === "header-deco") drawDecoHeaderDeco(doc);
  else if (style === "footer-deco") drawDecoFooterDeco(doc);
}

/* ═══════════════════════════════════════════════════
   Page management
   ═══════════════════════════════════════════════════ */

function ensureSpace(doc, y, needed = 24) {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  drawPageDecorations(doc);
  return MT;
}

/* ═══════════════════════════════════════════════════
   Header — title + number, right-aligned
   ═══════════════════════════════════════════════════ */

function drawHeader(doc, docType, docNumber, settings, customTitle) {
  let y = MT;
  const right = rx();

  if (settings.showLogo) {
    const logoData = cleanText(settings.logoImage);
    if (logoData && logoData.startsWith("data:image")) {
      try { doc.addImage(logoData, ML, MT - 2, 18, 18); } catch { /* skip */ }
    }
  }

  if (settings.showDocumentTitle !== false) {
    const title = cleanText(customTitle) || docType;
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(THEME.headerSize);
    doc.setTextColor(...BLUE_PRIMARY);
    doc.text(title, right, y + 8, { align: "right" });
    y += THEME.headerSize * 0.45 + 1;
  }

  const number = cleanText(docNumber);
  if (number) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(12);
    doc.setTextColor(...NUM_CLR);
    doc.text(number, right, y + 2, { align: "right" });
    y += 8;
  }

  return y + 4;
}

/* ═══════════════════════════════════════════════════
   Subtitle — optional project line, centered blue
   ═══════════════════════════════════════════════════ */

function drawSubtitle(doc, subtitle, y) {
  const text = cleanText(subtitle);
  if (!text) return y;
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...BLUE_PRIMARY);
  doc.text(text, PAGE_W / 2, y, { align: "center" });
  return y + 8;
}

/* ═══════════════════════════════════════════════════
   Info block — emitter (left) + dates, client (right)
   With ÉMETTEUR / CLIENT section labels
   ═══════════════════════════════════════════════════ */

function buildEmitterLines(user, settings) {
  const lines = [];
  const name = cleanText(user.name);
  const company = cleanText(user.company);
  if (name && company && name !== company) lines.push(name);
  if (settings.showEmail && cleanText(user.email)) lines.push(cleanText(user.email));
  if (settings.showPhone && cleanText(user.phone)) lines.push(cleanText(user.phone));
  if (settings.showAddress) {
    if (cleanText(user.address)) lines.push(cleanText(user.address));
    const city = [cleanText(user.postalCode), cleanText(user.city)].filter(Boolean).join(" ");
    if (city) lines.push(city);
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

function drawInfoBlock(doc, client, { date, secondDate, secondDateLabel, docKind }, startY, settings) {
  const user = getUser();
  const showEmitter = settings.showCompanyInfo !== false;
  const showClient = settings.showClientInfo !== false;
  if (!showEmitter && !showClient) return startY;

  const gap = 12;
  const colW = (pw() - gap) / 2;
  const leftX = ML;
  const rightEdge = rx();
  let ly = startY;
  let ry = startY;

  if (showEmitter) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(7);
    doc.setTextColor(...BLUE_PRIMARY);
    doc.text("ÉMETTEUR", leftX, ly);
    ly += 5;

    const companyName = cleanText(user.company) || cleanText(user.name) || "Entreprise";
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    doc.text(companyName, leftX, ly);
    ly += 5;

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_SOFT);
    const emitterLines = buildEmitterLines(user, settings);
    emitterLines.forEach(line => {
      const split = doc.splitTextToSize(line, colW);
      split.forEach(s => { doc.text(s, leftX, ly); ly += 3.8; });
    });

    ly += 4;

    if (cleanText(date)) {
      doc.setFont(ACTIVE_FONT, "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...BLUE_PRIMARY);
      doc.text("Date d'émission", leftX, ly);
      doc.setFont(ACTIVE_FONT, "normal");
      doc.setTextColor(...TEXT);
      const dw = doc.getTextWidth("Date d'émission  ");
      doc.text(cleanText(date), leftX + dw, ly);
      ly += 5;
    }

    if (cleanText(secondDate)) {
      doc.setFont(ACTIVE_FONT, "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...BLUE_PRIMARY);
      const label = secondDateLabel || (docKind === "devis" ? "Date de validité" : "Date d'échéance");
      doc.text(label, leftX, ly);
      doc.setFont(ACTIVE_FONT, "normal");
      doc.setTextColor(...TEXT);
      const dw = doc.getTextWidth(label + "  ");
      doc.text(cleanText(secondDate), leftX + dw, ly);
      ly += 5;
    }
  }

  if (showClient) {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(7);
    doc.setTextColor(...BLUE_PRIMARY);
    doc.text("CLIENT", rightEdge, ry, { align: "right" });
    ry += 5;

    const clientName = cleanText(client?.name) || "Client";
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    doc.text(clientName, rightEdge, ry, { align: "right" });
    ry += 5;

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_SOFT);
    const clientLines = buildClientLines(client);
    clientLines.forEach(line => {
      const split = doc.splitTextToSize(line, colW);
      split.forEach(s => { doc.text(s, rightEdge, ry, { align: "right" }); ry += 3.8; });
    });
  }

  if (showEmitter && showClient && THEME.name !== "minimal") {
    const sepX = ML + colW + gap / 2;
    const topY = startY - 1;
    const botY = Math.max(ly, ry) - 2;
    doc.setDrawColor(...LINE_CLR);
    doc.setLineWidth(THEME.name === "premium" ? 0.4 : 0.2);
    doc.line(sepX, topY, sepX, botY);
  }

  let nextY = Math.max(ly, ry) + 8;
  if (settings.showNotes !== false && cleanText(settings.headerNotes)) {
    nextY = drawTextPanel(doc, "Notes", settings.headerNotes, nextY);
  }
  return nextY;
}

/* ═══════════════════════════════════════════════════
   Table — theme-aware rendering
   ═══════════════════════════════════════════════════ */

function normalizedLines(lines = []) {
  return (Array.isArray(lines) ? lines : []).map(line => {
    const qty = toNumber(line?.qty ?? line?.quantity ?? 0);
    const price = toNumber(line?.price ?? line?.unitPrice ?? 0);
    return {
      label: cleanText(line?.label) || "Prestation",
      description: cleanText(line?.description),
      unit: cleanText(line?.unit),
      qty, price,
      amount: qty * price,
    };
  });
}

function buildTableColumns(settings) {
  const cols = [];
  if (settings.showColumnNumber !== false) cols.push({ key: "num", header: "#", width: 8, halign: "center" });
  if (settings.showColumnDesignation !== false) cols.push({ key: "label", header: "Désignation et description", width: "auto" });
  if (settings.showColumnUnit) cols.push({ key: "unit", header: "Unité", width: 16, halign: "center" });
  if (settings.showColumnQuantity !== false) cols.push({ key: "qty", header: "Quantité", width: 16, halign: "center" });
  if (settings.showColumnUnitPrice !== false) cols.push({ key: "price", header: "Prix unitaire", width: 26, halign: "right" });
  if (settings.showColumnAmountHT !== false) cols.push({ key: "ht", header: "Montant HT", width: 28, halign: "right", fontStyle: "bold" });
  if (settings.showColumnAmountTTC) cols.push({ key: "ttc", header: "Montant TTC", width: 28, halign: "right", fontStyle: "bold" });
  if (!cols.length) cols.push({ key: "label", header: "Désignation", width: "auto" });
  return cols;
}

function drawLinesTable(doc, lines, y, settings) {
  const rows = normalizedLines(lines);
  const columns = buildTableColumns(settings);
  const numIdx = columns.findIndex(c => c.key === "num");
  const labelIdx = columns.findIndex(c => c.key === "label");

  const head = [columns.map(c => c.header)];
  const body = rows.map((l, i) => columns.map(c => {
    if (c.key === "num") return String(i + 1);
    if (c.key === "label") {
      let t = l.label;
      if (l.description) t += "\nPrestation de service\n• " + l.description.split("\n").join("\n• ");
      return t;
    }
    if (c.key === "unit") return l.unit || "";
    if (c.key === "qty") return String(l.qty || 0);
    if (c.key === "price") return formatCurrencyPdf(l.price);
    if (c.key === "ht") return formatCurrencyPdf(l.amount);
    if (c.key === "ttc") return formatCurrencyPdf(l.amount);
    return "";
  }));

  const colStyles = {};
  columns.forEach((c, i) => {
    const s = {};
    if (c.width && c.width !== "auto") s.cellWidth = c.width;
    if (c.halign) s.halign = c.halign;
    if (c.fontStyle) s.fontStyle = c.fontStyle;
    s.valign = (c.key === "label") ? "top" : "middle";
    colStyles[i] = s;
  });

  const headFill = THEME.tableHeadFill;
  const headText = THEME.tableHeadTextColor;
  const bw = THEME.tableBorderWidth;

  const tableStartY = y;

  autoTable(doc, {
    startY: y,
    margin: { left: ML, right: MR },
    head, body,
    styles: {
      font: ACTIVE_FONT,
      fontSize: THEME.tableFontSize,
      cellPadding: { top: THEME.tablePadY, bottom: THEME.tablePadY, left: 2, right: 2 },
      textColor: TEXT,
      lineColor: LINE_CLR,
      lineWidth: bw,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: headFill || WHITE,
      textColor: headText,
      fontStyle: "bold",
      fontSize: THEME.tableHeadFontSize,
      lineColor: headFill ? LINE_CLR : BLUE_PRIMARY,
      lineWidth: headFill ? bw : (THEME.name === "minimal" ? 0.3 : bw),
      cellPadding: { top: THEME.tablePadY, bottom: THEME.tablePadY, left: 2, right: 2 },
    },
    alternateRowStyles: THEME.tableAlternate ? { fillColor: ALT_ROW_BG } : undefined,
    columnStyles: colStyles,
    willDrawCell(data) {
      if (data.section === "body") {
        if (numIdx >= 0 && data.column.index === numIdx) {
          data.cell.styles.textColor = BLUE_PRIMARY;
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    didDrawCell(data) {
      if (data.section !== "body") return;
      if (labelIdx < 0 || data.column.index !== labelIdx) return;
      if (data.row.index >= rows.length) return;
      const row = rows[data.row.index];
      if (!row.description) return;

      const cell = data.cell;
      const isAlt = THEME.tableAlternate && data.row.index % 2 === 1;
      const bgColor = isAlt ? ALT_ROW_BG : WHITE;
      doc.setFillColor(...bgColor);
      doc.rect(cell.x + 0.4, cell.y + 0.4, cell.width - 0.8, cell.height - 0.8, "F");

      const maxW = cell.width - 6;
      const tx = cell.x + 3;
      let ty = cell.y + 5;

      doc.setFont(ACTIVE_FONT, "bold");
      doc.setFontSize(THEME.tableFontSize);
      doc.setTextColor(...NUM_CLR);
      const titleLines = doc.splitTextToSize(row.label, maxW);
      doc.text(titleLines, tx, ty);
      ty += titleLines.length * 3.5 + 1.5;

      doc.setFont(ACTIVE_FONT, "italic");
      doc.setFontSize(7);
      doc.setTextColor(...TEXT_SUB);
      doc.text("Prestation de service", tx, ty);
      ty += 4;

      doc.setFont(ACTIVE_FONT, "normal");
      doc.setFontSize(THEME.tableFontSize);
      doc.setTextColor(...TEXT_SOFT);
      const parts = row.description.split("\n").filter(Boolean);
      parts.forEach(part => {
        const bl = doc.splitTextToSize("• " + part.trim(), maxW);
        doc.text(bl, tx, ty);
        ty += bl.length * 3.5;
      });
    },
    didDrawPage() { drawPageDecorations(doc); },
  });

  const tableEndY = doc.lastAutoTable.finalY;

  if (THEME.name === "premium") {
    doc.setDrawColor(...BLUE_PRIMARY);
    doc.setLineWidth(0.7);
    doc.rect(ML, tableStartY, pw(), tableEndY - tableStartY, "S");
  }

  return tableEndY + 4;
}

/* ═══════════════════════════════════════════════════
   Total — prominent bar, TTC-focused
   ═══════════════════════════════════════════════════ */

function getVatMention(settings, fallbackLegal) {
  if (!settings.showVatMention) return "";
  return cleanText(settings.vatMention) || cleanText(fallbackLegal) || "TVA non applicable, art. 293 B du CGI";
}

function drawTotalBar(doc, label, amount, y) {
  const right = rx();
  const barW = Math.round(pw() * 0.48);
  const barX = right - barW;

  if (THEME.totalBarH > 0) {
    const h = THEME.totalBarH;
    const barColor = THEME.name === "premium" ? darken(BLUE_PRIMARY, 0.08) : BLUE_PRIMARY;
    doc.setFillColor(...barColor);
    doc.roundedRect(barX, y, barW, h, 0.8, 0.8, "F");
    const fontSize = THEME.name === "premium" ? 12 : 10;
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(fontSize);
    doc.setTextColor(...WHITE);
    const textY = y + h * 0.62;
    doc.text(label, barX + 5, textY);
    doc.text(formatCurrencyPdf(amount), right - 5, textY, { align: "right" });
    return y + h + 3;
  }

  doc.setDrawColor(...LINE_CLR);
  doc.setLineWidth(0.3);
  doc.line(barX, y, right, y);
  y += 2;
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(10);
  doc.setTextColor(...BLUE_PRIMARY);
  doc.text(label, barX + 2, y + 4);
  doc.setTextColor(...NUM_CLR);
  doc.text(formatCurrencyPdf(amount), right, y + 4, { align: "right" });
  return y + 9;
}

function drawTotalBlock(doc, total, y, settings, fallbackLegal) {
  y = ensureSpace(doc, y, 30);
  const right = rx();
  const barW = Math.round(pw() * 0.48);
  const barX = right - barW;

  const vatMention = getVatMention(settings, fallbackLegal);
  const isTVAExempt = vatMention.includes("293 B") || vatMention.includes("non applicable");

  if (!isTVAExempt) {
    const vatAmount = total * 0.2;
    const ttcAmount = total + vatAmount;

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_SOFT);
    doc.text("Sous-total HT", barX + 4, y + 4);
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setTextColor(...TEXT);
    doc.text(formatCurrencyPdf(total), right - 4, y + 4, { align: "right" });
    y += 7;

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_SOFT);
    doc.text("TVA (20%)", barX + 4, y + 4);
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setTextColor(...TEXT);
    doc.text(formatCurrencyPdf(vatAmount), right - 4, y + 4, { align: "right" });
    y += 8;

    y = drawTotalBar(doc, "Total TTC", ttcAmount, y);
  } else {
    y = drawTotalBar(doc, "Total HT", total, y);
  }

  if (vatMention) {
    doc.setFont(ACTIVE_FONT, "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(vatMention, right, y, { align: "right" });
    y += 5;
  }

  return y + 4;
}

/* ═══════════════════════════════════════════════════
   Text Panel (for CGV, mediator, AGA, notes)
   ═══════════════════════════════════════════════════ */

function drawTextPanel(doc, title, text, y) {
  const content = cleanText(text);
  if (!content) return y;
  const maxW = pw() - 8;
  const lines = doc.splitTextToSize(content, maxW);
  const h = lines.length * 3.8 + 10;
  y = ensureSpace(doc, y, h);

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(7);
  doc.setTextColor(...BLUE_PRIMARY);
  doc.text(title.toUpperCase(), ML + 4, y + 5);

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT);
  doc.text(lines, ML + 4, y + 10);
  return y + h + 3;
}

/* ═══════════════════════════════════════════════════
   Bank rows
   ═══════════════════════════════════════════════════ */

function bankRowsForDocument(user, settings, docKind) {
  const showIban = docKind === "facture" ? settings.showIbanOnInvoices : settings.showIbanOnQuotes;
  const showBic = docKind === "facture" ? settings.showBicOnInvoices : settings.showBicOnQuotes;
  const iban = settings.showIban && showIban ? cleanText(user.iban) : "";
  const bic = settings.showBic && showBic ? cleanText(user.bic) : "";
  const bank = cleanText(user.bankName);
  const rows = [];
  if (bank && (iban || bic)) rows.push({ label: "Banque", value: bank });
  if (iban) rows.push({ label: "IBAN", value: iban });
  if (bic) rows.push({ label: "BIC", value: bic });
  return rows;
}

/* ═══════════════════════════════════════════════════
   Payment & notes — with theme-aware approval box
   ═══════════════════════════════════════════════════ */

function drawPaymentField(doc, label, value, x, y, maxW) {
  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(8);
  doc.setTextColor(...NUM_CLR);
  doc.text(label, x, y);
  const lw = doc.getTextWidth(label + " ");
  doc.setFont(ACTIVE_FONT, "normal");
  doc.setTextColor(...TEXT_SOFT);
  const vLines = doc.splitTextToSize(value, maxW - lw);
  doc.text(vLines[0] || "", x + lw, y);
  for (let i = 1; i < vLines.length; i++) doc.text(vLines[i], x + lw, y + i * 3.5);
  return y + Math.max(1, vLines.length) * 3.5 + 2;
}

function drawApprovalBox(doc, x, y, w, settings) {
  const mention = cleanText(settings.approvalMention) || "Bon pour accord";

  if (THEME.name === "minimal") {
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(9);
    doc.setTextColor(...BLUE_PRIMARY);
    doc.text(mention, x, y + 5);
    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_SOFT);
    doc.text("Signé le : ______________    À : ______________", x, y + 14);
    return y + 22;
  }

  if (THEME.approvalHeaderBar) {
    const boxH = 52;
    doc.setDrawColor(...BLUE_PRIMARY);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, w, boxH, 1.5, 1.5, "S");

    doc.setFillColor(...BLUE_PRIMARY);
    doc.rect(x + 0.5, y + 0.5, w - 1, 11, "F");

    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(9);
    doc.setTextColor(...WHITE);
    doc.text(mention, x + 5, y + 7.5);

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_SOFT);

    doc.text("Signé le :", x + 5, y + 20);
    doc.setDrawColor(...LINE_CLR);
    doc.setLineWidth(0.2);
    doc.line(x + 5 + doc.getTextWidth("Signé le :  "), y + 21, x + w - 5, y + 21);

    doc.text("À :", x + 5, y + 30);
    doc.line(x + 5 + doc.getTextWidth("À :  "), y + 31, x + w - 5, y + 31);

    doc.text("Signature :", x + 5, y + 40);

    return y + boxH + 4;
  }

  const boxH = 42;
  doc.setDrawColor(...LINE_CLR);
  doc.setLineWidth(0.4);
  doc.roundedRect(x, y, w, boxH, 1.5, 1.5, "S");

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...BLUE_PRIMARY);
  doc.text(mention, x + 5, y + 8);

  doc.setFont(ACTIVE_FONT, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...TEXT_SOFT);
  doc.text("Signé le : ______________", x + 5, y + 22);
  doc.text("À : ____________________", x + 5, y + 30);

  return y + boxH + 4;
}

function drawPaymentAndNotes(doc, { docKind, payment, settings }, y) {
  y = ensureSpace(doc, y, 55);
  const user = getUser();
  const leftX = ML;
  const leftW = Math.round(pw() * 0.50);
  const gap = 8;
  const rightX = leftX + leftW + gap;
  const rightW = pw() - leftW - gap;

  doc.setFont(ACTIVE_FONT, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...BLUE_PRIMARY);
  doc.text("Conditions de paiement", leftX, y);
  let payY = y + 7;

  const payText = cleanText(payment) || cleanText(user.paymentTerms) || "À réception";
  payY = drawPaymentField(doc, "Délai de paiement :", payText, leftX, payY, leftW);
  payY = drawPaymentField(doc, "Escompte :", "Pas d'escompte en cas de paiement anticipé", leftX, payY, leftW);
  payY = drawPaymentField(doc, "Moyens de paiement :", "Virement", leftX, payY, leftW);

  const bankRows = bankRowsForDocument(user, settings, docKind);
  if (bankRows.length) {
    payY += 1;
    doc.setFont(ACTIVE_FONT, "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NUM_CLR);
    doc.text("Relevé d'identité Bancaire :", leftX, payY);
    payY += 5;

    bankRows.forEach(row => {
      doc.setFont(ACTIVE_FONT, "normal");
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_SOFT);
      const lw = doc.getTextWidth(row.label + "  ");
      doc.text(row.label, leftX + 4, payY);
      doc.setFont(ACTIVE_FONT, "bold");
      doc.setTextColor(...NUM_CLR);
      doc.text(row.value, leftX + 4 + lw, payY);
      payY += 4.5;
    });
  }

  let rightY = y;
  const showApproval = docKind === "devis"
    ? (settings.showApprovalMention !== false)
    : (settings.showApprovalMention === true);

  if (showApproval) {
    rightY = drawApprovalBox(doc, rightX, rightY, rightW, settings);
  }

  y = Math.max(payY, rightY) + 4;
  y = drawTextPanel(doc, "Conditions générales de vente", settings.termsAndConditions, y);
  y = drawTextPanel(doc, "Mention médiateur", settings.mediatorMention, y);
  if (settings.showAgaMention) y = drawTextPanel(doc, "Mention AGA", settings.agaMention, y);
  y = drawTextPanel(doc, "Notes", settings.footerNotes, y);
  return y;
}

/* ═══════════════════════════════════════════════════
   Footer — theme-aware
   ═══════════════════════════════════════════════════ */

function parseFooterLogos(raw) {
  if (!raw) return [];
  try { const a = JSON.parse(raw); if (Array.isArray(a)) return a.filter(s => typeof s === "string" && s.startsWith("data:image")); } catch {}
  return [];
}

function drawPageFooter(doc, settings) {
  if (!settings.showFooter) return;
  const footerText = cleanText(settings.footerText);
  const logos = parseFooterLogos(settings.footerLogos);
  const pages = doc.getNumberOfPages();

  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);

    if (THEME.footerLine) {
      doc.setDrawColor(...BLUE_PRIMARY);
      doc.setLineWidth(0.4);
      doc.line(ML, 282, rx(), 282);
    }

    if (logos.length) {
      const lh = 10, lw = 18, gap = 4;
      const totalW = logos.length * lw + (logos.length - 1) * gap;
      let lx = PAGE_W / 2 - totalW / 2;
      for (const logo of logos) {
        try { doc.addImage(logo, lx, 271, lw, lh); } catch {}
        lx += lw + gap;
      }
    }

    doc.setFont(ACTIVE_FONT, "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...TEXT_MUTED);
    if (footerText) doc.text(footerText, PAGE_W / 2, 289, { align: "center" });
    if (pages > 1) doc.text("Page " + i + "/" + pages, rx(), 289, { align: "right" });
  }
}

/* ═══════════════════════════════════════════════════
   Document builders
   ═══════════════════════════════════════════════════ */

function totalFromLines(lines, fallback) {
  const rows = normalizedLines(lines);
  return rows.length > 0 ? rows.reduce((s, l) => s + l.amount, 0) : toNumber(fallback);
}

function resolveSettings(pdfSettings) {
  const settings = pdfSettings && typeof pdfSettings === "object" && Object.keys(pdfSettings).length > 0
    ? normalizeDocumentSettings(pdfSettings) : getSettings();
  applyDesignSettings(settings);
  return settings;
}

function buildDevisDoc({ docId, date, client, lines, total, payment, legal, pdfSettings, validityDate, subtitle, title }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  drawPageDecorations(doc);
  let y = drawHeader(doc, "Devis", docId, settings, title);
  y = drawSubtitle(doc, subtitle, y);
  y = drawInfoBlock(doc, client || {}, { date, secondDate: validityDate, secondDateLabel: "Date de validité", docKind: "devis" }, y, settings);
  y = drawLinesTable(doc, rowData, y, settings);
  y = drawTotalBlock(doc, total ?? totalFromLines(rowData, 0), y, settings, legal);
  y = drawPaymentAndNotes(doc, { docKind: "devis", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

function buildFactureDoc({ docId, date, client, amount, status, fromDevis, lines, payment, legal, pdfSettings, dueDate, subtitle, title }) {
  const settings = resolveSettings(pdfSettings);
  const doc = new jsPDF();
  const rowData = normalizedLines(lines);
  drawPageDecorations(doc);
  let y = drawHeader(doc, "Facture", docId, settings, title);
  y = drawSubtitle(doc, subtitle, y);
  y = drawInfoBlock(doc, client || {}, { date, secondDate: dueDate, secondDateLabel: "Date d'échéance", docKind: "facture" }, y, settings);
  y = drawLinesTable(doc, rowData, y, settings);
  const total = totalFromLines(rowData, amount);
  y = drawTotalBlock(doc, total, y, settings, legal);
  y = drawPaymentAndNotes(doc, { docKind: "facture", payment, settings }, y);
  drawPageFooter(doc, settings);
  return doc;
}

/* ═══════════════════════════════════════════════════
   Exports — same interface, no consumer changes needed
   ═══════════════════════════════════════════════════ */

export function generateDevisPdf(params) {
  buildDevisDoc(params).save(cleanText(params.docId) + ".pdf");
}

export function generateFacturePdf(params) {
  buildFactureDoc(params).save(cleanText(params.docId) + ".pdf");
}

export function previewDevisPdf(params) {
  return URL.createObjectURL(buildDevisDoc(params).output("blob"));
}

export function previewFacturePdf(params) {
  return URL.createObjectURL(buildFactureDoc(params).output("blob"));
}

export function getDevisPdfBlob(params) {
  return buildDevisDoc(params).output("blob");
}

export function getFacturePdfBlob(params) {
  return buildFactureDoc(params).output("blob");
}
