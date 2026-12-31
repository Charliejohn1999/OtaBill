// Destinataire d'un envoi (audit de décembre 2026, SEC-03). Un document part
// à l'adresse de la fiche du client. Quand l'adresse saisie est une autre,
// l'écran le signale avant l'envoi et le serveur exige `confirmRecipient`.

const normalize = (value) => (value || "").trim().toLowerCase();

// Phrase à afficher sous le champ, ou null si l'adresse est celle de la fiche
// (ou pas encore une adresse).
export function otherRecipientNotice(to, client) {
  const typed = normalize(to);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return null;
  const known = normalize(client?.email);
  if (typed === known) return null;
  return known
    ? `Cette adresse n'est pas celle de la fiche du client (${client.email.trim()}). Vérifiez-la avant d'envoyer.`
    : "Ce client n'a pas d'adresse sur sa fiche. Vérifiez celle-ci avant d'envoyer.";
}
