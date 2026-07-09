import { fromCents } from "./money.js";

// Contenu par défaut de l'email d'envoi d'un devis/facture. L'utilisateur peut
// surcharger le sujet et le message dans l'éditeur ; ces valeurs servent de
// pré-remplissage et de repli.

type DocForEmail = {
  number: string;
  amountCts: number;
  payment?: string | null;
};

type EmitterForEmail = {
  name?: string | null;
  company?: string | null;
  defaultCurrency?: string | null;
};

type ClientForEmail = {
  name?: string | null;
  contact?: string | null;
};

function formatAmount(cts: number, currency: string) {
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(fromCents(cts));
}

function senderName(emitter: EmitterForEmail) {
  return (emitter.company || emitter.name || "").trim();
}

export function defaultEmailSubject(docType: "devis" | "facture", doc: DocForEmail, emitter: EmitterForEmail) {
  const label = docType === "devis" ? "Devis" : "Facture";
  const from = senderName(emitter);
  return from ? `${label} ${doc.number} — ${from}` : `${label} ${doc.number}`;
}

export function defaultEmailBody(
  docType: "devis" | "facture",
  doc: DocForEmail,
  emitter: EmitterForEmail,
  client: ClientForEmail,
) {
  const currency = emitter.defaultCurrency || "CHF";
  const amount = formatAmount(doc.amountCts, currency);
  const greeting = client.contact?.trim() || client.name?.trim() || "Madame, Monsieur";
  const from = senderName(emitter) || "Votre prestataire";

  const lines =
    docType === "devis"
      ? [
          `Bonjour ${greeting},`,
          "",
          `Vous trouverez ci-joint le devis ${doc.number} d'un montant de ${amount}.`,
          "N'hésitez pas à revenir vers moi pour toute question ou ajustement.",
          "",
          "Dans l'attente de votre retour,",
          from,
        ]
      : [
          `Bonjour ${greeting},`,
          "",
          `Vous trouverez ci-joint la facture ${doc.number} d'un montant de ${amount}.`,
          doc.payment?.trim() ? `Conditions de paiement : ${doc.payment.trim()}` : "",
          "",
          "Je vous remercie par avance de son règlement.",
          "",
          "Bien cordialement,",
          from,
        ];

  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");
}

// Rendu HTML minimal (paragraphes) à partir du texte, pour une meilleure
// présentation dans les clients mail qui l'affichent.
export function textToHtml(text: string) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f2937;line-height:1.5;">${paragraphs}</div>`;
}
