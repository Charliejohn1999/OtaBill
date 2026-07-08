import { roundToFiveCents } from "../domain/money.js";
import { vatRatesFor } from "./shared.js";
import type { CountryPack, VatRegime } from "./types.js";

// Suisse : TVA LTVA (franchise sous 100 000 CHF de CA), arrondi commercial
// à 5 centimes, identification d'entreprise par IDE/UID.
export const chPack: CountryPack = {
  code: "CH",
  currency: "CHF",
  locale: "fr-CH",
  companyIdLabel: "IDE/UID",

  vatRates(prisma, at = new Date()) {
    return vatRatesFor(prisma, "CH", at, this.locale);
  },

  defaultVatRateCode(regime: VatRegime) {
    return regime === "ASSUJETTI" ? "STANDARD" : "ZERO";
  },

  vatExemptionMention(regime: VatRegime) {
    if (regime === "ASSUJETTI") return null;
    return "TVA non applicable — prestataire non assujetti (art. 10 LTVA).";
  },

  roundCashTotalCents(cents: number) {
    return roundToFiveCents(cents);
  },
};
