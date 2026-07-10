// Diagnostic QR-facture côté éditeur : reproduit les conditions du Country
// Pack suisse (backend/src/countries/ch.ts) pour expliquer à l'utilisateur
// pourquoi la QR-facture n'apparaît pas encore, au lieu de la masquer sans mot.

function isValidChLiIban(value) {
  const compact = (value || "").replace(/\s/g, "").toUpperCase();
  if (!/^(CH|LI)\d{19}$/.test(compact)) return false;

  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (const character of rearranged) {
    const numeric = character >= "A" && character <= "Z"
      ? String(character.charCodeAt(0) - 55)
      : character;
    for (const digit of numeric) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }
  return remainder === 1;
}

// Retourne null si tout est bon (le QR s'affichera), sinon un message d'aide.
// Concerne uniquement les comptes suisses : ailleurs, pas de QR-facture.
export function qrBillHint(user) {
  if (!user || (user.countryCode || "CH") !== "CH") return null;

  // Même règle que le backend : un QR-IBAN invalide ne bloque pas l'usage
  // d'un IBAN suisse valide.
  const hasSwissAccount = isValidChLiIban(user.qrIban) || isValidChLiIban(user.iban);
  const hasAddress = Boolean((user.postalCode || "").trim() && (user.city || "").trim());

  const missing = [];
  if (!hasSwissAccount) missing.push("un IBAN ou QR-IBAN suisse valide");
  if (!hasAddress) missing.push("votre code postal et votre ville");

  if (missing.length === 0) return null;
  return `Pour faire apparaître la QR-facture suisse, renseignez ${missing.join(" et ")} dans Réglages.`;
}
