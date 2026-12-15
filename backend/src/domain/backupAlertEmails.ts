import { BUSINESS_TIME_ZONE, businessDay, formatDay } from "./calendar.js";

// E-mails envoyés aux administrateurs quand une sauvegarde ne suit plus
// (audit de décembre 2026, INF-02). Chaque problème tient en une phrase qui
// dit ce qui manque et où regarder sur le serveur.

export type BackupAlertProblem =
  | "local:late" | "local:missing"
  | "offsite:late" | "offsite:missing" | "offsite:plaintext"
  | "restore:late" | "restore:missing";

export type BackupAlertInput = {
  problems: BackupAlertProblem[];
  // Date du dernier succès de chaque contrôle, quand elle est connue.
  lastSuccess: { local: Date | null; offsite: Date | null; restore: Date | null };
};

function momentOf(at: Date): string {
  const time = new Intl.DateTimeFormat("fr-CH", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
  return `${formatDay(businessDay(at))} à ${time}`;
}

function since(at: Date | null): string {
  return at ? `la dernière réussie date du ${momentOf(at)}` : "aucune réussite n'est enregistrée";
}

function line(problem: BackupAlertProblem, last: BackupAlertInput["lastSuccess"]): string {
  switch (problem) {
    case "local:late":
    case "local:missing":
      return `Sauvegarde locale : ${since(last.local)}, alors qu'elle est attendue chaque jour. Sur le serveur : docker logs otabill-postgres-backup --tail 50`;
    case "offsite:missing":
      return "Copie hors site : aucune copie n'a encore réussi. Une panne ou une suppression du serveur emporterait la base et ses sauvegardes en même temps. Elle se configure avec docs/backups.md (section « Copie hors site chiffrée »). Pour ne plus recevoir ce rappel sans la configurer : BACKUP_OFFSITE_EXPECTED=0 dans le fichier .env.";
    case "offsite:late":
      return `Copie hors site : ${since(last.offsite)}, alors qu'elle part toutes les heures. Sur le serveur : docker logs otabill-postgres-backup-offsite --tail 50`;
    case "offsite:plaintext":
      return "Copie hors site : les sauvegardes partent en clair, le stockage distant n'est pas de type « crypt ». Elles contiennent les clients, les IBAN et les empreintes des mots de passe. Le remote chiffré est décrit dans docs/backups.md.";
    case "restore:late":
    case "restore:missing":
      return `Essai de restauration : ${since(last.restore)}, alors qu'il est attendu chaque semaine. Une sauvegarde qui n'a jamais été restaurée n'est pas une preuve. Sur le serveur : docker logs otabill-postgres-restore-check --tail 100`;
  }
}

// Problèmes de réglage (rien ne s'est cassé) : rappelés chaque semaine. Les
// autres sont des pannes, rappelées chaque jour.
export function isConfigurationProblem(problem: BackupAlertProblem): boolean {
  return problem === "offsite:missing" || problem === "offsite:plaintext";
}

export function backupAlertEmail(input: BackupAlertInput, at: Date): { subject: string; text: string } {
  const onlyConfiguration = input.problems.every(isConfigurationProblem);
  return {
    subject: "Sauvegardes d'OtaBill : à vérifier",
    text: [
      `Le contrôle des sauvegardes d'OtaBill a relevé ceci le ${momentOf(at)} :`,
      "",
      ...input.problems.map((problem) => `- ${line(problem, input.lastSuccess)}`),
      "",
      "L'état en direct se lit dans l'administration d'OtaBill, carte « Sauvegardes et stockage ».",
      "",
      onlyConfiguration
        ? "Ce rappel revient chaque semaine tant que rien ne change."
        : "Ce message revient chaque jour tant que le problème dure. Un dernier message vous préviendra quand tout sera rentré dans l'ordre.",
    ].join("\n"),
  };
}

export function backupRecoveredEmail(at: Date): { subject: string; text: string } {
  return {
    subject: "Sauvegardes d'OtaBill : tout est rentré dans l'ordre",
    text: [
      `Depuis le ${momentOf(at)}, les contrôles des sauvegardes d'OtaBill sont de nouveau tous bons.`,
      "",
      "Vous n'avez rien à faire.",
    ].join("\n"),
  };
}
