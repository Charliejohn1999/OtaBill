// Règles de l'écran Réglages pour le profil de l'entreprise.
//
// Deux niveaux distincts :
// - les erreurs de format (valeur saisie mais invalide) empêchent d'enregistrer ;
// - les champs manquants ne bloquent pas l'enregistrement : ils sont listés à
//   l'utilisateur car l'émission d'un document les exige (backend
//   countries/shared.ts).

export const PROFILE_FIELD_LABELS = {
  name: "Nom complet",
  initials: "Initiales",
  company: "Nom de l'entreprise",
  email: "Email",
  address: "Adresse",
  postalCode: "Code postal",
  city: "Ville",
  country: "Pays",
  siret: "Numéro d'identification",
  emailReplyTo: "Adresse de réponse",
};

const DOCUMENT_REQUIRED_FIELDS = ["company", "address", "postalCode", "city", "country", "siret"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (value) => String(value || "").trim();

export function missingProfileFields(form) {
  return DOCUMENT_REQUIRED_FIELDS.filter((key) => !text(form[key]));
}

export function profileFormatErrors(form) {
  const errors = {};
  // Nom et initiales identifient le compte : le serveur les exige toujours.
  if (!text(form.name)) errors.name = "Indiquez votre nom complet.";
  const initials = text(form.initials);
  if (!initials) errors.initials = "Indiquez vos initiales.";
  else if (initials.length > 4) errors.initials = "4 caractères maximum.";
  const siret = text(form.siret);
  if (siret && siret.length < 3) errors.siret = "Le numéro d'identification est trop court.";
  const replyTo = text(form.emailReplyTo);
  if (replyTo && !EMAIL_RE.test(replyTo)) errors.emailReplyTo = "Adresse de réponse invalide.";
  return errors;
}
