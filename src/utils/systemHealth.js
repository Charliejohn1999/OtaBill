// Carte « Sauvegardes et stockage » de l'administration (audit de décembre
// 2026, INF-02 et MAIL-05) : ce que chaque contrôle veut dire, en une ligne.
// Module pur, sans appel réseau, pour être testé hors navigateur.

const CHECKS = {
  local: { name: "Sauvegarde locale", rhythm: "Chaque jour, sur le serveur." },
  offsite: { name: "Copie hors site", rhythm: "Toutes les heures, vers un stockage extérieur au serveur." },
  restore: { name: "Essai de restauration", rhythm: "Chaque semaine, la dernière sauvegarde est restaurée à blanc." },
};

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "always" });

// « il y a 3 heures », « il y a 2 jours ». Une date future (horloges
// décalées de quelques secondes) se lit « à l'instant ».
export function sinceLabel(at, now = new Date()) {
  const minutes = Math.floor((now.getTime() - new Date(at).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (minutes < 48 * 60) return relative.format(-Math.floor(minutes / 60), "hour");
  return relative.format(-Math.floor(minutes / (24 * 60)), "day");
}

// Une ligne de la carte : nom, phrase d'explication, repère (ton et libellé).
export function backupCheckRow(check, { offsiteEncrypted = null, now = new Date() } = {}) {
  const meta = CHECKS[check.key] || { name: check.key, rhythm: "" };
  const last = check.at ? `Dernière réussie ${sinceLabel(check.at, now)}.` : "";
  if (check.state === "off") {
    const detail = check.key === "offsite"
      ? "Déclarée non prévue sur ce serveur : une panne emporterait la base et ses sauvegardes."
      : "Désactivé sur ce serveur.";
    return { key: check.key, name: meta.name, detail, tone: "neutral", label: check.key === "offsite" ? "Non prévue" : "Désactivé" };
  }
  if (check.state === "missing") {
    const detail = check.key === "offsite"
      ? "Aucune copie n'a encore réussi : une panne du serveur emporterait la base et ses sauvegardes."
      : `${meta.rhythm} Aucune réussite enregistrée.`;
    return { key: check.key, name: meta.name, detail, tone: "late", label: check.key === "offsite" ? "À configurer" : "Jamais réussi" };
  }
  if (check.state === "late") {
    return { key: check.key, name: meta.name, detail: `${meta.rhythm} ${last}`.trim(), tone: "late", label: "En retard" };
  }
  if (check.key === "offsite" && offsiteEncrypted === false) {
    return { key: check.key, name: meta.name, detail: `${last} Les sauvegardes partent en clair : le stockage distant n'est pas chiffré.`.trim(), tone: "wait", label: "Non chiffrée" };
  }
  const suffix = check.key === "offsite" && offsiteEncrypted ? " Chiffrée avant l'envoi." : "";
  return { key: check.key, name: meta.name, detail: `${meta.rhythm} ${last}${suffix}`.trim(), tone: "ok", label: "À jour" };
}

// « 182 Mo », « 1,4 Go » : unités décimales françaises, une décimale au plus.
export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "0 Mo";
  const megabytes = value / (1024 * 1024);
  if (megabytes < 1) return "moins de 1 Mo";
  if (megabytes < 1024) return `${Math.round(megabytes)} Mo`;
  return `${(megabytes / 1024).toLocaleString("fr-CH", { maximumFractionDigits: 1 })} Go`;
}

// Ligne « Fichiers gardés dans la base » : la mesure qui déclenche la
// migration vers un stockage objet.
export function storageRow(storage) {
  const files = formatBytes(storage.fileBytes);
  const database = formatBytes(storage.databaseBytes);
  const measure = `Pièces jointes, PDF et logos : ${files} sur une base de ${database}.`;
  if (storage.overThreshold) {
    return {
      key: "storage",
      name: "Fichiers gardés dans la base",
      detail: `${measure} Le seuil de ${formatBytes(storage.thresholdBytes)} est atteint : chaque sauvegarde recopie ces fichiers, la migration vers un stockage objet est à lancer.`,
      tone: "wait",
      label: "Migration à prévoir",
    };
  }
  const threshold = storage.thresholdBytes > 0 ? ` Migration vers un stockage objet à prévoir à partir de ${formatBytes(storage.thresholdBytes)}.` : "";
  return { key: "storage", name: "Fichiers gardés dans la base", detail: `${measure}${threshold}`, tone: "ok", label: "Sous le seuil" };
}

// Toutes les lignes de la carte, dans l'ordre d'affichage.
export function systemHealthRows(system, now = new Date()) {
  const rows = [];
  if (system?.backups?.monitored) {
    for (const check of system.backups.checks) rows.push(backupCheckRow(check, { offsiteEncrypted: system.backups.offsiteEncrypted, now }));
  }
  if (system?.storage) rows.push(storageRow(system.storage));
  return rows;
}
