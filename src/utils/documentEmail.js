// Sujet/message par défaut de l'email d'envoi d'un devis/facture. Miroir léger
// de backend/src/domain/documentEmail.ts : le serveur reste la source de vérité
// (il recalcule les valeurs par défaut si le champ est vide), mais on pré-remplit
// l'éditeur pour que l'utilisateur voie et ajuste le texte avant d'envoyer.

function senderName(emitter) {
  // Même priorité que le backend (resolveSenderName) : nom d'expéditeur
  // personnalisé, puis entreprise, puis nom du compte.
  return (emitter?.emailSenderName || emitter?.company || emitter?.name || "").trim();
}

export function defaultEmailSubject(docType, doc, emitter) {
  const label = docType === "devis" ? "Devis" : "Facture";
  const from = senderName(emitter);
  const number = doc?.number || "";
  const head = number ? `${label} ${number}` : label;
  return from ? `${head} — ${from}` : head;
}

export function defaultEmailBody(docType, doc, emitter, client) {
  const currency = doc?.currency || emitter?.defaultCurrency || "CHF";
  const amountValue = Number(doc?.amount) || 0;
  const amount = new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(amountValue);
  const greeting = (client?.contact || client?.name || "Madame, Monsieur").toString().trim() || "Madame, Monsieur";
  const from = senderName(emitter) || "Votre prestataire";
  const number = doc?.number || "";

  const lines =
    docType === "devis"
      ? [
          `Bonjour ${greeting},`,
          "",
          `Vous trouverez ci-joint le devis ${number} d'un montant de ${amount}.`,
          "N'hésitez pas à revenir vers moi pour toute question ou ajustement.",
          "",
          "Dans l'attente de votre retour,",
          from,
        ]
      : [
          `Bonjour ${greeting},`,
          "",
          `Vous trouverez ci-joint la facture ${number} d'un montant de ${amount}.`,
          doc?.payment?.trim() ? `Conditions de paiement : ${doc.payment.trim()}` : "",
          "",
          "Je vous remercie par avance de son règlement.",
          "",
          "Bien cordialement,",
          from,
        ];

  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");
}
