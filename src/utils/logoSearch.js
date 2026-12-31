// Une recherche de logo sans résultat est retentée après ce délai : un site
// peut avoir été en panne, ou le client a depuis mis un logo en ligne.
export const LOGO_RETRY_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

// Dit si OtaBill doit chercher d'office le logo d'un client. Une personne
// privée n'est jamais cherchée sur le web (audit de décembre 2026, SEC-04) :
// ni site deviné à partir de son nom, ni moteur de recherche.
export function needsLogoSearch(client, now = Date.now()) {
  if (!client || client.isIndividual) return false;
  if (!client.logoSource) return true;
  if (client.logoSource !== "none") return false;
  const last = Date.parse(client.logoUpdatedAt || "");
  return !Number.isFinite(last) || now - last > LOGO_RETRY_AFTER_MS;
}
