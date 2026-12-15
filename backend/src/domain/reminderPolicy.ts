// Moteur de relance DÉTERMINISTE. L'IA ne décide jamais si une facture doit être
// relancée : cette fonction, seule, tranche l'éligibilité et le palier. La
// configurabilité passe par le paramètre `policy` (données), sans moteur de
// workflow générique.

import { businessDay, daysBetween } from "./calendar.js";

export type ReminderTone = "CORDIAL" | "NEUTRAL" | "FIRM";

export type ReminderStageConfig = {
  stage: number;
  offsetDays: number; // jours après l'échéance
  tone: ReminderTone;
};

// Paliers V1 par défaut. Surchargables par tenant à terme sans migration
// destructrice (il suffira de passer une autre `policy`).
export const DEFAULT_REMINDER_POLICY: ReminderStageConfig[] = [
  { stage: 1, offsetDays: 3, tone: "CORDIAL" },
  { stage: 2, offsetDays: 7, tone: "NEUTRAL" },
  { stage: 3, offsetDays: 14, tone: "FIRM" },
];

// Statuts de facture relançables : envoyée ou en retard, donc impayée. Jamais
// payée, annulée, brouillon, acceptée/refusée (ces statuts n'existent pas pour
// une facture, mais on les exclut par sûreté).
const REMINDABLE_STATUSES = new Set(["SENT", "OVERDUE"]);

export type ReminderEvaluationInput = {
  status: string;
  dueDate: Date | null | undefined;
  now: Date;
  sentStages: number[];
  policy?: ReminderStageConfig[];
};

export type ReminderEvaluation =
  | { eligible: false; reason: string; daysOverdue?: number }
  | { eligible: true; stage: number; tone: ReminderTone; daysOverdue: number };

// Retard compté en jours suisses : une échéance au jour J est en retard d'un
// jour à J+1, quelle que soit l'heure (une échéance ne tombe jamais en cours
// de journée).
function daysOverdueFrom(dueDate: Date, now: Date): number {
  return daysBetween(businessDay(dueDate), businessDay(now));
}

// Détermine si une facture est éligible à une relance et, si oui, quel palier.
// Règle : le palier applicable est le PLUS ÉLEVÉ dont le délai est atteint ; s'il
// a déjà été envoyé, aucune relance (on attend le palier suivant).
export function evaluateReminder(input: ReminderEvaluationInput): ReminderEvaluation {
  const policy = input.policy ?? DEFAULT_REMINDER_POLICY;

  if (!REMINDABLE_STATUSES.has(input.status)) {
    return { eligible: false, reason: "statut non éligible" };
  }
  if (!input.dueDate) {
    return { eligible: false, reason: "échéance non exploitable" };
  }

  const daysOverdue = daysOverdueFrom(input.dueDate, input.now);
  if (daysOverdue <= 0) {
    return { eligible: false, reason: "pas encore échue", daysOverdue };
  }

  const reached = policy
    .filter((p) => p.offsetDays <= daysOverdue)
    .sort((a, b) => b.stage - a.stage);
  const applicable = reached[0];
  if (!applicable) {
    return { eligible: false, reason: "aucun palier atteint", daysOverdue };
  }
  if (input.sentStages.includes(applicable.stage)) {
    return { eligible: false, reason: "palier déjà envoyé", daysOverdue };
  }
  return { eligible: true, stage: applicable.stage, tone: applicable.tone, daysOverdue };
}

export function reminderStageLabel(stage: number): string {
  switch (stage) {
    case 1:
      return "Première relance";
    case 2:
      return "Deuxième relance";
    case 3:
      return "Troisième relance";
    default:
      return `Relance ${stage}`;
  }
}
