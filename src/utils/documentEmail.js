import { accountCurrency } from "./currency";
// Sujet/message par défaut de l'email d'envoi d'un devis/facture. Miroir léger
// de backend/src/domain/documentEmail.ts : le serveur reste la source de vérité
// (il recalcule les valeurs par défaut si le champ est vide), mais on pré-remplit
// l'éditeur pour que l'utilisateur voie et ajuste le texte avant d'envoyer.

function senderName(emitter) {
  // Même priorité que le backend (resolveSenderName) : nom d'expéditeur
  // personnalisé, puis entreprise, puis nom du compte.
  return (emitter?.emailSenderName || emitter?.company || emitter?.name || "").trim();
}

// Un avoir a son propre texte : il ne demande aucun règlement et nomme la
// facture qu'il corrige (audit de décembre 2026, MAIL-03).
const isCreditNote = (docType, doc) => docType === "facture" && doc?.kind === "CREDIT_NOTE";

export function defaultEmailSubject(docType, doc, emitter) {
  const label = docType === "devis" ? "Devis" : isCreditNote(docType, doc) ? "Avoir" : "Facture";
  const from = senderName(emitter);
  const number = doc?.number || "";
  const base = number ? `${label} ${number}` : label;
  const head = doc?.reminder ? `Relance : ${base.charAt(0).toLowerCase()}${base.slice(1)}` : base;
  return from ? `${head} — ${from}` : head;
}

export function defaultEmailBody(docType, doc, emitter, client) {
  const currency = doc?.currency || accountCurrency(emitter);
  const amountValue = Number(docType === "facture" && doc?.reminder ? doc.outstandingAmount ?? doc.amount : doc?.amount) || 0;
  const amount = new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(amountValue);
  const greeting = (client?.contact || client?.name || "Madame, Monsieur").toString().trim() || "Madame, Monsieur";
  const from = senderName(emitter) || "Votre prestataire";
  const number = doc?.number || "";

  if (isCreditNote(docType, doc)) {
    // Montant négatif en base : écrit sans signe, « avoir » dit le sens.
    const credit = new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(Math.abs(Number(doc?.amount) || 0));
    const related = (doc?.relatedNumber || "").trim();
    return [
      `Bonjour ${greeting},`,
      "",
      related
        ? `Vous trouverez ci-joint l'avoir ${number} d'un montant de ${credit}, établi sur la facture ${related}.`
        : `Vous trouverez ci-joint l'avoir ${number} d'un montant de ${credit}.`,
      related
        ? "Il vient en déduction de cette facture et n'appelle aucun règlement de votre part."
        : "Il n'appelle aucun règlement de votre part.",
      "",
      "Bien cordialement,",
      from,
    ].join("\n");
  }

  // Relance : même document, ton de rappel (devis sans réponse, facture due).
  if (doc?.reminder) {
    const due = doc?.dueLabel ? `, arrivée à échéance le ${doc.dueLabel},` : "";
    const reminderLines = docType === "devis"
      ? [
          `Bonjour ${greeting},`,
          "",
          `Je me permets de revenir vers vous au sujet du devis ${number} d'un montant de ${amount}, que vous trouverez de nouveau ci-joint.`,
          "Avez-vous pu en prendre connaissance ? Je reste disponible pour toute question ou ajustement.",
          "",
          "Bien cordialement,",
          from,
        ]
      : [
          `Bonjour ${greeting},`,
          "",
          `Sauf erreur de ma part, le solde de ${amount} de la facture ${number}${due} reste à régler. Vous la trouverez de nouveau ci-joint.`,
          "Si le règlement est déjà parti, merci de ne pas tenir compte de ce message.",
          "",
          "Bien cordialement,",
          from,
        ];
    return reminderLines.join("\n");
  }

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

