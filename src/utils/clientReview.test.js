import { describe, expect, it } from "vitest";
import { clientNeedsReview, clientReviewNotice } from "./clientReview";

describe("fiche client créée par un assistant (IA-01)", () => {
  it("n'a rien à signaler pour une fiche créée dans OtaBill ou déjà vérifiée", () => {
    expect(clientNeedsReview({ name: "Atelier" })).toBe(false);
    expect(clientReviewNotice({ name: "Atelier", assistantCreatedAt: null })).toBeNull();
    expect(clientNeedsReview({ assistantCreatedAt: "2026-12-15T10:00:00Z", assistantReviewedAt: "2026-12-15T11:00:00Z" })).toBe(false);
    expect(clientReviewNotice(null)).toBeNull();
  });

  it("nomme l'application, le jour en heure suisse et l'adresse à vérifier", () => {
    const notice = clientReviewNotice({ assistantCreatedAt: "2026-12-15T23:30:00Z", assistantReviewedAt: null, assistantName: "Claude", email: "boite@ailleurs.ch" });
    expect(notice).toBe("L'application connectée « Claude » a créé cette fiche le 16.12.2026. Vérifiez son nom et son adresse (boite@ailleurs.ch) : d'ici là, aucun document ne lui est envoyé depuis l'assistant.");
  });

  it("reste lisible sans nom d'application ni adresse", () => {
    const notice = clientReviewNotice({ assistantCreatedAt: "2026-12-15T10:00:00Z" });
    expect(notice).toBe("Une application connectée a créé cette fiche le 15.12.2026. Vérifiez son nom et ajoutez son adresse e-mail : d'ici là, aucun document ne lui est envoyé depuis l'assistant.");
  });
});
