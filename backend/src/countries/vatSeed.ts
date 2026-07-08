// Source de vérité TypeScript des taux de TVA seedés. La migration SQL
// 20260708100000_domain_refactor_status_cents_vat en est le miroir : toute
// évolution de taux se fait par une nouvelle migration de données ET une mise
// à jour de ce fichier (utilisé par les tests de conformité, qui échouent en
// cas de divergence de structure).

export type VatSeedRow = {
  id: string;
  country: "CH" | "FR";
  code: string;
  ratePpm: number;
  validFrom: string; // ISO date
  validTo: string | null;
  labels: Record<string, string>;
};

export const VAT_SEED: VatSeedRow[] = [
  // Suisse — depuis le 01.01.2024 (relèvement AVS)
  { id: "vat_ch_standard_2024", country: "CH", code: "STANDARD", ratePpm: 81000, validFrom: "2024-01-01", validTo: null, labels: { fr: "Taux normal", de: "Normalsatz" } },
  { id: "vat_ch_reduced_2024", country: "CH", code: "REDUCED", ratePpm: 26000, validFrom: "2024-01-01", validTo: null, labels: { fr: "Taux réduit", de: "Reduzierter Satz" } },
  { id: "vat_ch_lodging_2024", country: "CH", code: "LODGING", ratePpm: 38000, validFrom: "2024-01-01", validTo: null, labels: { fr: "Taux hébergement", de: "Sondersatz Beherbergung" } },
  { id: "vat_ch_zero", country: "CH", code: "ZERO", ratePpm: 0, validFrom: "2018-01-01", validTo: null, labels: { fr: "Exonéré / hors champ", de: "Befreit" } },
  // Suisse — 2018-2023
  { id: "vat_ch_standard_2018", country: "CH", code: "STANDARD", ratePpm: 77000, validFrom: "2018-01-01", validTo: "2023-12-31", labels: { fr: "Taux normal", de: "Normalsatz" } },
  { id: "vat_ch_reduced_2018", country: "CH", code: "REDUCED", ratePpm: 25000, validFrom: "2018-01-01", validTo: "2023-12-31", labels: { fr: "Taux réduit", de: "Reduzierter Satz" } },
  { id: "vat_ch_lodging_2018", country: "CH", code: "LODGING", ratePpm: 37000, validFrom: "2018-01-01", validTo: "2023-12-31", labels: { fr: "Taux hébergement", de: "Sondersatz Beherbergung" } },
  // France — depuis le 01.01.2014
  { id: "vat_fr_standard_2014", country: "FR", code: "STANDARD", ratePpm: 200000, validFrom: "2014-01-01", validTo: null, labels: { fr: "Taux normal" } },
  { id: "vat_fr_intermediate_2014", country: "FR", code: "INTERMEDIATE", ratePpm: 100000, validFrom: "2014-01-01", validTo: null, labels: { fr: "Taux intermédiaire" } },
  { id: "vat_fr_reduced_2014", country: "FR", code: "REDUCED", ratePpm: 55000, validFrom: "2014-01-01", validTo: null, labels: { fr: "Taux réduit" } },
  { id: "vat_fr_super_reduced_2014", country: "FR", code: "SUPER_REDUCED", ratePpm: 21000, validFrom: "2014-01-01", validTo: null, labels: { fr: "Taux particulier" } },
  { id: "vat_fr_zero", country: "FR", code: "ZERO", ratePpm: 0, validFrom: "2014-01-01", validTo: null, labels: { fr: "Exonéré / hors champ" } },
];
