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

// --- Switzerland: UID register PublicServices SOAP (V5.0) ---
//
// Mocked responses mirror the real contract checked into backend/docs/uid-wse/:
// an eCH-0108 organisationType made of organisation/organisationIdentification +
// address, plus uidregInformation / vatRegisterInformation.

const SOAP_ENDPOINT = "https://uid.test/V5.0/PublicServices.svc";

function soapEnvelope(inner: string) {
  return (
    `<?xml version="1.0" encoding="utf-8"?>` +
    `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">` +
    `<s:Body>${inner}</s:Body></s:Envelope>`
  );
}

// Content of an eCH-0108 organisationType: organisation (eCH-0098) with its
// identification (eCH-0097) + address, plus uidreg/vat register information.
function orgContent(opts: {
  uid: string;
  name: string;
  legalForm?: string;
  street?: string;
  houseNumber?: string;
  zip?: string;
  town?: string;
  canton?: string;
  publicStatus?: string;
  vatStatus?: string;
}) {
  const ns = `xmlns:a="http://www.ech.ch/xmlns/eCH-0108/5" xmlns:b="http://www.ech.ch/xmlns/eCH-0098/5" xmlns:c="http://www.ech.ch/xmlns/eCH-0097/5"`;
  return (
    `<b:organisation ${ns}>` +
    `<c:organisationIdentification>` +
    `<c:uid><c:uidOrganisationIdCategorie>CHE</c:uidOrganisationIdCategorie>` +
    `<c:uidOrganisationId>${opts.uid}</c:uidOrganisationId></c:uid>` +
    `<c:organisationName>${opts.name}</c:organisationName>` +
    (opts.legalForm ? `<c:legalForm>${opts.legalForm}</c:legalForm>` : "") +
    `</c:organisationIdentification>` +
    (opts.street || opts.zip || opts.town
      ? `<b:address>` +
        (opts.street ? `<b:street>${opts.street}</b:street>` : "") +
        (opts.houseNumber ? `<b:houseNumber>${opts.houseNumber}</b:houseNumber>` : "") +
        (opts.town ? `<b:town>${opts.town}</b:town>` : "") +
        (opts.zip ? `<b:swissZipCode>${opts.zip}</b:swissZipCode>` : "") +
        (opts.canton ? `<b:cantonAbbreviation>${opts.canton}</b:cantonAbbreviation>` : "") +
        `</b:address>`
      : "") +
    `</b:organisation>` +
    (opts.publicStatus
      ? `<a:uidregInformation ${ns}><a:uidregPublicStatus>${opts.publicStatus}</a:uidregPublicStatus></a:uidregInformation>`
      : "") +
    (opts.vatStatus
      ? `<a:vatRegisterInformation ${ns}><a:vatStatus>${opts.vatStatus}</a:vatStatus></a:vatRegisterInformation>`
      : "")
  );
}

function searchResponse(orgs: Array<Parameters<typeof orgContent>[0]>) {
  return soapEnvelope(
    `<SearchResponse xmlns="http://www.uid.admin.ch/xmlns/uid-wse"><SearchResult>` +
      orgs
        .map(
          (opts) =>
            `<a:uidEntitySearchResultItem xmlns:a="http://www.uid.admin.ch/xmlns/uid-wse/5">` +
            `<a:organisation>${orgContent(opts)}</a:organisation>` +
            `<a:rating>100</a:rating><a:isHistoryMatch>false</a:isHistoryMatch>` +
            `</a:uidEntitySearchResultItem>`,
        )
        .join("") +
      `</SearchResult></SearchResponse>`,
  );
}

function getByUidResponse(opts: Parameters<typeof orgContent>[0]) {
  return soapEnvelope(
    `<GetByUIDResponse xmlns="http://www.uid.admin.ch/xmlns/uid-wse"><GetByUIDResult>` +
      `<organisationType>${orgContent(opts)}</organisationType>` +
      `</GetByUIDResult></GetByUIDResponse>`,
  );
}

test("searches the UID register by name without credentials and per the real contract", async () => {
  let requestUrl: string | undefined;
  let requestInit: RequestInit | undefined;
  const fetcher: typeof fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(
      searchResponse([
        {
          uid: "116281632",
          name: "Nestlé SA",
          legalForm: "0106",
          street: "Avenue Nestlé",
          houseNumber: "55",
          zip: "1800",
          town: "Vevey",
          canton: "VD",
          publicStatus: "1",
          vatStatus: "2",
        },
      ]),
      { status: 200, headers: { "Content-Type": "text/xml" } },
    );
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  const results = await provider.search("Nestlé", 8);

  // Hits the SOAP endpoint (no ?wsdl), no Authorization header.
  assert.equal(requestUrl, SOAP_ENDPOINT);
  const headers = new Headers(requestInit?.headers);
  assert.equal(headers.get("Authorization"), null);
  assert.equal(headers.get("SOAPAction"), '"http://www.uid.admin.ch/xmlns/uid-wse/IPublicServices/Search"');
  // Real request wrappers and namespaces.
  const body = String(requestInit?.body);
  assert.match(body, /<uid:Search>/);
  assert.match(body, /<t5:uidEntitySearchParameters><t5:organisationName>Nestlé<\/t5:organisationName>/);
  assert.match(body, /<sh:maxNumberOfRecords>8<\/sh:maxNumberOfRecords>/);

  assert.deepEqual(results, [
    {
      externalId: "CHE-116.281.632",
      country: "CH",
      legalName: "Nestlé SA",
      registryNumber: "CHE-116.281.632",
      vatNumber: "CHE-116.281.632 TVA",
      legalForm: "Société anonyme",
      status: "ACTIVE",
      address: { street: "Avenue Nestlé 55", postalCode: "1800", city: "Vevey", country: "CH" },
      source: "UID_REGISTER",
    },
  ]);
});

