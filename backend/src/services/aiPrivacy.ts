const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const IBAN = /\b(?:CH|LI|FR|DE|IT|ES|GB)\d{2}(?:[ ]?[A-Z0-9]){11,30}\b/gi;
const PHONE = /(?<!\d)(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?){2,5}\d{2,4}(?!\d)/g;
const CLIENT_FIELD = /(?:^|[\n.;])\s*(?:client|cliente|contact|destinataire)\s*:\s*[^\n.;]*/gi;

export function minimizeAiPrompt(value: string) {
  return value
    .replace(CLIENT_FIELD, " ")
    .replace(EMAIL, "[email retiré]")
    .replace(IBAN, "[IBAN retiré]")
    .replace(PHONE, "[téléphone retiré]")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
