import { BUSINESS_TIME_ZONE, businessDay, formatDay } from "./calendar.js";

// Avis envoyés à l'administrateur quand son second facteur change ou quand
// des codes faux ferment la saisie (audit de décembre 2026, SEC-09). Le but
// est qu'il l'apprenne ailleurs que dans la session qui vient de le faire.

export type AdminSecurityEvent = "enabled" | "removed" | "locked";

function momentOf(at: Date): string {
  const time = new Intl.DateTimeFormat("fr-CH", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
  return `${formatDay(businessDay(at))} à ${time}`;
}

export function adminSecurityEmail(event: AdminSecurityEvent, at: Date): { subject: string; text: string } {
  const when = momentOf(at);
  const notYou = "Ce n'est pas vous : quelqu'un connaît votre mot de passe. Changez-le tout de suite avec « Mot de passe oublié » sur l'écran de connexion, puis vérifiez le journal de l'administration.";
  if (event === "enabled") {
    return {
      subject: "Double authentification de l'administration activée",
      text: [
        `La double authentification de l'administration d'OtaBill a été activée le ${when}.`,
        "",
        "C'est bien vous : vous n'avez rien à faire. Gardez vos codes de secours en lieu sûr.",
        "",
        notYou,
      ].join("\n"),
    };
  }
  if (event === "removed") {
    return {
      subject: "Double authentification de l'administration retirée",
      text: [
        `La double authentification de l'administration d'OtaBill a été retirée le ${when}. L'administration reste fermée tant qu'elle n'est pas configurée de nouveau.`,
        "",
        "C'est bien vous : configurez-la de nouveau en ouvrant l'administration.",
        "",
        notYou,
      ].join("\n"),
    };
  }
  return {
    subject: "Codes erronés sur l'administration d'OtaBill",
    text: [
      `Cinq codes erronés ont été saisis pour ouvrir l'administration d'OtaBill, le ${when}. La saisie est fermée pendant une heure.`,
      "",
      "C'est bien vous : attendez une heure, puis vérifiez que l'heure de votre téléphone est réglée automatiquement.",
      "",
      notYou,
    ].join("\n"),
  };
}
