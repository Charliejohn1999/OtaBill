import { config } from "../config.js";

export type CompanyCountry = "FR" | "CH";
export type CompanyStatus = "ACTIVE" | "INACTIVE" | "UNKNOWN";
export type CompanySource = "FR_COMPANY_DIRECTORY" | "UID_REGISTER";

export type CompanySearchResult = {
  externalId: string;
  country: CompanyCountry;
  legalName: string;
  registryNumber?: string;
  establishmentNumber?: string;
  vatNumber?: string;
  legalForm?: string;
  status: CompanyStatus;
  address?: {
    street?: string;
    postalCode?: string;
    city?: string;
    country: CompanyCountry;
  };
  source: CompanySource;
};

export type CompanyRegistryProvider = {
  search(query: string, limit: number): Promise<CompanySearchResult[]>;
  get(externalId: string): Promise<CompanySearchResult | null>;
};

type Fetcher = typeof fetch;

const FR_BASE_URL = "https://recherche-entreprises.api.gouv.fr";
const MAX_QUERY_LENGTH = 120;

export class CompanyRegistryUnavailableError extends Error {
  constructor(
    message = "Le registre d’entreprises est temporairement indisponible.",
    readonly publicMessage = "Le registre d’entreprises est temporairement indisponible. Vous pouvez saisir le client manuellement.",
  ) {
    super(message);
    this.name = "CompanyRegistryUnavailableError";
  }
}

class CompanyRegistryHttpError extends CompanyRegistryUnavailableError {
  constructor(readonly status: number) {
    super(`Company registry request failed with status ${status}`);
    this.name = "CompanyRegistryHttpError";
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    const text = stringValue(value);
    if (text) return text;
  }
  return undefined;
}

function normalizeQuery(query: string) {
  return query.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH);
}

function compactAddress(parts: Array<string | undefined>) {
  return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || undefined;
}

