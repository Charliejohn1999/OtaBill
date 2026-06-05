export const DOCUMENT_SETTINGS_STORAGE_KEY = "otabill_document_settings";

export const DEFAULT_DOCUMENT_SETTINGS = {
  showDocumentTitle: true,
  termsAndConditions: "",
  headerNotes: "",
  footerNotes: "",
  mediatorMention: "",
  showVatMention: true,
  vatMention: "TVA non applicable, art. 293 B du CGI",
  showAgaMention: false,
  agaMention: "",
  showApprovalMention: true,
  approvalMention: "Bon pour accord",
  showSourceQuoteRef: true,
  showEmail: true,
  showPhone: true,
  showAddress: true,
  showIban: true,
  showBic: true,
  showSiret: true,
  showVatNumber: true,
  showIbanOnQuotes: false,
  showIbanOnInvoices: true,
  showBicOnQuotes: false,
  showBicOnInvoices: true,
  showFooter: true,
  footerText: "Document généré avec OtaBill",
};

const TEXT_FIELDS = new Set([
  "termsAndConditions",
  "headerNotes",
  "footerNotes",
  "mediatorMention",
  "vatMention",
  "agaMention",
  "approvalMention",
  "footerText",
]);

export function normalizeDocumentSettings(settings = {}) {
  const normalized = { ...DEFAULT_DOCUMENT_SETTINGS, ...settings };

  for (const key of Object.keys(DEFAULT_DOCUMENT_SETTINGS)) {
    if (TEXT_FIELDS.has(key)) normalized[key] = normalized[key] || "";
    else normalized[key] = Boolean(normalized[key]);
  }

  return normalized;
}

export function getCachedDocumentSettings() {
  try {
    return normalizeDocumentSettings(JSON.parse(localStorage.getItem(DOCUMENT_SETTINGS_STORAGE_KEY) || "{}"));
  } catch {
    return normalizeDocumentSettings();
  }
}

export function cacheDocumentSettings(settings) {
  const normalized = normalizeDocumentSettings(settings);
  localStorage.setItem(DOCUMENT_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}
