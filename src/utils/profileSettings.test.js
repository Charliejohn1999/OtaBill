import { describe, expect, it } from "vitest";
import { missingProfileFields, profileFormatErrors } from "./profileSettings";

const complete = {
  name: "Jeanne Martin",
  initials: "JM",
  company: "Studio Martin",
  address: "Rue du Lac 1",
  postalCode: "1000",
  city: "Lausanne",
  country: "Suisse",
  siret: "CHE-123.456.789",
};

describe("profile settings rules", () => {
  it("does not block saving a partial profile, but lists what documents still need", () => {
    const partial = { name: "Jeanne Martin", initials: "JM", company: "", address: "", city: "Lausanne" };
    expect(profileFormatErrors(partial)).toEqual({});
    expect(missingProfileFields(partial)).toEqual(["company", "address", "postalCode", "country", "siret"]);
    expect(missingProfileFields(complete)).toEqual([]);
  });

  it("blocks only malformed values and the account identity", () => {
    expect(profileFormatErrors({ ...complete, siret: "12", emailReplyTo: "pas-une-adresse" })).toEqual({
      siret: "Le numéro d'identification est trop court.",
      emailReplyTo: "Adresse de réponse invalide.",
    });
    expect(profileFormatErrors({ ...complete, name: " ", initials: "ABCDE" })).toEqual({
      name: "Indiquez votre nom complet.",
      initials: "4 caractères maximum.",
    });
  });
});
