import assert from "node:assert/strict";
import test from "node:test";
import {
  CompanyRegistryUnavailableError,
  SwitzerlandCompanyRegistryProvider,
  normalizeFranceCompany,
  normalizeSwitzerlandCompany,
} from "./companyRegistry.js";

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

test("searches Zefix with backend credentials and a tolerant response shape", async () => {
  let requestInit: RequestInit | undefined;
  const fetcher: typeof fetch = async (_input, init) => {
    requestInit = init;
    return new Response(JSON.stringify({
      results: [{
        uid: "CHE987654321",
        name: "OtaBill Suisse SA",
        status: "ACTIVE",
      }],
    }), { status: 200 });
  };
  const provider = new SwitzerlandCompanyRegistryProvider(fetcher, 1000, "https://zefix.test", "demo", "secret");

  const results = await provider.search("OtaBill", 5);

  assert.equal(results[0]?.legalName, "OtaBill Suisse SA");
  assert.equal(results[0]?.registryNumber, "CHE-987654321");
  assert.equal(requestInit?.headers && new Headers(requestInit.headers).get("Authorization"), "Basic ZGVtbzpzZWNyZXQ=");
  assert.deepEqual(JSON.parse(String(requestInit?.body)), {
    name: "OtaBill",
    searchType: "CONTAINS",
    maxEntries: 5,
    activeOnly: false,
  });
});

test("reports a clear Zefix configuration error when credentials are missing", async () => {
  const provider = new SwitzerlandCompanyRegistryProvider(fetch, 1000, "https://zefix.test", "", "");

  await assert.rejects(
    () => provider.search("OtaBill", 5),
    (error) => error instanceof CompanyRegistryUnavailableError
      && error.publicMessage === "La recherche Suisse n’est pas configurée. Vous pouvez saisir le client manuellement.",
  );
});
