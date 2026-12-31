// Bornes de saisie communes à l'API REST, aux outils MCP et à l'éditeur
// (miroir côté navigateur : src/utils/fieldLimits.js). Une valeur hors borne
// est refusée à l'entrée (400) : elle n'atteint ni la base, ni le PDF.

// Quantité et prix unitaire d'une ligne, en unités (pas en millièmes ni en
// centimes). Les deux tiennent dans un entier PostgreSQL une fois convertis.
export const MAX_LINE_QUANTITY = 1_000_000;
export const MAX_LINE_UNIT_PRICE = 10_000_000;

// Total TTC d'un document, en centimes : 20 000 000,00. La colonne
// `amountCts` est un entier 32 bits (2 147 483 647 centimes au plus).
export const MAX_DOCUMENT_TOTAL_CTS = 2_000_000_000;

// Longueurs maximales, en caractères. Le gabarit PDF sait mettre en page ces
// tailles ; au-delà, le document déborde ou le rendu devient très lent.
export const TEXT_LIMITS = {
  // Identité d'un client ou de l'émetteur
  name: 200,
  contact: 160,
  email: 254,
  phone: 40,
  website: 200,
  addressLine: 200,
  postalCode: 20,
  city: 120,
  country: 80,
  identifier: 40, // IDE, SIREN, SIRET, numéro de TVA
  legalForm: 160,
  shortCode: 40, // type de client, source de registre, couleur
  externalId: 120,
  bankName: 120,
  iban: 42,
  bic: 20,
  // Documents
  documentNumber: 40,
  dateText: 40,
  dueText: 120,
  paymentMethod: 100,
  subtitle: 200,
  clientReference: 100,
  lineLabel: 200,
  lineDescription: 5000,
  vatRateCode: 30,
  paymentTerms: 2000,
  legalMentions: 5000,
  // Réglages du document
  termsAndConditions: 20_000,
  mention: 1000,
  footerText: 500,
  id: 100,
} as const;

// Erreur de saisie : le gestionnaire d'erreurs HTTP la renvoie telle quelle
// en 400 (statusCode), les outils MCP en font un message d'outil.
export class InputLimitError extends Error {
  readonly statusCode = 400;
  readonly code = "INPUT_LIMIT";
}

// Même format que les montants affichés dans l'application (espaces).
const amountFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function assertDocumentTotalWithinLimit(totalCts: number): void {
  if (!Number.isSafeInteger(totalCts) || Math.abs(totalCts) > MAX_DOCUMENT_TOTAL_CTS) {
    throw new InputLimitError(
      `Le total du document dépasse le maximum accepté (${amountFormat.format(MAX_DOCUMENT_TOTAL_CTS / 100)}). Vérifie les quantités et les prix.`,
    );
  }
}
