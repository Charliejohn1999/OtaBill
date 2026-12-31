import { accountCurrency, FALLBACK_CURRENCY } from "./currency";
// Un formateur par devise, mémorisé. Un code inconnu retombe sur la devise
// de repli plutôt que de casser l'affichage (Intl lève sur les codes invalides).
const MONEY_FORMATTERS = new Map();

function moneyFormatter(currency) {
  const code = String(currency || FALLBACK_CURRENCY).trim().toUpperCase();
  if (!MONEY_FORMATTERS.has(code)) {
    let formatter;
    try {
      formatter = new Intl.NumberFormat("fr-FR", { style: "currency", currency: code, maximumFractionDigits: 0 });
    } catch {
      formatter = new Intl.NumberFormat("fr-FR", { style: "currency", currency: FALLBACK_CURRENCY, maximumFractionDigits: 0 });
    }
    MONEY_FORMATTERS.set(code, formatter);
  }
  return MONEY_FORMATTERS.get(code);
}

const STATUS = {
  PAID: new Set(["payé", "payée", "paye", "paid", "réglée", "reglee"]),
  DRAFT: new Set(["brouillon", "draft"]),
  SENT: new Set(["envoyé", "envoyée", "envoye", "sent"]),
  ACCEPTED: new Set(["accepté", "accepte", "accepted"]),
  OVERDUE: new Set(["retard", "en retard", "overdue"]),
};

const FRENCH_MONTHS = {
  "jan.": 0,
  janvier: 0,
  "fév.": 1,
  fev: 1,
  février: 1,
  fevrier: 1,
  mars: 2,
  "avr.": 3,
  avril: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  "juil.": 6,
  août: 7,
  aout: 7,
  "sept.": 8,
  septembre: 8,
  "oct.": 9,
  octobre: 9,
  "nov.": 10,
  novembre: 10,
  "déc.": 11,
  dec: 11,
  décembre: 11,
  decembre: 11,
};

export function toMoneyNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string") return 0;

  const cleaned = value
    .trim()
    .replace(/[\s\u00a0]/g, "")
    .replace(/[^0-9,.-]/g, "");

  if (!cleaned) return 0;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized = cleaned;

  if (lastComma > -1 && lastDot > -1) {
    normalized = lastComma > lastDot
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");
  } else if (lastComma > -1) {
    normalized = cleaned.replace(",", ".");
  }

  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

export function formatMoney(value, currency) {
  return moneyFormatter(currency).format(toMoneyNumber(value));
}

