import { DOCUMENT_SETTINGS_STORAGE_KEY } from "./documentSettings";

export const LEGACY_SENSITIVE_STORAGE_KEYS = [
  "otabill_user",
  DOCUMENT_SETTINGS_STORAGE_KEY,
];

// Migration navigateur : les anciennes versions stockaient profil complet,
// IBAN/BIC/adresse et logo dans localStorage. La session est HttpOnly et les
// données sont désormais rechargées depuis l'API puis gardées en mémoire.
export function purgeLegacySensitiveStorage(storage = globalThis.localStorage) {
  if (!storage) return;
  LEGACY_SENSITIVE_STORAGE_KEYS.forEach((key) => storage.removeItem(key));
}
