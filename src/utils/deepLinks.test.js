import { describe, expect, it } from "vitest";
import { draftToPrefill, isResumablePath, proposalFromLocation, rememberReturnPath, takeReturnPath } from "./deepLinks";

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

describe("liens de proposition", () => {
  it("reconnaît les trois propositions et ignore le reste", () => {
    expect(proposalFromLocation("/devis/nouveau", "?brouillon=d1&client=c1")).toEqual({ type: "draft", draftId: "d1", clientId: "c1" });
    expect(proposalFromLocation("/factures/nouvelle", "?devis=q1")).toEqual({ type: "prefill", prefill: { fromDevis: "q1" } });
    expect(proposalFromLocation("/factures/f1", "?relance=1")).toEqual({ type: "prefill", prefill: { openSend: true } });
    expect(proposalFromLocation("/factures/nouvelle", "?relance=1")).toBeNull();
    expect(proposalFromLocation("/devis/nouveau", "")).toBeNull();
    expect(proposalFromLocation("/clients", "?brouillon=d1")).toBeNull();
  });

  it("transforme un brouillon en pré-remplissage, sans client imposé", () => {
    const prefill = draftToPrefill({ id: "d1", title: "Site", result: { quote: { title: "Site", summary: "s", lines: [{ label: "Maquette", quantity: 2, unitPrice: 800 }], paymentTerms: "30 jours" } } }, "c1");
    expect(prefill).toMatchObject({ aiDraftId: "d1", subtitle: "Site", clientId: "c1", payment: "30 jours", lines: [{ label: "Maquette", qty: 2, price: 800 }] });
    expect(draftToPrefill({ id: "d1", result: null })).toBeNull();
  });
});

describe("retour après connexion", () => {
  it("ne mémorise que les chemins porteurs d'une intention", () => {
    const storage = memoryStorage();
    expect(rememberReturnPath("/clients", "", storage)).toBe(false);
    expect(rememberReturnPath("/oauth/authorize", "?client_id=a", storage, 1000)).toBe(true);
    expect(takeReturnPath(storage, 2000)).toBe("/oauth/authorize?client_id=a");
    expect(takeReturnPath(storage, 2000)).toBeNull();
    expect(isResumablePath("/factures/f1", "?relance=1")).toBe(true);
  });

  it("refuse un retour expiré, externe ou altéré", () => {
    const storage = memoryStorage();
    rememberReturnPath("/oauth/authorize", "?client_id=a", storage, 0);
    expect(takeReturnPath(storage, 16 * 60 * 1000)).toBeNull();
    for (const path of ["//evil.example/oauth/authorize", "https://evil.example/oauth/authorize", "/reglages", "javascript:alert(1)"]) {
      storage.setItem("otabill_return_to", JSON.stringify({ path, at: 0 }));
      expect(takeReturnPath(storage, 1)).toBeNull();
    }
    storage.setItem("otabill_return_to", "not json");
    expect(takeReturnPath(storage, 1)).toBeNull();
  });
});
