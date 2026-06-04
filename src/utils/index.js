export const lineTotal = (l) => l.qty * l.price;
export const tplTotal = (t) => t.lines.reduce((s, l) => s + lineTotal(l), 0);
export const EUR = (n) => (typeof n === "number" && !isNaN(n) ? n : 0).toLocaleString("fr-FR") + " €";
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function nextSeqId(prefix, existing) {
  const nums = existing.map(d => { const m = d.id.match(/(\d+)$/); return m ? parseInt(m[1], 10) : 0; });
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return prefix + String(max + 1).padStart(4, "0");
}

export const today = () => {
  const d = new Date();
  const months = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${d.getDate().toString().padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
};
