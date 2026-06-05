export const lineTotal = (l) => (Number(l.qty) || 0) * (Number(l.price) || 0);
export const EUR = (n) => (typeof n === "number" && !isNaN(n) ? n : 0).toLocaleString("fr-FR") + " €";
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const today = () => {
  const d = new Date();
  const months = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${d.getDate().toString().padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
};
