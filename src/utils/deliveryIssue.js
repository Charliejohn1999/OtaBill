import { formatListDate } from "./documentDeadline";

// E-mail non remis (audit de décembre 2026, MAIL-01) : le dernier e-mail parti
// pour le document a été rejeté par la messagerie du destinataire. Le serveur
// le déduit du journal des envois (`deliveryIssue` sur le devis ou la facture).

export const UNDELIVERED_LABEL = "Non remis";
export const RESEND_LABEL = "Corriger l'adresse et renvoyer";

export function undeliveredSummary(issue) {
  if (!issue) return "";
  return `La messagerie de ${issue.toEmail} a rejeté l'e-mail du ${formatListDate(issue.sentAt)}.`;
}

// Proposer d'enregistrer l'adresse corrigée sur la fiche du client : seulement
// si elle diffère de celle qui a été rejetée et de celle de la fiche.
export function shouldOfferClientEmailUpdate(issue, to, client) {
  const next = (to || "").trim().toLowerCase();
  if (!issue || !client?.id || !next.includes("@")) return false;
  return next !== (issue.toEmail || "").trim().toLowerCase() && next !== (client.email || "").trim().toLowerCase();
}
