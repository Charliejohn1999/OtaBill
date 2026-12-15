import { describe, expect, it } from "vitest";
import { backupCheckRow, formatBytes, sinceLabel, storageRow, systemHealthRows } from "./systemHealth";

const NOW = new Date("2026-12-15T19:00:00.000Z");
const ago = (hours) => new Date(NOW.getTime() - hours * 3600 * 1000).toISOString();

describe("carte Sauvegardes et stockage (INF-02, MAIL-05)", () => {
  it("dit depuis quand, en minutes, heures puis jours", () => {
    expect(sinceLabel(ago(0), NOW)).toBe("à l'instant");
    expect(sinceLabel(ago(0.5), NOW)).toBe("il y a 30 minutes");
    expect(sinceLabel(ago(3), NOW)).toBe("il y a 3 heures");
    expect(sinceLabel(ago(47), NOW)).toBe("il y a 47 heures");
    expect(sinceLabel(ago(72), NOW)).toBe("il y a 3 jours");
    expect(sinceLabel(new Date(NOW.getTime() + 5000).toISOString(), NOW)).toBe("à l'instant");
  });

  it("donne à chaque contrôle un repère et une phrase", () => {
    const ok = backupCheckRow({ key: "local", state: "ok", at: ago(3) }, { now: NOW });
    expect(ok).toMatchObject({ name: "Sauvegarde locale", tone: "ok", label: "À jour" });
    expect(ok.detail).toBe("Chaque jour, sur le serveur. Dernière réussie il y a 3 heures.");

    const late = backupCheckRow({ key: "restore", state: "late", at: ago(9 * 24) }, { now: NOW });
    expect(late).toMatchObject({ tone: "late", label: "En retard" });
    expect(late.detail).toContain("Dernière réussie il y a 9 jours.");

    expect(backupCheckRow({ key: "local", state: "missing", at: null }, { now: NOW })).toMatchObject({ tone: "late", label: "Jamais réussi" });
  });

  it("distingue une copie hors site à configurer, non prévue, en clair et chiffrée", () => {
    const missing = backupCheckRow({ key: "offsite", state: "missing", at: null }, { now: NOW });
    expect(missing).toMatchObject({ tone: "late", label: "À configurer" });
    expect(missing.detail).toContain("emporterait la base et ses sauvegardes");

    expect(backupCheckRow({ key: "offsite", state: "off", at: null }, { now: NOW })).toMatchObject({ tone: "neutral", label: "Non prévue" });

    const clear = backupCheckRow({ key: "offsite", state: "ok", at: ago(1) }, { offsiteEncrypted: false, now: NOW });
    expect(clear).toMatchObject({ tone: "wait", label: "Non chiffrée" });
    expect(clear.detail).toContain("partent en clair");

    const sealed = backupCheckRow({ key: "offsite", state: "ok", at: ago(1) }, { offsiteEncrypted: true, now: NOW });
    expect(sealed).toMatchObject({ tone: "ok", label: "À jour" });
    expect(sealed.detail).toContain("Chiffrée avant l'envoi.");
  });

  it("écrit les tailles en Mo puis en Go", () => {
    expect(formatBytes(0)).toBe("0 Mo");
    expect(formatBytes(300 * 1024)).toBe("moins de 1 Mo");
    expect(formatBytes(182 * 1024 * 1024)).toBe("182 Mo");
    expect(formatBytes(1.44 * 1024 * 1024 * 1024)).toBe("1,4 Go");
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe("2 Go");
  });

  it("signale le volume de fichiers qui déclenche la migration", () => {
    const GB = 1024 * 1024 * 1024;
    const under = storageRow({ fileBytes: 0.2 * GB, databaseBytes: 0.4 * GB, thresholdBytes: 2 * GB, overThreshold: false });
    expect(under).toMatchObject({ tone: "ok", label: "Sous le seuil" });
    expect(under.detail).toBe("Pièces jointes, PDF et logos : 205 Mo sur une base de 410 Mo. Migration vers un stockage objet à prévoir à partir de 2 Go.");

    const over = storageRow({ fileBytes: 2.5 * GB, databaseBytes: 3 * GB, thresholdBytes: 2 * GB, overThreshold: true });
    expect(over).toMatchObject({ tone: "wait", label: "Migration à prévoir" });
    expect(over.detail).toContain("Le seuil de 2 Go est atteint");

    const noThreshold = storageRow({ fileBytes: 5 * GB, databaseBytes: 6 * GB, thresholdBytes: 0, overThreshold: false });
    expect(noThreshold.detail).toBe("Pièces jointes, PDF et logos : 5 Go sur une base de 6 Go.");
  });

  it("n'affiche pas de contrôle de sauvegarde quand rien n'est surveillé", () => {
    const storage = { fileBytes: 1, databaseBytes: 2, thresholdBytes: 0, overThreshold: false };
    expect(systemHealthRows({ backups: { monitored: false, checks: [] }, storage }, NOW).map((row) => row.key)).toEqual(["storage"]);
    const all = systemHealthRows({
      backups: { monitored: true, offsiteEncrypted: true, checks: [
        { key: "local", state: "ok", at: ago(2) }, { key: "offsite", state: "ok", at: ago(1) }, { key: "restore", state: "ok", at: ago(30) },
      ] },
      storage,
    }, NOW);
    expect(all.map((row) => row.key)).toEqual(["local", "offsite", "restore", "storage"]);
    expect(all.every((row) => row.tone === "ok")).toBe(true);
  });
});