test("treats a CHE-formatted query as an exact GetByUID lookup", async () => {
  let action: string | undefined;
  let body: string | undefined;
  const fetcher: typeof fetch = async (_input, init) => {
    action = new Headers(init?.headers).get("SOAPAction") ?? undefined;
    body = String(init?.body);
    return new Response(
      getByUidResponse({ uid: "116281632", name: "Nestlé SA", publicStatus: "1" }),
      { status: 200 },
    );
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  const results = await provider.search("CHE-116.281.632", 8);

  assert.equal(action, '"http://www.uid.admin.ch/xmlns/uid-wse/IPublicServices/GetByUID"');
  assert.match(body ?? "", /<uid:GetByUID><uid:uid>/);
  assert.match(body ?? "", /<e97:uidOrganisationIdCategorie>CHE<\/e97:uidOrganisationIdCategorie>/);
  assert.match(body ?? "", /<e97:uidOrganisationId>116281632<\/e97:uidOrganisationId>/);
  assert.equal(results.length, 1);
  assert.equal(results[0]?.registryNumber, "CHE-116.281.632");
});

test("get() returns the normalized organisation from GetByUID", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(
      getByUidResponse({
        uid: "116281632",
        name: "Nestlé SA",
        street: "Avenue Nestlé",
        houseNumber: "55",
        zip: "1800",
        town: "Vevey",
        publicStatus: "1",
        vatStatus: "2",
      }),
      { status: 200 },
    );
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  const result = await provider.get("CHE-116.281.632");

  assert.equal(result?.legalName, "Nestlé SA");
  assert.equal(result?.registryNumber, "CHE-116.281.632");
  assert.equal(result?.address?.street, "Avenue Nestlé 55");
  assert.equal(result?.address?.postalCode, "1800");
  assert.equal(result?.address?.city, "Vevey");
  assert.equal(result?.status, "ACTIVE");
});

test("normalizes incomplete records (missing address, legal form, vat, status)", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(searchResponse([{ uid: "112233445", name: "Minimal Sàrl" }]), { status: 200 });
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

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

test("maps a deleted public status to INACTIVE", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(
      searchResponse([{ uid: "100200300", name: "Old AG", publicStatus: "0" }]),
      { status: 200 },
    );
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  const results = await provider.search("Old", 8);

  assert.equal(results[0]?.status, "INACTIVE");
});

test("caps normalized results to the requested limit", async () => {
  const orgs = Array.from({ length: 15 }, (_, i) => ({
    uid: String(100000000 + i),
    name: `Company ${i}`,
    publicStatus: "1",
  }));
  const fetcher: typeof fetch = async () => new Response(searchResponse(orgs), { status: 200 });
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  const results = await provider.search("Company", 8);

  assert.equal(results.length, 8);
});

test("turns a SOAP fault into a friendly registry error (never raw XML)", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(
      soapEnvelope(
        `<s:Fault><faultcode>s:Server</faultcode><faultstring>Internal error</faultstring>` +
          `<detail><businessFault xmlns="http://www.uid.admin.ch/xmlns/uid-wse-shared/2">` +
          `<error>boom</error></businessFault></detail></s:Fault>`,
      ),
      { status: 500, headers: { "Content-Type": "text/xml" } },
    );
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  await assert.rejects(
    () => provider.search("Nestlé", 8),
    (error) =>
      error instanceof CompanyRegistryUnavailableError && !/Fault|<|>/.test(error.publicMessage),
  );
});

test("detects a SOAP fault returned with HTTP 200", async () => {
  const fetcher: typeof fetch = async () =>
    new Response(
      soapEnvelope(`<s:Fault><faultstring>nope</faultstring></s:Fault>`),
      { status: 200, headers: { "Content-Type": "text/xml" } },
    );
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  await assert.rejects(
    () => provider.search("Nestlé", 8),
    (error) => error instanceof CompanyRegistryUnavailableError,
  );
});

test("turns a network failure into a friendly registry error", async () => {
  const fetcher: typeof fetch = async () => {
    throw new Error("ECONNRESET");
  };
  const provider = new SwissUidRegistryProvider(fetcher, 5000, `${SOAP_ENDPOINT}?wsdl`);

  await assert.rejects(
    () => provider.search("Nestlé", 8),
    (error) => error instanceof CompanyRegistryUnavailableError,
  );
});