async function fetchJson(fetcher: Fetcher, url: string, options: RequestInit, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new CompanyRegistryHttpError(response.status);
    return response.json();
  } catch (error) {
    if (error instanceof CompanyRegistryUnavailableError) throw error;
    throw new CompanyRegistryUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeFranceCompany(raw: unknown): CompanySearchResult | null {
  const row = asRecord(raw);
  const siege = asRecord(row.siege);
  const siren = firstString(row.siren);
  const siret = firstString(siege.siret);
  const legalName = firstString(row.nom_raison_sociale, row.nom_complet, siege.nom_commercial);

  if (!legalName || !siren) return null;

  const street = firstString(
    siege.adresse,
    compactAddress([
      firstString(siege.numero_voie),
      firstString(siege.type_voie),
      firstString(siege.libelle_voie),
    ]),
  );
  const status = firstString(siege.etat_administratif, row.etat_administratif) === "A" ? "ACTIVE" : "UNKNOWN";

  return {
    externalId: siret || siren,
    country: "FR",
    legalName,
    registryNumber: siren,
    establishmentNumber: siret,
    legalForm: firstString(row.nature_juridique, row.section_activite_principale),
    status,
    address: {
      street,
      postalCode: firstString(siege.code_postal),
      city: firstString(siege.libelle_commune, siege.libelle_commune_etranger),
      country: "FR",
    },
    source: "FR_COMPANY_DIRECTORY",
  };
}

export class FranceCompanyRegistryProvider implements CompanyRegistryProvider {
  constructor(private readonly fetcher: Fetcher = fetch, private readonly timeoutMs = config.companyRegistryTimeoutMs) {}

  async search(query: string, limit: number) {
    const q = normalizeQuery(query);
    const url = new URL("/search", FR_BASE_URL);
    url.searchParams.set("q", q);
    url.searchParams.set("per_page", String(Math.min(limit, 10)));
    const json = await fetchJson(this.fetcher, url.toString(), { method: "GET" }, this.timeoutMs);
    return asArray(asRecord(json).results).map(normalizeFranceCompany).filter((item): item is CompanySearchResult => Boolean(item)).slice(0, limit);
  }

  async get(externalId: string) {
    const results = await this.search(externalId, 1);
    return results[0] ?? null;
  }
}

// --- Switzerland: federal UID register (BFS) PublicServices SOAP web service ---
//
// Public, anonymous service (no credentials, no Basic Auth). Implemented strictly
// against the real V5.0 contract checked into `backend/docs/uid-wse/`:
//   - operations `Search` (by organisationName) and `GetByUID` (exact UID lookup);
//   - SOAP 1.1 / BasicHttpBinding (text/xml + quoted SOAPAction header);
//   - request `Search` -> searchParameters/uidEntitySearchParameters/organisationName
//     (ns uid-wse/5) + config/searchMode|maxNumberOfRecords|searchNameAndAddressHistory
//     (ns uid-wse-shared/2);
//   - request `GetByUID` -> uid/uidOrganisationIdCategorie+uidOrganisationId (ns eCH-0097/5);
//   - responses carry eCH-0108 organisationType nodes (organisation/organisationIdentification
//     + address, uidregInformation, vatRegisterInformation, commercialRegisterInformation).
// The XML response is parsed by *local* element name (namespace-prefix agnostic).

const SWISS_UID_NS = "http://www.uid.admin.ch/xmlns/uid-wse";
const SWISS_UID_NS_V5 = "http://www.uid.admin.ch/xmlns/uid-wse/5";
const SWISS_UID_NS_SHARED = "http://www.uid.admin.ch/xmlns/uid-wse-shared/2";
const SWISS_ECH0097_NS = "http://www.ech.ch/xmlns/eCH-0097/5";
const SWISS_SOAP_ACTION_SEARCH = `${SWISS_UID_NS}/IPublicServices/Search`;
const SWISS_SOAP_ACTION_GET_BY_UID = `${SWISS_UID_NS}/IPublicServices/GetByUID`;

const SWISS_LEGAL_FORM_LABELS: Record<string, string> = {
  "0103": "Entreprise individuelle",
  "0104": "Société en nom collectif",
  "0105": "Société en nom collectif",
  "0106": "Société anonyme",
  "0107": "Société à responsabilité limitée",
  "0108": "Société en commandite",
  "0109": "Société coopérative",
  "0110": "Association",
  "0111": "Fondation",
  "0220": "Association",
  "0230": "Fondation",
};

const CHE_UID_RE = /CHE[\s-]?(\d{3})[.\s]?(\d{3})[.\s]?(\d{3})/i;

function parseSwissUid(value: string): string | undefined {
  const match = CHE_UID_RE.exec(value);
  return match ? `${match[1]}${match[2]}${match[3]}` : undefined;
}

function formatSwissUid(digits: string, categorie = "CHE"): string {
  const prefix = categorie === "ADM" ? "ADM" : "CHE";
  return `${prefix}-${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&");
}

type XmlNode = { name: string; children: XmlNode[]; text: string };

function localName(tag: string): string {
  const colon = tag.indexOf(":");
  return colon >= 0 ? tag.slice(colon + 1) : tag;
}

// Minimal, dependency-free XML parser. Builds a shallow tree keyed by local
// element name. Robust against namespace prefixes and nested same-name elements.
function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: "#root", children: [], text: "" };
  const stack: XmlNode[] = [root];
  const tokenRe = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/\s*([\w.-]+(?::[\w.-]+)?)\s*>|<\s*([\w.-]+(?::[\w.-]+)?)(?:"[^"]*"|'[^']*'|[^>"'])*?(\/?)\s*>|([^<]+)/g;

  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(xml))) {
    const [, cdata, closeName, openName, selfClose, textChunk] = match;
    const top = stack[stack.length - 1];

    if (cdata !== undefined) {
      top.text += cdata;
    } else if (closeName) {
      if (stack.length > 1) stack.pop();
    } else if (openName) {
      const node: XmlNode = { name: localName(openName), children: [], text: "" };
      top.children.push(node);
      if (!selfClose) stack.push(node);
    } else if (textChunk !== undefined) {
      const text = decodeXmlEntities(textChunk);
      if (text.trim()) top.text += text;
    }
  }

  return root;
}

function findAll(node: XmlNode | undefined, name: string, out: XmlNode[] = []): XmlNode[] {
  if (!node) return out;
  for (const child of node.children) {
    if (child.name === name) out.push(child);
    findAll(child, name, out);
  }
  return out;
}

function findFirst(node: XmlNode | undefined, name: string): XmlNode | undefined {
  if (!node) return undefined;
  for (const child of node.children) {
    if (child.name === name) return child;
    const nested = findFirst(child, name);
    if (nested) return nested;
  }
  return undefined;
}

function textOf(node: XmlNode | undefined): string {
  return node ? node.text.trim() : "";
}

function fieldText(node: XmlNode | undefined, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = textOf(findFirst(node, name));
    if (value) return value;
  }
  return undefined;
}

// Status mapping from the eCH-0108 numeric enumerations.
//   uidregPublicStatusType:            0 = inactive (deleted), 1 = active
//   uidregStatusEnterpriseDetailType:  1-2 active variants, 3-7 inactive
//   commercialRegisterStatusType:      1 = not registered, 2 = registered, 3 = deleted
function mapSwissStatus(node: XmlNode): CompanyStatus {
  const publicStatus = fieldText(node, "uidregPublicStatus");
  if (publicStatus === "1") return "ACTIVE";
  if (publicStatus === "0") return "INACTIVE";

  const detail = fieldText(node, "uidregStatusEnterpriseDetail");
  if (detail === "1" || detail === "2") return "ACTIVE";
  if (detail && /^[3-7]$/.test(detail)) return "INACTIVE";

  const commercialRegister = fieldText(node, "commercialRegisterStatus");
  if (commercialRegister === "2") return "ACTIVE";
  if (commercialRegister === "3") return "INACTIVE";

  return "UNKNOWN";
}

// Normalizes one eCH-0108 organisationType subtree (a Search result item or a
// GetByUID organisationType) into the internal CompanySearchResult shape.
export function normalizeSwissUidOrganisation(node: XmlNode | undefined): CompanySearchResult | null {
  if (!node) return null;

  const uidDigits = (fieldText(node, "uidOrganisationId") ?? "").replace(/\D/g, "");
  const legalName = fieldText(node, "organisationName", "organisationLegalName");
  if (uidDigits.length !== 9 || !legalName) return null;

  const categorie = fieldText(node, "uidOrganisationIdCategorie") ?? "CHE";
  const registryNumber = formatSwissUid(uidDigits, categorie);

  const legalFormRaw = fieldText(node, "legalForm");
  const legalForm = legalFormRaw ? (SWISS_LEGAL_FORM_LABELS[legalFormRaw] ?? legalFormRaw) : undefined;

  const addressNode = findFirst(node, "address");
  const street = compactAddress([
    fieldText(addressNode, "street", "addressLine1"),
    fieldText(addressNode, "houseNumber"),
  ]);
  const postalCode = fieldText(addressNode, "swissZipCode", "foreignZipCode");
  const city = fieldText(addressNode, "town");

  const status = mapSwissStatus(node);

  // vatStatusType: 2 = VAT-registered. The Swiss VAT number is the UID + " TVA".
  let vatNumber: string | undefined;
  if (fieldText(node, "vatStatus") === "2") vatNumber = `${registryNumber} TVA`;

  const result: CompanySearchResult = {
    externalId: registryNumber,
    country: "CH",
    legalName,
    registryNumber,
    status,
    source: "UID_REGISTER",
  };

  if (vatNumber) result.vatNumber = vatNumber;
  if (legalForm) result.legalForm = legalForm;
  if (street || postalCode || city) {
    result.address = { street, postalCode, city, country: "CH" };
  }

  return result;
}

async function fetchSoapText(fetcher: Fetcher, url: string, options: RequestInit, timeoutMs: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(url, { ...options, signal: controller.signal });
    const body = await response.text();
    if (!response.ok) throw new CompanyRegistryHttpError(response.status);
    return body;
  } catch (error) {
    if (error instanceof CompanyRegistryUnavailableError) throw error;
    throw new CompanyRegistryUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

function assertNoSoapFault(xml: string) {
  if (/<(?:[\w.-]+:)?Fault\b/i.test(xml)) {
    throw new CompanyRegistryUnavailableError("Swiss UID register returned a SOAP fault");
  }
}

export class SwissUidRegistryProvider implements CompanyRegistryProvider {
  private readonly endpoint: string;

  constructor(
    private readonly fetcher: Fetcher = fetch,
    private readonly timeoutMs = config.swissUidTimeoutMs,
    wsdlUrl: string = config.swissUidWsdlUrl,
  ) {
    // The SOAP endpoint is the WSDL URL without its query string (`?wsdl`).
    this.endpoint = wsdlUrl.replace(/\?.*$/, "");
  }

  async search(query: string, limit: number) {
    const q = normalizeQuery(query);
    const uid = parseSwissUid(q);
    if (uid) {
      const company = await this.getByUid(uid);
      return company ? [company] : [];
    }

    const maxRecords = Math.min(Math.max(limit, 1), 100);
    const xml = await this.call(SWISS_SOAP_ACTION_SEARCH, this.searchBody(q, maxRecords));
    const root = parseXml(xml);
    const seen = new Set<string>();
    const results: CompanySearchResult[] = [];
    // Each SearchResult/uidEntitySearchResultItem wraps one eCH-0108 organisation.
    for (const item of findAll(root, "uidEntitySearchResultItem")) {
      const normalized = normalizeSwissUidOrganisation(item);
      if (!normalized || seen.has(normalized.externalId)) continue;
      seen.add(normalized.externalId);
      results.push(normalized);
      if (results.length >= limit) break;
    }
    return results;
  }

  async get(externalId: string) {
    const q = normalizeQuery(externalId);
    const uid = parseSwissUid(q);
    if (uid) return this.getByUid(uid);
    const results = await this.search(q, 1);
    return results[0] ?? null;
  }

  private async getByUid(uidDigits: string) {
    const xml = await this.call(SWISS_SOAP_ACTION_GET_BY_UID, this.uidBody(uidDigits));
    const root = parseXml(xml);
    // GetByUIDResult is an ArrayOfOrganisationType; take the first organisationType.
    return normalizeSwissUidOrganisation(findFirst(root, "organisationType"));
  }

  private async call(soapAction: string, inner: string): Promise<string> {
    const envelope =
      `<?xml version="1.0" encoding="utf-8"?>` +
      `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"` +
      ` xmlns:uid="${SWISS_UID_NS}" xmlns:t5="${SWISS_UID_NS_V5}"` +
      ` xmlns:sh="${SWISS_UID_NS_SHARED}" xmlns:e97="${SWISS_ECH0097_NS}">` +
      `<soap:Body>${inner}</soap:Body></soap:Envelope>`;

    const body = await fetchSoapText(this.fetcher, this.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        // SOAP 1.1 / BasicHttpBinding expects a quoted SOAPAction header.
        SOAPAction: `"${soapAction}"`,
      },
      body: envelope,
    }, this.timeoutMs);

    assertNoSoapFault(body);
    return body;
  }

  private searchBody(name: string, maxRecords: number) {
    return (
      `<uid:Search>` +
      `<uid:searchParameters><t5:uidEntitySearchParameters>` +
      `<t5:organisationName>${escapeXml(name)}</t5:organisationName>` +
      `</t5:uidEntitySearchParameters></uid:searchParameters>` +
      `<uid:config>` +
      `<sh:searchMode>Auto</sh:searchMode>` +
      `<sh:maxNumberOfRecords>${maxRecords}</sh:maxNumberOfRecords>` +
      `<sh:searchNameAndAddressHistory>false</sh:searchNameAndAddressHistory>` +
      `</uid:config>` +
      `</uid:Search>`
    );
  }

  private uidBody(uidDigits: string) {
    return (
      `<uid:GetByUID><uid:uid>` +
      `<e97:uidOrganisationIdCategorie>CHE</e97:uidOrganisationIdCategorie>` +
      `<e97:uidOrganisationId>${escapeXml(uidDigits)}</e97:uidOrganisationId>` +
      `</uid:uid></uid:GetByUID>`
    );
  }
}

