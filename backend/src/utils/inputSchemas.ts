import { MAX_LINE_QUANTITY, MAX_LINE_UNIT_PRICE, TEXT_LIMITS } from "../domain/limits.js";
import { UNIT_CODES } from "../domain/units.js";

// Fragments de schémas d'entrée partagés par les routes. Une seule définition
// par objet : devis, factures, avoirs et aperçus ne peuvent plus diverger sur
// une borne (bornes : domain/limits.ts).

const text = (maxLength: number) => ({ type: ["string", "null"], maxLength });

// Ligne d'un document enregistré : libellé, quantité et prix obligatoires.
export const lineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1, maxLength: TEXT_LIMITS.lineLabel },
    description: text(TEXT_LIMITS.lineDescription),
    quantity: { type: "number", exclusiveMinimum: 0, maximum: MAX_LINE_QUANTITY },
    unitPrice: { type: "number", minimum: 0, maximum: MAX_LINE_UNIT_PRICE },
    vatRateCode: text(TEXT_LIMITS.vatRateCode),
    unit: { type: ["string", "null"], enum: [...UNIT_CODES, null] },
  },
};

// Ligne d'un aperçu PDF : la saisie est en cours (libellé vide, quantité à
// zéro), seules les bornes hautes s'appliquent.
export const previewLineSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", maxLength: TEXT_LIMITS.lineLabel },
    description: text(TEXT_LIMITS.lineDescription),
    quantity: { type: "number", minimum: -MAX_LINE_QUANTITY, maximum: MAX_LINE_QUANTITY },
    unitPrice: { type: "number", minimum: -MAX_LINE_UNIT_PRICE, maximum: MAX_LINE_UNIT_PRICE },
    vatRateCode: text(TEXT_LIMITS.vatRateCode),
    unit: { type: ["string", "null"], enum: [...UNIT_CODES, null] },
  },
};

// Champs facultatifs d'un client (fiche enregistrée et client d'un aperçu).
export const clientFieldProperties = {
  companyName: text(TEXT_LIMITS.name),
  type: text(TEXT_LIMITS.shortCode),
  contact: text(TEXT_LIMITS.contact),
  email: text(TEXT_LIMITS.email),
  phone: text(TEXT_LIMITS.phone),
  address: text(TEXT_LIMITS.addressLine),
  addressLine1: text(TEXT_LIMITS.addressLine),
  addressLine2: text(TEXT_LIMITS.addressLine),
  postalCode: text(TEXT_LIMITS.postalCode),
  city: text(TEXT_LIMITS.city),
  country: text(TEXT_LIMITS.country),
  siret: text(TEXT_LIMITS.identifier),
  registryNumber: text(TEXT_LIMITS.identifier),
  establishmentNumber: text(TEXT_LIMITS.identifier),
  vatNumber: text(TEXT_LIMITS.identifier),
  legalForm: text(TEXT_LIMITS.legalForm),
  registrySource: text(TEXT_LIMITS.shortCode),
  registryExternalId: text(TEXT_LIMITS.externalId),
  registryFetchedAt: text(TEXT_LIMITS.dateText),
  color: text(TEXT_LIMITS.shortCode),
  website: text(TEXT_LIMITS.website),
  isIndividual: { type: "boolean" },
};

// Textes libres des réglages d'un document.
const documentSettingsTextProperties = {
  termsAndConditions: text(TEXT_LIMITS.termsAndConditions),
  mediatorMention: text(TEXT_LIMITS.mention),
  vatMention: text(TEXT_LIMITS.mention),
  approvalMention: text(TEXT_LIMITS.mention),
  footerText: text(TEXT_LIMITS.footerText),
  logoImage: text(700_000),
};

// Réglages d'un document : réglages du compte (PUT /api/settings/documents)
// et réglages propres à un devis ou à une facture (`pdfSettings`).
export const documentSettingsProperties = {
  pdfTheme: { type: "string", enum: ["default"] },
  primaryColor: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
  showLogo: { type: "boolean" },
  showDocumentTitle: { type: "boolean" },
  showVatMention: { type: "boolean" },
  showApprovalMention: { type: "boolean" },
  showEmail: { type: "boolean" },
  showPhone: { type: "boolean" },
  showAddress: { type: "boolean" },
  showIban: { type: "boolean" },
  showBic: { type: "boolean" },
  showSiret: { type: "boolean" },
  showVatNumber: { type: "boolean" },
  showIbanOnQuotes: { type: "boolean" },
  showIbanOnInvoices: { type: "boolean" },
  showBicOnQuotes: { type: "boolean" },
  showBicOnInvoices: { type: "boolean" },
  showFooter: { type: "boolean" },
  showDecorations: { type: "boolean" },
  showCompanyInfo: { type: "boolean" },
  showClientInfo: { type: "boolean" },
  showPaymentTerms: { type: "boolean" },
  showColumnNumber: { type: "boolean" },
  ...documentSettingsTextProperties,
};

// Réglages propres à un document : les clés inconnues sont retirées à la
// validation (removeAdditional), jamais enregistrées.
export const documentPdfSettingsSchema = {
  type: ["object", "null"],
  additionalProperties: false,
  properties: documentSettingsProperties,
};

// Aperçu PDF : saisie en cours, rien n'est enregistré. Les textes sont bornés
// comme à l'enregistrement, le reste est toléré puis ignoré par le rendu.
export const previewClientSchema = {
  type: "object",
  additionalProperties: true,
  maxProperties: 60,
  properties: { name: text(TEXT_LIMITS.name), ...clientFieldProperties },
};

export const previewSettingsSchema = {
  type: "object",
  additionalProperties: true,
  maxProperties: 60,
  properties: documentSettingsTextProperties,
};
