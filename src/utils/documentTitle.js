// Titre lisible d'un devis ou d'une facture dans les listes : l'objet s'il
// est renseigné, sinon la première prestation. Sert à reconnaître un document
// d'un coup d'œil, sans l'ouvrir.
export function documentTitle(doc) {
  const subject = String(doc?.subtitle || "").trim();
  if (subject) return { title: subject, more: 0 };
  const labels = (doc?.lines || []).map((l) => String(l.label || "").trim()).filter(Boolean);
  if (labels.length === 0) return { title: "Sans prestation", more: 0, empty: true };
  return { title: labels[0], more: labels.length - 1 };
}
