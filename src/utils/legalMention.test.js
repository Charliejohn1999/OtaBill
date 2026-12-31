import { describe, expect, it } from "vitest";
import { cleanLegalMention, initialLegalMention } from "./legalMention.js";

describe("mention légale d'un document (PDF-04)", () => {
  it("retire l'ancien texte par défaut, sous toutes ses écritures", () => {
    expect(cleanLegalMention("TVA non applicable, art. 293 B du CGI.")).toBe("");
    expect(cleanLegalMention("tva non applicable art 293B du CGI")).toBe("");
    expect(cleanLegalMention("TVA non applicable, art. 293 B du CGI.\nMotif de l'avoir : erreur de prix")).toBe("Motif de l'avoir : erreur de prix");
  });

  it("garde ce que l'utilisateur a écrit", () => {
    expect(cleanLegalMention(" Autoliquidation de la TVA ")).toBe("Autoliquidation de la TVA");
    expect(cleanLegalMention(null)).toBe("");
  });

  it("un nouveau document reprend le devis d'origine, sinon le réglage du compte, jamais le droit français par défaut", () => {
    expect(initialLegalMention(null, "Mention du devis", "Mention du compte")).toBe("Mention du devis");
    expect(initialLegalMention(null, "", "Mention du compte")).toBe("Mention du compte");
    expect(initialLegalMention(null, undefined, "TVA non applicable, art. 293 B du CGI.")).toBe("");
    expect(initialLegalMention(null)).toBe("");
  });

  it("un document existant garde sa mention, même effacée", () => {
    expect(initialLegalMention({ legal: "" }, "Mention du devis", "Mention du compte")).toBe("");
    expect(initialLegalMention({ legal: "Mention propre" }, "", "Mention du compte")).toBe("Mention propre");
    expect(initialLegalMention({ legal: "TVA non applicable, art. 293 B du CGI." }, "", "Mention du compte")).toBe("");
  });
});
