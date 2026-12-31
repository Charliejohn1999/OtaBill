// Contrat unique des Country Packs. Le cœur applicatif n'importe que ce
// module et le registre (index.ts) — jamais un pack directement.
//
// Règle d'architecture (vérifiée en CI par scripts/check-country-isolation.sh) :
// src/countries/ est le SEUL endroit du backend où une logique peut dépendre
// du pays. Ajouter un pays = ajouter un module ici + seeder ses taux,
// zéro modification du cœur.

export type CountryCode = "CH" | "FR";

export type VatRate = {
  code: string; // STANDARD | REDUCED | LODGING | INTERMEDIATE | SUPER_REDUCED | ZERO
  ratePpm: number; // 81000 = 8,1 %
  label: string; // libellé dans la locale du pack
};

// Régimes TVA reconnus par les packs. Chaîne libre en base pour rester
// extensible (TDFN suisse, débits/encaissements FR…).
export type VatRegime = "FRANCHISE" | "ASSUJETTI" | string;

export interface CountryPack {
  readonly code: CountryCode;
  readonly currency: string; // devise par défaut du pays
  readonly locale: string; // locale des documents par défaut
  readonly companyIdLabel: string; // "IDE/UID" (CH), "SIREN/SIRET" (FR)
  // Libellé imprimé devant l'identifiant entreprise sur les PDF.
  readonly documentIdLabel: string; // "N° IDE" (CH), "N° SIRET" (FR)
  // Noms du pays acceptés dans une adresse saisie librement (client).
  readonly countryNames: readonly string[];
  // Libellés du bloc « Conditions de paiement » des PDF. `earlyPayment` est
  // la mention d'escompte que le pays exige sur ses factures (France) ; null
  // quand le pays n'en demande aucune (Suisse) : le PDF n'imprime alors rien.
  readonly paymentLabels: PaymentLabels;

  // Taux de TVA en vigueur à une date donnée, lus depuis VatRateSchedule.
  vatRates(prisma: any, at?: Date): Promise<VatRate[]>;

  // Taux par défaut d'une ligne selon le régime du compte
  // (franchise → ZERO, assujetti → STANDARD).
  defaultVatRateCode(regime: VatRegime): string;

  // Mention légale d'exonération à afficher sur les documents quand le
  // régime l'exige, null sinon.
  vatExemptionMention(regime: VatRegime): string | null;

  // Arrondi du total « espèces » du pays (CH : 5 centimes). Les totaux
  // exacts restent en centimes ; cet arrondi est une option d'affichage.
  roundCashTotalCents(cents: number): number;

  // Section paiement du PDF pour une facture : QR-facture (CH), affichage
  // bancaire classique ou rien. null si les informations de paiement du
  // compte ne permettent pas d'en produire une.
  paymentSection(input: PaymentSectionInput): PaymentSectionSpec | null;

  // Contrôle pré-émission : liste des problèmes qui empêchent d'émettre le
  // document dans ce pays. Vide = conforme. C'est le « contrôle pré-envoi »
  // version règles ; l'explication pédagogique IA viendra par-dessus.
  validateForIssue(input: IssueValidationInput): string[];
}

export type PaymentLabels = {
  delay: string;
  earlyPayment: { label: string; text: string } | null;
};

export type IssueValidationInput = {
  emitter: {
    name?: string | null;
    company?: string | null;
    address?: string | null;
    postalCode?: string | null;
    city?: string | null;
    vatNumber?: string | null;
    vatRegime?: string | null;
    iban?: string | null;
    qrIban?: string | null;
    defaultCurrency?: string | null;
    country?: string | null;
  };
  client?: {
    name?: string | null;
    address?: string | null;
    addressLine1?: string | null;
    postalCode?: string | null;
    city?: string | null;
    country?: string | null;
  } | null;
  lines: Array<{ label?: string | null; vatRatePpm?: number | null }>;
  document?: {
    number: string;
    kind?: string | null;
    amountCts: number;
    currency: string;
  };
};

export type PaymentSectionInput = {
  emitter: {
    name?: string | null;
    company?: string | null;
    address?: string | null;
    postalCode?: string | null;
    city?: string | null;
    iban?: string | null;
    qrIban?: string | null;
    defaultCurrency?: string | null;
    // Pays du profil (texte libre ou code ISO) : pays du créancier.
    country?: string | null;
  };
  client?: {
    name?: string | null;
    address?: string | null;
    addressLine1?: string | null;
    postalCode?: string | null;
    city?: string | null;
    country?: string | null;
  } | null;
  document: {
    number: string;
    amountCts: number;
    currency: string;
  };
};

// Adresse structurée d'une partie de la QR-facture : code postal et ville
// dans deux champs, jamais réunis en une ligne.
export type PaymentSectionParty = { name: string; street: string; postalCode: string; city: string; country: string };

// Spec sérialisée telle quelle vers le pdf-service (champ paymentSection).
export type PaymentSectionSpec = {
  type: "qr_bill";
  account: string;
  creditor: PaymentSectionParty;
  amount: string | null;
  currency: string;
  reference: string | null;
  additionalInformation: string | null;
  debtor: PaymentSectionParty | null;
  language: string;
};
