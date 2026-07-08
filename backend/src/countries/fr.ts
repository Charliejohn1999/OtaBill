import { vatRatesFor } from "./shared.js";
import type { CountryPack, VatRegime } from "./types.js";

// France : TVA CGI (franchise en base art. 293 B), pas d'arrondi espèces,
// identification d'entreprise par SIREN/SIRET.
export const frPack: CountryPack = {
  code: "FR",
  currency: "EUR",
  locale: "fr-FR",
  companyIdLabel: "SIREN/SIRET",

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

  // France : pas de section paiement dédiée pour l'instant (le RIB reste
  // affiché par le template) ; le lien de paiement viendra en V1.5.
  paymentSection() {
    return null;
  },
};