export class CompanyRegistryService {
  private readonly cache = new Map<string, { expiresAt: number; value: CompanySearchResult[] | CompanySearchResult | null }>();

  constructor(
    private readonly providers: Record<CompanyCountry, CompanyRegistryProvider> = {
      FR: new FranceCompanyRegistryProvider(),
      CH: new SwissUidRegistryProvider(),
    },
    private readonly cacheTtlMs = config.companyRegistryCacheTtlMs,
  ) {}

  private cacheKey(parts: string[]) {
    return parts.map(part => part.toLowerCase()).join(":");
  }

  private getCached<T extends CompanySearchResult[] | CompanySearchResult | null>(key: string): T | undefined {
    const hit = this.cache.get(key);
    if (!hit || hit.expiresAt <= Date.now()) {
      if (hit) this.cache.delete(key);
      return undefined;
    }
    return hit.value as T;
  }

  private setCached(key: string, value: CompanySearchResult[] | CompanySearchResult | null) {
    if (this.cache.size > 200) {
      const first = this.cache.keys().next().value;
      if (first) this.cache.delete(first);
    }
    this.cache.set(key, { expiresAt: Date.now() + this.cacheTtlMs, value });
  }

  async search(country: CompanyCountry, query: string, limit = 8) {
    const q = normalizeQuery(query);
    const key = this.cacheKey(["search", country, q, String(limit)]);
    const cached = this.getCached<CompanySearchResult[]>(key);
    if (cached) return cached;
    const result = await this.providers[country].search(q, limit);
    this.setCached(key, result);
    return result;
  }

  async get(country: CompanyCountry, externalId: string) {
    const id = normalizeQuery(externalId);
    const key = this.cacheKey(["get", country, id]);
    const cached = this.getCached<CompanySearchResult | null>(key);
    if (cached !== undefined) return cached;
    const result = await this.providers[country].get(id);
    this.setCached(key, result);
    return result;
  }
}
