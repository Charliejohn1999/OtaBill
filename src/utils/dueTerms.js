// Échéance d'une facture (miroir léger de backend/src/domain/dueTerms.ts).
// Le backend reste la source de vérité : il recalcule l'échéance à
// l'enregistrement, puis à l'émission à partir du jour d'émission.
// Ici on présente les options et un aperçu de la date pour l'éditeur.

import { addDays, businessDay, formatDayFr } from "./businessCalendar";

export const DUE_MODES = [
  { value: "RECEPTION", label: "À réception", days: 0 },
  { value: "NET_15", label: "15 jours", days: 15 },
  { value: "NET_30", label: "30 jours", days: 30 },
  { value: "NET_45", label: "45 jours", days: 45 },
  { value: "NET_60", label: "60 jours", days: 60 },
  { value: "CUSTOM", label: "Date personnalisée", days: null },
];

export function dueDaysFor(mode) {
  const found = DUE_MODES.find((m) => m.value === mode);
  return found ? found.days : 0;
}

// Résout le mode en échéance affichable. `anchor` = date de la facture : le
// jour d'émission, donc aujourd'hui tant qu'elle est en brouillon.
// Renvoie { dueDate: « AAAA-MM-JJ » | null, dueLabel, dueDays }, en jours
// suisses, jamais dans le fuseau du navigateur.
export function resolveDuePreview(mode, anchor = new Date(), customDate = null) {
  if (mode === "RECEPTION") {
    return { dueDate: null, dueLabel: "À réception", dueDays: 0 };
  }
  if (mode === "CUSTOM") {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(customDate || "")) ? customDate : null;
    return { dueDate: day, dueLabel: day ? formatDayFr(day) : "—", dueDays: null };
  }
  const days = dueDaysFor(mode);
  const day = addDays(businessDay(anchor), days);
  return { dueDate: day, dueLabel: formatDayFr(day), dueDays: days };
}
