// Échéance d'une facture (miroir léger de backend/src/domain/dueTerms.ts).
// Le backend reste la source de vérité : il recalcule dueDate à l'enregistrement.
// Ici on présente les options et une preview de la date pour l'éditeur.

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

function formatFrDate(date) {
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${d}/${m}/${date.getFullYear()}`;
}

// Résout le mode en échéance affichable. `anchor` = date de facture.
// Renvoie { dueDate: ISO|null, dueLabel, dueDays }.
export function resolveDuePreview(mode, anchor = new Date(), customDate = null) {
  if (mode === "RECEPTION") {
    return { dueDate: null, dueLabel: "À réception", dueDays: 0 };
  }
  if (mode === "CUSTOM") {
    const parsed = customDate ? new Date(customDate) : null;
    const valid = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
    return { dueDate: valid ? valid.toISOString() : null, dueLabel: valid ? formatFrDate(valid) : "—", dueDays: null };
  }
  const days = dueDaysFor(mode);
  const target = new Date(anchor);
  target.setDate(target.getDate() + days);
  return { dueDate: target.toISOString(), dueLabel: formatFrDate(target), dueDays: days };
}
