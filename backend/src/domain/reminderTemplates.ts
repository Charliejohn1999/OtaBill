import type { ReminderTone } from "./reminderPolicy.js";

// Templates de relance DÉTERMINISTES. N'utilisent que des données connues
// (entreprise, client, numéro, montant, devise, échéance, retard, lien public).
// Aucune donnée inventée. Le ton ferme reste professionnel : pas de menace
// juridique, pas de mention de frais/pénalités/procédure — ces éléments ne sont
// ajoutés que si la configuration/document les justifie explicitement (hors V1).

export type ReminderTemplateInput = {
  senderName: string;
  clientName: string;
  number: string;
  amountLabel: string; // déjà formaté avec la devise
  dueDateLabel: string; // date d'échéance lisible
  daysOverdue: number;
  publicUrl?: string | null;
};

function greeting(clientName: string): string {
  const name = clientName.trim();
  return name ? `Bonjour ${name},` : "Bonjour,";
}

function link(publicUrl?: string | null): string[] {
  return publicUrl ? ["", `Consulter la facture : ${publicUrl}`] : [];
}

export function buildReminderEmail(tone: ReminderTone, input: ReminderTemplateInput): { subject: string; text: string } {
  const { senderName, number, amountLabel, dueDateLabel, daysOverdue } = input;

  if (tone === "CORDIAL") {
    return {
      subject: `Rappel — facture ${number}`,
      text: [
        greeting(input.clientName),
        "",
        `Un petit rappel concernant la facture ${number} d'un montant de ${amountLabel}, dont l'échéance était fixée au ${dueDateLabel}.`,
        "Il est possible qu'elle vous ait échappé — si le règlement est déjà en cours, merci de ne pas tenir compte de ce message.",
        ...link(input.publicUrl),
        "",
        "Bien cordialement,",
        senderName,
      ].join("\n"),
    };
  }

  if (tone === "NEUTRAL") {
    return {
      subject: `Relance — facture ${number} échue`,
      text: [
        greeting(input.clientName),
        "",
        `Sauf erreur de notre part, la facture ${number} d'un montant de ${amountLabel} reste impayée. Son échéance était le ${dueDateLabel} (${daysOverdue} jours de retard).`,
        "Nous vous remercions de bien vouloir procéder à son règlement.",
        ...link(input.publicUrl),
        "",
        "Cordialement,",
        senderName,
      ].join("\n"),
    };
  }

  // FIRM
  return {
    subject: `Relance — facture ${number} impayée`,
    text: [
      greeting(input.clientName),
      "",
      `La facture ${number} d'un montant de ${amountLabel}, échue le ${dueDateLabel}, demeure impayée à ce jour (${daysOverdue} jours de retard).`,
      "Nous vous demandons de procéder à son règlement dans les meilleurs délais. Si vous rencontrez une difficulté, n'hésitez pas à nous contacter afin de trouver une solution.",
      ...link(input.publicUrl),
      "",
      "Cordialement,",
      senderName,
    ].join("\n"),
  };
}
