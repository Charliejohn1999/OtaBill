// Journal de l'administration : libellés des actions et mise en forme des
// éléments de sécurité. Module pur (testable sans navigateur).

const ACTION_LABELS = {
  "user.view": "Compte consulté",
  "user.suspend": "Compte suspendu",
  "user.reactivate": "Compte réactivé",
  "user.promote": "Administrateur nommé depuis le serveur",
  "second_factor.setup_started": "Configuration de la double authentification commencée",
  "second_factor.enabled": "Double authentification activée",
  "second_factor.verified": "Administration ouverte",
  "second_factor.recovery_code_used": "Administration ouverte avec un code de secours",
  "second_factor.failed": "Code erroné",
  "second_factor.locked": "Saisie fermée après cinq codes erronés",
  "second_factor.removed": "Double authentification retirée",
  "second_factor.reset": "Double authentification retirée depuis le serveur",
};

// Ce qui mérite un regard : un code faux, une saisie fermée, un retrait.
const ALERT_ACTIONS = new Set(["second_factor.failed", "second_factor.locked", "second_factor.removed", "second_factor.reset", "second_factor.recovery_code_used"]);

export function auditActionLabel(action) {
  return ACTION_LABELS[action] || String(action || "Action inconnue");
}

export function auditActionIsAlert(action) {
  return ALERT_ACTIONS.has(action);
}

// Clé de configuration par groupes de quatre, plus facile à recopier.
export function groupSecret(secret) {
  return String(secret || "").replace(/\s/g, "").match(/.{1,4}/g)?.join(" ") || "";
}

// « 482 913 » ou « ABCDE-FGHIJ » : ce que l'utilisateur tape, tel qu'on l'envoie.
export function cleanSecondFactorCode(value) {
  const text = String(value || "").trim();
  return /^[\d\s]+$/.test(text) ? text.replace(/\s/g, "") : text.toUpperCase();
}

export function isCompleteSecondFactorCode(value, recovery) {
  const code = cleanSecondFactorCode(value);
  return recovery ? code.replace(/[^A-Z2-7]/g, "").length === 10 : /^\d{6}$/.test(code);
}

// Fichier texte des codes de secours, à ranger hors du navigateur.
export function recoveryCodesFile(codes, email, date) {
  return [
    "OtaBill, administration : codes de secours",
    `Compte : ${email || ""}`,
    `Créés le ${date}`,
    "",
    "Chaque code remplace une fois le code de l'application d'authentification.",
    "",
    ...codes,
    "",
  ].join("\n");
}
