// Diagnostic QR-facture côté éditeur : reproduit les conditions du Country
// Pack suisse (backend/src/countries/ch.ts) pour expliquer à l'utilisateur
// pourquoi la QR-facture n'apparaît pas encore, au lieu de la masquer sans mot.

function isValidChLiIban(value) {
  const compact = (value || "").replace(/\s/g, "").toUpperCase();
  // Deux chiffres de contrôle, cinq chiffres d'établissement, puis douze
  // caractères de compte qui peuvent être des lettres (« LI21 0881 0000 2324
  // 013A A », certains comptes suisses).
  if (!/^(CH|LI)\d{7}[0-9A-Z]{12}$/.test(compact)) return false;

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

// Longueurs maximales de l'adresse d'une QR-facture (spec SIX). Mêmes
// valeurs que QR_BILL_LIMITS dans backend/src/countries/ch.ts.
const QR_BILL_LIMITS = { name: 70, street: 70, postalCode: 16, city: 35 };

const firstLine = (value) => String(value || "").split("\n")[0].trim();
const tooLong = (value, max) => [...String(value || "").trim()].length > max;

// Champs trop longs pour la partie paiement, nommés comme à l'écran.
function overLimit(labels, address) {
  return Object.keys(QR_BILL_LIMITS)
    .filter((field) => tooLong(address[field], QR_BILL_LIMITS[field]))
    .map((field) => `${labels[field]} (${QR_BILL_LIMITS[field]} caractères au plus)`);
}

// Retourne null si tout est bon (le QR s'affichera), sinon un message d'aide.
// Concerne uniquement les comptes suisses : ailleurs, pas de QR-facture.
// `client` : le client de la facture en cours, s'il est choisi.
export function qrBillHint(user, client = null) {
  if (!user || (user.countryCode || "CH") !== "CH") return null;

  // Une adresse que la norme refuse bloque l'émission : mieux vaut le dire
  // dès la saisie, en nommant le champ et l'endroit où le corriger.
  const clientIssues = client ? overLimit(
    { name: "le nom du client", street: "la première ligne de son adresse", postalCode: "son code postal", city: "sa ville" },
    { name: client.name, street: firstLine(client.addressLine1 || client.address), postalCode: client.postalCode, city: client.city },
  ) : [];
  if (clientIssues.length > 0) {
    return `La QR-facture suisse ne pourra pas être générée : ${clientIssues.join(", ")}. Raccourcissez dans la fiche du client avant d'émettre.`;
  }
  const emitterIssues = overLimit(
    { name: "le nom de votre entreprise", street: "la première ligne de votre adresse", postalCode: "votre code postal", city: "votre ville" },
    { name: user.company || user.name, street: firstLine(user.address), postalCode: user.postalCode, city: user.city },
  );
  if (emitterIssues.length > 0) {
    return `La QR-facture suisse ne pourra pas être générée : ${emitterIssues.join(", ")}. Raccourcissez dans Réglages avant d'émettre.`;
  }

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
