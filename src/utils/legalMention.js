// Mention légale d'un document : texte libre imprimé en bas du PDF.
//
// Les éditeurs préremplissaient ce champ avec « TVA non applicable, art. 293 B
// du CGI. » sur tous les comptes, suisses compris, alors que la mention de TVA
// vient du pays et du régime du compte (elle s'imprime sous les totaux). Ce
// texte hérité est retiré à l'ouverture : il ne s'imprime plus et ne se
// réenregistre plus (audit de décembre 2026, PDF-04).
const LEGACY_DEFAULT = /^tva non applicable,? art\.? 293 ?b du cgi\.?$/i;

export function cleanLegalMention(text) {
  return String(text ?? "")
    .split(/\r?\n/)
    .filter((line) => !LEGACY_DEFAULT.test(line.trim()))
    .join("\n")
    .trim();
}

// Mention d'un nouveau document : la première source renseignée (devis
// d'origine, réglage du compte). Un document existant garde la sienne, même
// vide : l'effacer sur un document ne doit pas la faire revenir.
export function initialLegalMention(existing, ...defaults) {
  if (existing) return cleanLegalMention(existing.legal);
  for (const candidate of defaults) {
    const text = cleanLegalMention(candidate);
    if (text) return text;
  }
  return "";
}
