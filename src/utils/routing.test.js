import { describe, it, expect } from "vitest";
import { pathForView, routeFromPath, EDITOR_VIEWS } from "./routing.js";

// Régression : la refonte routing (semaine 2) avait cassé /connexion via une
// boucle de redirection. Ces tests verrouillent la correspondance URL<->vue.

describe("pathForView", () => {
  it("mappe les écrans statiques vers leur URL", () => {
    expect(pathForView("dashboard")).toBe("/");
    expect(pathForView("factures")).toBe("/factures");
    expect(pathForView("settings")).toBe("/reglages");
    expect(pathForView("devis-new")).toBe("/devis/nouveau");
  });

  it("injecte l'id pour les écrans paramétrés", () => {
    expect(pathForView("client", "c1")).toBe("/clients/c1");
    expect(pathForView("devis-edit", "d42")).toBe("/devis/d42");
    expect(pathForView("facture-edit", "f7")).toBe("/factures/f7");
  });

  it("retombe sur l'accueil pour une vue inconnue", () => {
    expect(pathForView("n-existe-pas")).toBe("/");
  });
});

describe("routeFromPath", () => {
  it("résout les chemins statiques", () => {
    expect(routeFromPath("/")).toEqual({ view: "dashboard", id: null });
    expect(routeFromPath("/factures")).toEqual({ view: "factures", id: null });
    expect(routeFromPath("/reglages")).toEqual({ view: "settings", id: null });
  });

  it("extrait l'id des chemins paramétrés", () => {
    expect(routeFromPath("/clients/c1")).toEqual({ view: "client", id: "c1" });
    expect(routeFromPath("/devis/d42")).toEqual({ view: "devis-edit", id: "d42" });
    expect(routeFromPath("/factures/f7")).toEqual({ view: "facture-edit", id: "f7" });
  });

  it("distingue /devis/nouveau de /devis/:id", () => {
    expect(routeFromPath("/devis/nouveau")).toEqual({ view: "devis-new", id: null });
    expect(routeFromPath("/factures/nouvelle")).toEqual({ view: "facture-new", id: null });
  });

  it("retombe sur le dashboard pour un chemin inconnu", () => {
    expect(routeFromPath("/n-existe-pas")).toEqual({ view: "dashboard", id: null });
  });
});

describe("aller-retour vue -> URL -> vue", () => {
  it("est stable pour tous les écrans statiques", () => {
    for (const view of ["dashboard", "suivi", "clients", "devis", "devis-new", "factures", "facture-new", "apparence", "settings", "assistant", "admin"]) {
      const round = routeFromPath(pathForView(view)).view;
      expect(round).toBe(view);
    }
  });

  it("est stable pour les écrans paramétrés", () => {
    expect(routeFromPath(pathForView("client", "c1"))).toEqual({ view: "client", id: "c1" });
    expect(routeFromPath(pathForView("devis-edit", "d1"))).toEqual({ view: "devis-edit", id: "d1" });
    expect(routeFromPath(pathForView("facture-edit", "f1"))).toEqual({ view: "facture-edit", id: "f1" });
  });
});

describe("EDITOR_VIEWS", () => {
  it("liste les vues éditeur (sidebar repliée)", () => {
    expect(EDITOR_VIEWS).toContain("devis-new");
    expect(EDITOR_VIEWS).toContain("facture-edit");
    expect(EDITOR_VIEWS).not.toContain("dashboard");
  });
});
