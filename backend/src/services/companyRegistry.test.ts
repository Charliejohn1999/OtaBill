import assert from "node:assert/strict";
import test from "node:test";
import { normalizeFranceCompany, normalizeSwitzerlandCompany } from "./companyRegistry.js";

test("normalizes a France company directory result", () => {
  const result = normalizeFranceCompany({
    siren: "552100554",
    nom_complet: "PEUGEOT SA",
    nature_juridique: "SA à conseil d'administration",
    siege: {
      siret: "55210055400013",
      adresse: "7 RUE HENRI SAINTE-CLAIRE DEVILLE 92500 RUEIL-MALMAISON",
      code_postal: "92500",
      libelle_commune: "RUEIL-MALMAISON",
      etat_administratif: "A",
    },
  });

  assert.deepEqual(result, {
    externalId: "55210055400013",
    country: "FR",
    legalName: "PEUGEOT SA",
    registryNumber: "552100554",
    establishmentNumber: "55210055400013",
    legalForm: "SA à conseil d'administration",
    status: "ACTIVE",
    address: {
      street: "7 RUE HENRI SAINTE-CLAIRE DEVILLE 92500 RUEIL-MALMAISON",
      postalCode: "92500",
      city: "RUEIL-MALMAISON",
      country: "FR",
    },
    source: "FR_COMPANY_DIRECTORY",
  });
});

test("normalizes a Switzerland Zefix result", () => {
  const result = normalizeSwitzerlandCompany({
    uid: "CHE123456789",
    ehraid: "123456",
    name: "Acme Suisse SA",
    legalForm: { name: "Aktiengesellschaft" },
    status: "ACTIVE",
    address: {
      street: "Rue du Lac 1",
      swissZipCode: "1200",
      city: "Genève",
    },
  });

  assert.deepEqual(result, {
    externalId: "CHE123456789",
    country: "CH",
    legalName: "Acme Suisse SA",
    registryNumber: "CHE-123456789",
    establishmentNumber: "123456",
    legalForm: "Aktiengesellschaft",
    status: "ACTIVE",
    address: {
      street: "Rue du Lac 1",
      postalCode: "1200",
      city: "Genève",
      country: "CH",
    },
    source: "ZEFIX",
  });
});
