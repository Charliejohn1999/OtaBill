import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BackupAlertProblem } from "../domain/backupAlertEmails.js";

// État des sauvegardes (audit de décembre 2026, INF-02).
//
// Les trois services de sauvegarde écrivent la date de leur dernier succès
// dans un volume d'état (un fichier par contrôle, en secondes depuis 1970).
// Le backend ne voit que ce volume, en lecture seule : jamais les dumps.
// Chaque contrôle a un âge maximal ; au-delà, l'administrateur est prévenu.

const HOUR = 3600;

export const BACKUP_CHECKS = {
  // Dump quotidien, plus deux heures de marge.
  local: { marker: "local-last-success", maxAgeSeconds: 26 * HOUR },
  // Copie hors site : au plus 36 heures de retard, seuil fixé par l'audit.
  offsite: { marker: "offsite-last-success", maxAgeSeconds: 36 * HOUR },
  // Essai de restauration hebdomadaire, plus un jour de marge.
  restore: { marker: "restore-last-success", maxAgeSeconds: 8 * 24 * HOUR },
} as const;

export type BackupCheckKey = keyof typeof BACKUP_CHECKS;
export type BackupCheckState = "ok" | "late" | "missing" | "off";
export type BackupCheck = { key: BackupCheckKey; state: BackupCheckState; at: Date | null; maxAgeSeconds: number };
export type BackupProblem = BackupAlertProblem;

export type BackupStatus = {
  // Faux hors de Docker Compose : aucun volume d'état, rien à dire.
  monitored: boolean;
  checks: BackupCheck[];
  // Type du remote rclone de la copie hors site (« crypt » attendu).
  offsiteRemoteType: string | null;
  problems: BackupProblem[];
};

export type BackupWatchOptions = { statusDir: string; offsiteExpected: boolean; restoreExpected: boolean };

async function readSmallFile(dir: string, name: string): Promise<string | null> {
  try {
    const content = await readFile(path.join(dir, name), "utf8");
    return content.slice(0, 200).trim();
  } catch {
    return null;
  }
}

// Date du dernier succès, ou null si le marqueur manque ou ne se lit pas. Une
// date à plus d'un jour dans le futur est un marqueur corrompu, pas un succès.
async function readMarker(dir: string, name: string, now: Date): Promise<Date | null> {
  const content = await readSmallFile(dir, name);
  if (!content || !/^\d{9,11}$/.test(content)) return null;
  const at = new Date(Number(content) * 1000);
  if (at.getTime() > now.getTime() + 24 * HOUR * 1000) return null;
  return at;
}

export async function readBackupStatus(options: BackupWatchOptions, now: Date = new Date()): Promise<BackupStatus> {
  if (!options.statusDir) return { monitored: false, checks: [], offsiteRemoteType: null, problems: [] };

  const expected: Record<BackupCheckKey, boolean> = {
    local: true,
    offsite: options.offsiteExpected,
    restore: options.restoreExpected,
  };
  const checks: BackupCheck[] = [];
  const problems: BackupProblem[] = [];
  for (const key of Object.keys(BACKUP_CHECKS) as BackupCheckKey[]) {
    const { marker, maxAgeSeconds } = BACKUP_CHECKS[key];
    const at = await readMarker(options.statusDir, marker, now);
    let state: BackupCheckState;
    if (!expected[key]) state = "off";
    else if (!at) state = "missing";
    else state = now.getTime() - at.getTime() > maxAgeSeconds * 1000 ? "late" : "ok";
    checks.push({ key, state, at, maxAgeSeconds });
    if (state === "late" || state === "missing") problems.push(`${key}:${state}` as BackupProblem);
  }

  const remoteType = await readSmallFile(options.statusDir, "offsite-remote-type");
  const offsiteRemoteType = remoteType && /^[a-z0-9 _-]{1,40}$/i.test(remoteType) ? remoteType : null;
  // Une copie qui tourne en clair est un problème à part entière : les dumps
  // contiennent les clients, les IBAN et les empreintes des mots de passe.
  const offsite = checks.find((check) => check.key === "offsite");
  if (offsite && offsite.state !== "off" && offsite.state !== "missing" && offsiteRemoteType && offsiteRemoteType !== "crypt") {
    problems.push("offsite:plaintext");
  }
  return { monitored: true, checks, offsiteRemoteType, problems };
}
