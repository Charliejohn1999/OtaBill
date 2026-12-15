// Fiche client créée par un assistant connecté (MCP) et pas encore vérifiée
// par l'utilisateur (audit de décembre 2026, IA-01). Tant qu'elle ne l'est
// pas, le serveur refuse tout envoi vers elle depuis une connexion.

export function clientNeedsReview(client) {
  return Boolean(client?.assistantCreatedAt && !client.assistantReviewedAt);
}

// Texte du bandeau de la fiche, ou null quand il n'y a rien à vérifier.
export function clientReviewNotice(client) {
  if (!clientNeedsReview(client)) return null;
  const created = new Date(client.assistantCreatedAt);
  const day = Number.isNaN(created.getTime())
    ? ""
    : ` le ${created.toLocaleDateString("fr-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" })}`;
  const app = String(client.assistantName || "").trim();
  const author = app ? `L'application connectée « ${app} »` : "Une application connectée";
  const email = String(client.email || "").trim();
  const check = email
    ? `Vérifiez son nom et son adresse (${email})`
    : "Vérifiez son nom et ajoutez son adresse e-mail";
  return `${author} a créé cette fiche${day}. ${check} : d'ici là, aucun document ne lui est envoyé depuis l'assistant.`;
}
