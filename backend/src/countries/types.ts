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
}
