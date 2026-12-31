import { baseIssueIssues, vatRatesFor } from "./shared.js";
import type { CountryPack, IssueValidationInput, VatRegime } from "./types.js";

// France : TVA CGI (franchise en base art. 293 B), pas d'arrondi espèces,
// identification d'entreprise par SIREN/SIRET.
export const frPack: CountryPack = {
  code: "FR",
  currency: "EUR",
  locale: "fr-FR",
  companyIdLabel: "SIREN/SIRET",
  documentIdLabel: "N° SIRET",
  countryNames: ["fr", "france"],
  // L'escompte pour paiement anticipé est une mention obligatoire des
  // factures françaises (code de commerce, art. L441-9).
  paymentLabels: {
    delay: "Délai de paiement",
    earlyPayment: { label: "Escompte", text: "Pas d’escompte en cas de paiement anticipé" },
  },

  vatRates(prisma, at = new Date()) {
    return vatRatesFor(prisma, "FR", at, this.locale);
  },

  defaultVatRateCode(regime: VatRegime) {
    return regime === "ASSUJETTI" ? "STANDARD" : "ZERO";
  },

  vatExemptionMention(regime: VatRegime) {
    if (regime === "ASSUJETTI") return null;
    return "TVA non applicable, art. 293 B du CGI.";
  },

  roundCashTotalCents(cents: number) {
    return cents;
  },

  validateForIssue(input: IssueValidationInput): string[] {
    const issues = baseIssueIssues(input);
    if ((input.emitter?.vatRegime ?? "FRANCHISE") === "ASSUJETTI") {
      const vatId = (input.emitter?.vatNumber ?? "").replace(/\s/g, "").toUpperCase();
      if (!/^FR[0-9A-Z]{2}\d{9}$/.test(vatId)) {
        issues.push("Assujetti à la TVA : le numéro de TVA intracommunautaire (FRxx…) est obligatoire (Réglages > Profil).");
      }
      if (input.lines?.some((l) => l.vatRatePpm === null || l.vatRatePpm === undefined)) {
        issues.push("Chaque ligne doit porter un taux de TVA.");
      }
    }
    return issues;
  },

  // France : pas de section paiement dédiée pour l'instant (le RIB reste
  // affiché par le template) ; le lien de paiement viendra en V1.5.
  paymentSection() {
    return null;
  },
};
