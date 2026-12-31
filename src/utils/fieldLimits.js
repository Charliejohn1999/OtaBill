// Bornes de saisie affichées par les formulaires. Miroir de
// backend/src/domain/limits.ts : le serveur fait foi et refuse (400) ce qui
// dépasse ; ici on empêche simplement de taper au-delà.
// fieldLimits.test.js échoue si les deux fichiers divergent.

export const MAX_LINE_QUANTITY = 1_000_000;
export const MAX_LINE_UNIT_PRICE = 10_000_000;

export const TEXT_LIMITS = {
  name: 200,
  contact: 160,
  email: 254,
  phone: 40,
  website: 200,
  addressLine: 200,
  postalCode: 20,
  city: 120,
  country: 80,
  identifier: 40,
  legalForm: 160,
  shortCode: 40,
  bankName: 120,
  iban: 42,
  bic: 20,
  subtitle: 200,
  clientReference: 100,
  lineLabel: 200,
  lineDescription: 5000,
  paymentTerms: 2000,
  legalMentions: 5000,
};
