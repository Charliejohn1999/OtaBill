import { describe, expect, it } from "vitest";
import { consentIdentity, grantIdentity } from "./oauthIdentity";

describe("IA-05 identité d'une application sur l'écran de consentement", () => {
  it("met le domaine de destination en avant et donne le nom pour une déclaration", () => {
    const identity = consentIdentity({ client: { name: "Claude" }, redirectTarget: "pirate.example", redirectLocal: false });
    expect(identity.subject).toBe("pirate.example");
    expect(identity.lede).toContain("se présente comme « Claude » (nom déclaré, non vérifié)");
    expect(identity.connected).toBe("pirate.example est connecté à OtaBill");
  });

  it("décrit une application locale par son adresse sur l'appareil, jamais par son seul nom", () => {
    const identity = consentIdentity({ client: { name: "Claude Code" }, redirectTarget: "localhost:53124", redirectLocal: true });
    expect(identity.subject).toBe("une application de cet appareil");
    expect(identity.lede).toContain("répond sur localhost:53124");
    expect(identity.lede).toContain("« Claude Code »");
  });

  it("décrit une application à schéma privé par ce schéma", () => {
    const identity = consentIdentity({ client: { name: "Éditeur" }, redirectTarget: "cursor", redirectApp: true });
    expect(identity.subject).toBe("une application installée");
    expect(identity.lede).toContain("s'ouvre par un lien cursor://");
  });

  it("reste lisible sans nom déclaré", () => {
    expect(consentIdentity({ client: { name: "" }, redirectTarget: "outil.example" }).lede).toContain("ne déclare aucun nom");
  });

  it("montre la destination sous le nom dans la liste des applications connectées", () => {
    expect(grantIdentity({ clientName: "Claude", clientTarget: "claude.ai" })).toEqual({ title: "Claude", detail: "claude.ai" });
    expect(grantIdentity({ clientName: "claude.ai", clientTarget: "claude.ai" })).toEqual({ title: "claude.ai", detail: "" });
    expect(grantIdentity({ clientName: "", clientTarget: null })).toEqual({ title: "Application", detail: "" });
  });
});
