// Diagnostic QR-facture côté éditeur : reproduit les conditions du Country
// Pack suisse (backend/src/countries/ch.ts) pour expliquer à l'utilisateur
// pourquoi la QR-facture n'apparaît pas encore, au lieu de la masquer sans mot.

function isChLiIban(value) {
  const compact = (value || "").replace(/\s/g, "").toUpperCase();
  return /^(CH|LI)\d{19}$/.test(compact);
}

// Retourne null si tout est bon (le QR s'affichera), sinon un message d'aide.
// Concerne uniquement les comptes suisses : ailleurs, pas de QR-facture.
export function qrBillHint(user) {
  if (!user || (user.countryCode || "CH") !== "CH") return null;

  const hasSwissAccount = isChLiIban(user.qrIban) || isChLiIban(user.iban);
  const hasAddress = Boolean((user.postalCode || "").trim() && (user.city || "").trim());

  const missing = [];
  if (!hasSwissAccount) missing.push("un IBAN ou QR-IBAN suisse (CHxx…)");
  if (!hasAddress) missing.push("votre code postal et votre ville");

  if (missing.length === 0) return null;
  return `Pour faire apparaître la QR-facture suisse, renseignez ${missing.join(" et ")} dans Réglages.`;
}
