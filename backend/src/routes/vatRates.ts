import type { FastifyPluginAsync } from "fastify";
import { packFor } from "../countries/index.js";

// Taux de TVA en vigueur pour le pays du compte + régime et taux par défaut.
// Consommé par les éditeurs (sélecteur de taux par ligne, totaux HT/TVA/TTC).
export const vatRatesRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request) => {
    const { userId } = request.user;
    const user = await app.prisma.user.findUnique({
      where: { id: userId },
      select: { countryCode: true, vatRegime: true },
    });

    const pack = packFor(user?.countryCode ?? "CH");
    const regime = user?.vatRegime ?? "FRANCHISE";
    const rates = await pack.vatRates(app.prisma);

    return {
      country: pack.code,
      regime,
      defaultCode: pack.defaultVatRateCode(regime),
      exemptionMention: pack.vatExemptionMention(regime),
      rates,
    };
  });
};
