import { fromCents } from "./money.js";

// Contenu par défaut de l'email d'envoi d'un devis/facture. L'utilisateur peut
// surcharger le sujet et le message dans l'éditeur ; ces valeurs servent de
// pré-remplissage et de repli.

type DocForEmail = {
  number: string;
  amountCts: number;
  currency?: string | null;
  payment?: string | null;
  // `CREDIT_NOTE` : un avoir a son propre texte (audit de décembre 2026,
  // MAIL-03). Il ne demande aucun règlement et nomme la facture qu'il corrige.
  kind?: string | null;
  relatedNumber?: string | null;
};

const isCreditNote = (docType: "devis" | "facture", doc: DocForEmail) => docType === "facture" && doc.kind === "CREDIT_NOTE";

type EmitterForEmail = {
  name?: string | null;
  company?: string | null;
  emailSenderName?: string | null;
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
  // Même ordre de priorité que resolveSenderName (identité d'envoi) : le nom
  // affiché dans le corps colle à celui de l'en-tête From.
  return (emitter.emailSenderName || emitter.company || emitter.name || "").trim();
}

export function defaultEmailSubject(docType: "devis" | "facture", doc: DocForEmail, emitter: EmitterForEmail) {
  const label = docType === "devis" ? "Devis" : isCreditNote(docType, doc) ? "Avoir" : "Facture";
  const from = senderName(emitter);
  return from ? `${label} ${doc.number} — ${from}` : `${label} ${doc.number}`;
}

export function defaultEmailBody(
  docType: "devis" | "facture",
  doc: DocForEmail,
  emitter: EmitterForEmail,
  client: ClientForEmail,
) {
  const currency = doc.currency || emitter.defaultCurrency || "CHF";
  const amount = formatAmount(doc.amountCts, currency);
  const greeting = client.contact?.trim() || client.name?.trim() || "Madame, Monsieur";
  const from = senderName(emitter) || "Votre prestataire";

  if (isCreditNote(docType, doc)) {
    // Le montant d'un avoir est négatif en base : on l'écrit sans signe,
    // c'est le mot « avoir » qui dit le sens.
    const credit = formatAmount(Math.abs(doc.amountCts), currency);
    const related = doc.relatedNumber?.trim();
    return [
      `Bonjour ${greeting},`,
      "",
      related
        ? `Vous trouverez ci-joint l'avoir ${doc.number} d'un montant de ${credit}, établi sur la facture ${related}.`
        : `Vous trouverez ci-joint l'avoir ${doc.number} d'un montant de ${credit}.`,
      related
        ? "Il vient en déduction de cette facture et n'appelle aucun règlement de votre part."
        : "Il n'appelle aucun règlement de votre part.",
      "",
      "Bien cordialement,",
      from,
    ].join("\n");
  }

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

// Mention discrète en pied d'email commercial : le branding reste celui de
// l'entreprise cliente, OtaBill n'apparaît que sobrement.
const COMMERCIAL_FOOTER_HTML =
  `<p style="margin:20px 0 0;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;">Envoyé avec OtaBill</p>`;

// Rendu HTML minimal (paragraphes) à partir du texte, pour une meilleure
// présentation dans les clients mail qui l'affichent. `footer` ajoute la mention
// discrète « Envoyé avec OtaBill » (emails commerciaux).
export function textToHtml(text: string, { footer = false }: { footer?: boolean } = {}) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f2937;line-height:1.5;">${paragraphs}${footer ? COMMERCIAL_FOOTER_HTML : ""}</div>`;
}
