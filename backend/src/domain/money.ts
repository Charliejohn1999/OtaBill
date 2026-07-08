// Arithmétique monétaire en entiers : centimes pour les montants, millièmes
// pour les quantités, parties par million pour les taux de TVA. Aucun flottant
// ne circule dans le domaine — la conversion vers des nombres en unités
// n'existe qu'à la frontière API (serialization) et dans les payloads PDF.

export function toCents(units: number): number {
  if (!Number.isFinite(units)) throw new RangeError(`Montant invalide : ${units}`);
  return Math.round(units * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function toMilli(quantity: number): number {
  if (!Number.isFinite(quantity)) throw new RangeError(`Quantité invalide : ${quantity}`);
  return Math.round(quantity * 1000);
}

export function fromMilli(milli: number): number {
  return milli / 1000;
}

// Total d'une ligne : quantité (millièmes) × prix unitaire (centimes),
// arrondi au centime le plus proche (demi-centime vers le haut).
export function lineTotalCents(quantityMilli: number, unitPriceCts: number): number {
  return Math.round((quantityMilli * unitPriceCts) / 1000);
}

// Montant de TVA en centimes pour un taux en ppm (81000 = 8,1 %).
export function vatAmountCents(baseCents: number, ratePpm: number): number {
  return Math.round((baseCents * ratePpm) / 1_000_000);
}

// Arrondi commercial suisse : au multiple de 5 centimes le plus proche.
export function roundToFiveCents(cents: number): number {
  return Math.round(cents / 5) * 5;
}