export function safeText(value, fallback = "—") {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function normalizeStatus(status) {
  return safeText(status, "").toLowerCase();
}

function isPaid(doc) {
  return STATUS.PAID.has(normalizeStatus(doc?.status));
}

function isDraft(doc) {
  return STATUS.DRAFT.has(normalizeStatus(doc?.status));
}

function isSentQuote(doc) {
  return STATUS.SENT.has(normalizeStatus(doc?.status));
}

function isAcceptedQuote(doc) {
  return STATUS.ACCEPTED.has(normalizeStatus(doc?.status));
}

function parseFrenchDate(text) {
  const match = text.match(/^(\d{1,2})\s+([\p{L}.]+)\s+(\d{4})$/u);
  if (!match) return null;

  const day = Number(match[1]);
  const month = FRENCH_MONTHS[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (!Number.isInteger(day) || month === undefined || !Number.isInteger(year)) return null;

  const date = new Date(year, month, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const text = safeText(value, "");
  if (!text) return null;

  const frenchDate = parseFrenchDate(text);
  if (frenchDate) return frenchDate;

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function getDueDate(invoice) {
  return parseDate(invoice?.dueDate || invoice?.due || invoice?.echeance || invoice?.due_at);
}

function isOverdueInvoice(invoice, now) {
  if (isPaid(invoice) || isDraft(invoice)) return false;
  if (STATUS.OVERDUE.has(normalizeStatus(invoice?.status))) return true;

  const dueDate = getDueDate(invoice);
  return Boolean(dueDate && startOfDay(dueDate) < startOfDay(now));
}

function getInvoiceStatus(invoice, now) {
  if (isPaid(invoice)) return "payée";
  if (isOverdueInvoice(invoice, now)) return "en retard";
  if (isDraft(invoice)) return "brouillon";
  return "envoyée";
}

function sumAmounts(docs) {
  return docs.reduce((total, doc) => total + toMoneyNumber(doc?.amount), 0);
}

function findClientName(clients, clientId) {
  return safeText(clients.find((client) => client?.id === clientId)?.name);
}

function getDocDate(doc) {
  return parseDate(doc?.date || doc?.createdAt || doc?.created_at) || new Date(0);
}

function getMovementStatus(doc, kind, now) {
  if (kind === "Facture") return getInvoiceStatus(doc, now);
  return safeText(doc?.status, "brouillon");
}

function getQuoteToInvoice(devis, factures) {
  return devis.find((quote) => {
    if (!isAcceptedQuote(quote)) return false;
    return !factures.some((invoice) => invoice?.fromDevis === quote?.id);
  });
}

function hasIncompleteCompanySettings(user = {}) {
  // La mention légale est facultative : celle de TVA vient du pays du compte.
  const required = ["company", "address", "postalCode", "city", "paymentTerms"];
  return required.some((field) => !safeText(user[field], ""));
}

function makeActions({ overdueInvoices, sentQuotes, acceptedQuoteToInvoice, settingsIncomplete, clients, go, displayCurrency }) {
  const actions = [];

  if (overdueInvoices[0]) {
    const invoice = overdueInvoices[0];
    actions.push({
      label: `Relancer ${safeText(invoice.number, "la facture")}`,
      detail: `${findClientName(clients, invoice.clientId)} · ${formatMoney(invoice.amount, invoice.currency || displayCurrency)}`,
      tone: "red",
      onClick: () => go("facture-edit", invoice.id),
    });
  }

  if (sentQuotes[0]) {
    const quote = sentQuotes[0];
    actions.push({
      label: `Relancer ${safeText(quote.number, "le devis")}`,
      detail: `${findClientName(clients, quote.clientId)} · ${formatMoney(quote.amount, quote.currency || displayCurrency)}`,
      tone: "accent",
      onClick: () => go("devis-edit", quote.id),
    });
  }

  if (acceptedQuoteToInvoice) {
    actions.push({
      label: "Créer une facture depuis un devis accepté",
      detail: `${safeText(acceptedQuoteToInvoice.number)} · ${findClientName(clients, acceptedQuoteToInvoice.clientId)}`,
      tone: "green",
      onClick: () => go("facture-new", null, { fromDevis: acceptedQuoteToInvoice.id }),
    });
  }

  if (settingsIncomplete) {
    actions.push({
      label: "Compléter les paramètres société",
      detail: "Quelques infos utiles pour des documents nickel.",
      tone: "amber",
      onClick: () => go("settings"),
    });
  }

  return actions;
}

function makeSummary({ unpaidInvoices, unpaidTotal, overdueInvoices, sentQuotes, displayCurrency }) {
  const lines = [];

  if (unpaidInvoices.length > 0) {
    lines.push(`Tu as ${unpaidInvoices.length} facture${unpaidInvoices.length > 1 ? "s" : ""} à encaisser pour ${formatMoney(unpaidTotal, displayCurrency)}.`);
  } else {
    lines.push("Rien à encaisser pour l'instant. Respire, c'est propre.");
  }

  if (overdueInvoices.length === 0) {
    lines.push("Aucun retard de paiement. Nickel.");
  } else {
    lines.push(`${overdueInvoices.length} facture${overdueInvoices.length > 1 ? "s" : ""} en retard à relancer.`);
  }

  if (sentQuotes.length > 0) {
    lines.push(`${sentQuotes.length} devis ${sentQuotes.length > 1 ? "sont" : "est"} encore en attente de réponse.`);
  }

  return lines;
}

function makeMotivation({ overdueInvoices, sentQuotes, unpaidInvoices }) {
  if (overdueInvoices.length > 0) return "Quelques relances à faire, chef.";
  if (sentQuotes.length > 0) return "Des devis attendent une réponse.";
  if (unpaidInvoices.length === 0) return "Clean. Rien à relancer aujourd'hui.";
  return "Ça avance. Garde le rythme, sans te cramer.";
}

function makeMovements({ devis, factures, clients, now, displayCurrency }) {
  const quoteMovements = devis.map((quote) => ({ doc: quote, kind: "Devis" }));
  const invoiceMovements = factures.map((invoice) => ({ doc: invoice, kind: "Facture" }));

  return [...quoteMovements, ...invoiceMovements]
    .sort((a, b) => getDocDate(b.doc) - getDocDate(a.doc))
    .slice(0, 6)
    .map(({ doc, kind }) => ({
      id: doc?.id,
      kind,
      number: safeText(doc?.number, kind === "Facture" ? "Brouillon" : "—"),
      client: findClientName(clients, doc?.clientId),
      amount: formatMoney(doc?.amount, doc?.currency || displayCurrency),
      currency: doc?.currency || displayCurrency,
      status: getMovementStatus(doc, kind, now),
      date: safeText(doc?.date),
      route: kind === "Devis" ? "devis-edit" : "facture-edit",
      invoice: kind === "Facture" ? doc : null,
    }));
}

export function getDashboardUserName(user = {}) {
  const name = safeText(user?.name, "");
  if (name) return name.split(/\s+/)[0];

  const emailName = safeText(user?.email, "").split("@")[0];
  return emailName || "vous";
}

export function getDashboardStats({ clients = [], devis = [], factures = [], user = {}, go = () => {}, now = new Date() }) {
  // Les agrégats sont affichés dans la devise du compte ; chaque document
  // individuel garde la sienne.
  const displayCurrency = accountCurrency(user);
  const paidInvoices = factures.filter(isPaid);
  const unpaidInvoices = factures.filter((invoice) => !isPaid(invoice) && !isDraft(invoice));
  const sentQuotes = devis.filter(isSentQuote);
  const overdueInvoices = factures.filter((invoice) => isOverdueInvoice(invoice, now));
  const acceptedQuoteToInvoice = getQuoteToInvoice(devis, factures);
  const unpaidTotal = sumAmounts(unpaidInvoices);
  const cashedTotal = sumAmounts(paidInvoices);
  const totalPipeline = cashedTotal + unpaidTotal;
  const paidRatio = totalPipeline > 0 ? Math.round((cashedTotal / totalPipeline) * 100) : 0;
  const settingsIncomplete = hasIncompleteCompanySettings(user);

  const refusedQuotes = devis.filter((d) => normalizeStatus(d?.status) === "refusé");
  const draftQuotes = devis.filter(isDraft);

  const pipeline = [
    { key: "brouillon", label: "Brouillon", count: draftQuotes.length, amount: sumAmounts(draftQuotes), color: "var(--text-muted)" },
    { key: "envoyé", label: "Envoyé", count: sentQuotes.length, amount: sumAmounts(sentQuotes), color: "var(--info)" },
    { key: "accepté", label: "Accepté", count: devis.filter(isAcceptedQuote).length, amount: sumAmounts(devis.filter(isAcceptedQuote)), color: "var(--success)" },
    { key: "refusé", label: "Refusé", count: refusedQuotes.length, amount: sumAmounts(refusedQuotes), color: "var(--danger)" },
  ];

  const clientRevenue = new Map();
  for (const inv of paidInvoices) {
    const cid = inv?.clientId;
    if (!cid) continue;
    clientRevenue.set(cid, (clientRevenue.get(cid) || 0) + toMoneyNumber(inv?.amount));
  }
  const topClients = [...clientRevenue.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([cid, revenue]) => ({ name: findClientName(clients, cid), revenue }));

  return {
    userName: getDashboardUserName(user),
    motivation: makeMotivation({ overdueInvoices, sentQuotes, unpaidInvoices }),
    paidRatio,
    pipeline,
    topClients,
    cards: [
      {
        key: "cashed",
        label: "CA encaissé",
        value: formatMoney(cashedTotal, displayCurrency),
        detail: `${paidInvoices.length} facture${paidInvoices.length > 1 ? "s" : ""} payée${paidInvoices.length > 1 ? "s" : ""}`,
        tone: "green",
      },
      {
        key: "to_cash",
        label: "À encaisser",
        value: formatMoney(unpaidTotal, displayCurrency),
        detail: `${unpaidInvoices.length} facture${unpaidInvoices.length > 1 ? "s" : ""} à suivre`,
        tone: "accent",
      },
      {
        key: "quotes",
        label: "Devis en attente",
        value: String(sentQuotes.length),
        detail: sentQuotes.length ? "Une réponse peut débloquer la suite" : "Aucun devis en attente",
        tone: "amber",
      },
      {
        key: "late",
        label: "Factures en retard",
        value: String(overdueInvoices.length),
        detail: overdueInvoices.length ? "À relancer tranquillement" : "Rien à relancer aujourd'hui",
        tone: "red",
      },
    ],
    actions: makeActions({ overdueInvoices, sentQuotes, acceptedQuoteToInvoice, settingsIncomplete, clients, go, displayCurrency }),
    movements: makeMovements({ devis, factures, clients, now, displayCurrency }),
    summary: makeSummary({ unpaidInvoices, unpaidTotal, overdueInvoices, sentQuotes, displayCurrency }),
  };
}
