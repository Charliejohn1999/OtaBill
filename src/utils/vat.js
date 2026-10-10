// TVA côté éditeur : miroir de la logique backend (domain/vat.ts) pour
// afficher les totaux HT/TVA/TTC en temps réel. La source de vérité reste le
// backend, qui fige les taux à l'enregistrement ; ce calcul n'est qu'un aperçu.

// Un compte est assujetti si le taux par défaut n'est pas ZERO (le backend
// renvoie defaultCode via /vat-rates).
export function isAssujetti(vatInfo) {
  return Boolean(vatInfo && vatInfo.defaultCode && vatInfo.defaultCode !== "ZERO");
}

function ratePpmFor(vatInfo, code) {
  if (!vatInfo) return 0;
  const target = code || vatInfo.defaultCode;
  const rate = (vatInfo.rates || []).find((r) => r.code === target);
  return rate ? rate.ratePpm : 0;
}

function ratePpmLabel(ratePpm) {
  return `TVA ${String(ratePpm / 10000).replace(".", ",")} %`;
}

// Ventilation à partir des lignes de l'éditeur ({ qty, price, vatRateCode }).
const roundSigned = (value) => Math.sign(value) * Math.round(Math.abs(value));

export function computeBreakdown(lines, vatInfo) {
  const bases = new Map();
  let net = 0;
  for (const l of lines || []) {
    const quantityMilli = roundSigned((Number(l.qty) || 0) * 1000);
    const unitPriceCts = roundSigned((Number(l.price) || 0) * 100);
    const base = roundSigned(quantityMilli * unitPriceCts / 1000);
    net += base;
    const ppm = isAssujetti(vatInfo) ? ratePpmFor(vatInfo, l.vatRateCode) : 0;
    bases.set(ppm, (bases.get(ppm) || 0) + base);
  }
  const byRate = [...bases.entries()]
    .filter(([ppm]) => ppm > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([ppm, base]) => ({ label: ratePpmLabel(ppm), amount: roundSigned(base * ppm / 1_000_000) / 100 }));
  const vat = byRate.reduce((s, r) => s + r.amount, 0);
  return { net: net / 100, vat, total: (net + roundSigned(vat * 100)) / 100, byRate, exempt: vat === 0 };
}

