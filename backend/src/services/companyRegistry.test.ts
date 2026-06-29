import assert from "node:assert/strict";
import test from "node:test";
import {
  CompanyRegistryUnavailableError,
  SwissUidRegistryProvider,
  normalizeFranceCompany,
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

// --- Switzerland UID register (SOAP) ---

const SEARCH_ENDPOINT = "https://uid.test/V5.0/PublicServices.svc";

function soapResponse(inner: string) {
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?>` +
      `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">` +
      `<s:Body>${inner}</s:Body></s:Envelope>`,
    { status: 200, headers: { "Content-Type": "text/xml" } },
  );
}

function organisationXml(opts: {
  uid: string;
  name: string;
  legalForm?: string;
  street?: string;
  houseNumber?: string;
  zip?: string;
  town?: string;
  status?: string;
  vatStatus?: string;
}) {
  return (
    `<a:organisation xmlns:a="http://www.uid.admin.ch/xmlns/uid-wse-types/5">` +
    `<a:organisationIdentification>` +
    `<a:uid><a:uidOrganisationIdCategorie>CHE</a:uidOrganisationIdCategorie>` +
    `<a:uidOrganisationId>${opts.uid}</a:uidOrganisationId></a:uid>` +
    `<a:organisationName>${opts.name}</a:organisationName>` +
    (opts.legalForm ? `<a:legalForm>${opts.legalForm}</a:legalForm>` : "") +
    `</a:organisationIdentification>` +
    (opts.street || opts.zip || opts.town
      ? `<a:address>` +
        (opts.street ? `<a:street>${opts.street}</a:street>` : "") +
        (opts.houseNumber ? `<a:houseNumber>${opts.houseNumber}</a:houseNumber>` : "") +
        (opts.zip ? `<a:swissZipCode>${opts.zip}</a:swissZipCode>` : "") +
        (opts.town ? `<a:town>${opts.town}</a:town>` : "") +
        `</a:address>`
      : "") +
    (opts.status ? `<a:organisationStatus>${opts.status}</a:organisationStatus>` : "") +
    (opts.vatStatus ? `<a:vatStatus>${opts.vatStatus}</a:vatStatus>` : "") +
    `</a:organisation>`
  );
}

test("searches the Swiss UID register by name without any credentials", async () => {
  let requestInit: RequestInit | undefined;
  let requestUrl: string | undefined;
  const fetcher: typeof fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return soapResponse(
      `<SearchResponse>` +
        organisationXml({
          uid: "105854342",
          name: "Acme Suisse SA",
          legalForm: "0106",
          street: "Rue du Lac",
          houseNumber: "1",
          zip: "1200",
          town: "Genève",
          status: "ACTIVE",
          vatStatus: "ACTIVE",
        }) +
        `</SearchResponse>`,
    );
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  const results = await provider.search("Acme", 8);

  // Calls the SOAP endpoint (no ?wsdl), no Authorization header.
  assert.equal(requestUrl, SEARCH_ENDPOINT);
  const headers = new Headers(requestInit?.headers);
  assert.equal(headers.get("Authorization"), null);
  assert.match(headers.get("SOAPAction") ?? "", /IPublicServices\/Search$/);
  assert.match(String(requestInit?.body), /<typ:organisationName>Acme<\/typ:organisationName>/);

  assert.deepEqual(results, [
    {
      externalId: "CHE-105.854.342",
      country: "CH",
      legalName: "Acme Suisse SA",
      registryNumber: "CHE-105.854.342",
      vatNumber: "CHE-105.854.342 TVA",
      legalForm: "Société anonyme",
      status: "ACTIVE",
      address: { street: "Rue du Lac 1", postalCode: "1200", city: "Genève", country: "CH" },
      source: "UID_REGISTER",
    },
  ]);
});

test("treats a CHE-formatted query as an exact UID lookup (GetByUID)", async () => {
  let action: string | undefined;
  let body: string | undefined;
  const fetcher: typeof fetch = async (_input, init) => {
    action = new Headers(init?.headers).get("SOAPAction") ?? undefined;
    body = String(init?.body);
    return soapResponse(
      `<GetByUIDResponse>` + organisationXml({ uid: "105854342", name: "Acme Suisse SA" }) + `</GetByUIDResponse>`,
    );
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  const results = await provider.search("CHE-105.854.342", 8);

  assert.match(action ?? "", /IPublicServices\/GetByUID$/);
  assert.match(body ?? "", /<typ:uidOrganisationId>105854342<\/typ:uidOrganisationId>/);
  assert.equal(results.length, 1);
  assert.equal(results[0]?.registryNumber, "CHE-105.854.342");
});

test("normalizes incomplete records (missing address, legal form, vat)", async () => {
  const fetcher: typeof fetch = async () =>
    soapResponse(`<SearchResponse>` + organisationXml({ uid: "112233445", name: "Minimal Sàrl" }) + `</SearchResponse>`);
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  const results = await provider.search("Minimal", 8);

  assert.deepEqual(results, [
    {
      externalId: "CHE-112.233.445",
      country: "CH",
      legalName: "Minimal Sàrl",
      registryNumber: "CHE-112.233.445",
      status: "UNKNOWN",
      source: "UID_REGISTER",
    },
  ]);
});

test("caps normalized results to the requested limit", async () => {
  const orgs = Array.from({ length: 15 }, (_, i) =>
    organisationXml({ uid: `10000000${String(i).padStart(1, "0")}`.slice(0, 9), name: `Company ${i}` }),
  ).join("");
  const fetcher: typeof fetch = async () => soapResponse(`<SearchResponse>${orgs}</SearchResponse>`);
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  const results = await provider.search("Company", 8);

  assert.equal(results.length, 8);
});

test("turns a SOAP fault into a friendly registry error (never raw XML)", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(
      `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>` +
        `<s:Fault><faultstring>Internal error</faultstring></s:Fault></s:Body></s:Envelope>`,
      { status: 200, headers: { "Content-Type": "text/xml" } },
    );
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  await assert.rejects(
    () => provider.search("Acme", 8),
    (error) =>
      error instanceof CompanyRegistryUnavailableError && !/<.*Fault/.test(error.publicMessage),
  );
});

test("turns a network failure into a friendly registry error", async () => {
  const fetcher: typeof fetch = async () => {
    throw new Error("ECONNRESET");
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SEARCH_ENDPOINT}?wsdl`);

  await assert.rejects(
    () => provider.search("Acme", 8),
    (error) => error instanceof CompanyRegistryUnavailableError,
  );
});
