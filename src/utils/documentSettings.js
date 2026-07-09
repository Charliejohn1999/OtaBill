export const DOCUMENT_SETTINGS_STORAGE_KEY = "otabill_document_settings";

export const DEFAULT_DOCUMENT_SETTINGS = {
  pdfTheme: "default",
  primaryColor: "#1A73E8",
  showLogo: true,
  showDocumentTitle: true,
  showCompanyInfo: true,
  showClientInfo: true,
  showPaymentTerms: true,
  showDecorations: true,
  termsAndConditions: "",
  mediatorMention: "",
  showVatMention: true,
  vatMention: "TVA non applicable, art. 293 B du CGI",
  showApprovalMention: true,
  approvalMention: "Bon pour accord",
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
  logoImage: "",
  showColumnNumber: true,
};

const TEXT_FIELDS = new Set([
  "pdfTheme",
  "primaryColor",
  "termsAndConditions",
  "mediatorMention",
  "vatMention",
  "approvalMention",
  "footerText",
  "logoImage",
]);

const BOOLEAN_FIELDS = new Set([
  "showLogo",
  "showDocumentTitle",
  "showCompanyInfo",
  "showClientInfo",
  "showPaymentTerms",
  "showDecorations",
  "showVatMention",
  "showApprovalMention",
  "showEmail",
  "showPhone",
  "showAddress",
  "showIban",
  "showBic",
  "showSiret",
  "showVatNumber",
  "showIbanOnQuotes",
  "showIbanOnInvoices",
  "showBicOnQuotes",
  "showBicOnInvoices",
  "showFooter",
  "showColumnNumber",
]);

const ALLOWED_VALUES = {
  pdfTheme: new Set(["default"]),
};

function normalizeColor(value, fallback) {
  const color = String(value || "").trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

export function normalizeDocumentSettings(settings = {}) {
  const source = settings || {};
  return Object.fromEntries(
    Object.entries(DEFAULT_DOCUMENT_SETTINGS).map(([key, defaultValue]) => {
      const hasValue = Object.prototype.hasOwnProperty.call(source, key);
      const value = hasValue ? source[key] : defaultValue;

      if (key === "primaryColor") return [key, normalizeColor(value, defaultValue)];
      if (ALLOWED_VALUES[key]) {
        const normalized = value == null ? "" : String(value);
        return [key, ALLOWED_VALUES[key].has(normalized) ? normalized : defaultValue];
      }
      if (TEXT_FIELDS.has(key)) return [key, value == null ? "" : String(value)];
      if (BOOLEAN_FIELDS.has(key)) return [key, typeof value === "boolean" ? value : Boolean(value)];
      return [key, value];
    })
  );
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

export function resolveDocumentPdfSettings(docSettings, globalSettings) {
  if (docSettings && typeof docSettings === "object" && Object.keys(docSettings).length > 0) {
    return normalizeDocumentSettings(docSettings);
  }
  return normalizeDocumentSettings(globalSettings);
}
