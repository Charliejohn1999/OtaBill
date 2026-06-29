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
// Public, anonymous service (no credentials, no Basic Auth). The SOAP contract
// follows UID-WSE V5.0 `IPublicServices`: operation `Search` (by
// `organisationName`) and `GetByUID` (exact lookup by UID). The XML parsing
// below is intentionally tolerant — it reads values by *local* element name,
// independent of namespace prefixes and exact nesting — so small differences in
// the live response shape do not break normalization.

const SWISS_SOAP_NS = "http://www.uid.admin.ch/xmlns/uid-wse/5";
const SWISS_TYPES_NS = "http://www.uid.admin.ch/xmlns/uid-wse-types/5";
const SWISS_SOAP_ACTION_BASE = `${SWISS_SOAP_NS}/IPublicServices`;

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

function formatSwissUid(digits: string): string {
  return `CHE-${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}`;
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

function fieldText(node: XmlNode, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = textOf(findFirst(node, name));
    if (value) return value;
  }
  return undefined;
}

function mapSwissStatus(...texts: Array<string | undefined>): CompanyStatus {
  const text = texts.filter(Boolean).join(" ").toLowerCase();
  if (!text) return "UNKNOWN";
  if (/(geloescht|gelöscht|radié|radie|cancel|delet|inaktiv|inactive|aufgehoben|liquidation)/.test(text)) return "INACTIVE";
  if (/(aktiv|active|eingetragen|inscrit|definitiv|registered|assujetti)/.test(text)) return "ACTIVE";
  return "UNKNOWN";
}

export function normalizeSwissUidOrganisation(node: XmlNode | undefined): CompanySearchResult | null {
  if (!node) return null;

  const uidDigits = (fieldText(node, "uidOrganisationId") ?? "").replace(/\D/g, "");
  const legalName = fieldText(node, "organisationName", "name", "legalName");
  if (uidDigits.length !== 9 || !legalName) return null;

  const registryNumber = formatSwissUid(uidDigits);

  const legalFormRaw = fieldText(node, "legalForm", "legalFormId");
  const legalForm = legalFormRaw ? (SWISS_LEGAL_FORM_LABELS[legalFormRaw] ?? legalFormRaw) : undefined;

  const addressNode = findFirst(node, "address") ?? node;
  const street = compactAddress([
    fieldText(addressNode, "street", "addressLine1"),
    fieldText(addressNode, "houseNumber"),
  ]);
  const postalCode = fieldText(addressNode, "swissZipCode", "zipCode", "foreignZipCode", "postalCode");
  const city = fieldText(addressNode, "town", "city");

  const status = mapSwissStatus(
    fieldText(node, "organisationStatus", "uidregStatus", "status"),
    fieldText(node, "crchStatus", "commercialRegisterStatus"),
  );

  const vatStatus = fieldText(node, "vatStatus", "vatEntryStatus", "vatRegisterStatus");
  let vatNumber = fieldText(node, "vatNumber");
  if (!vatNumber && vatStatus && mapSwissStatus(vatStatus) === "ACTIVE") {
    vatNumber = `${registryNumber} TVA`;
  }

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

    const xml = await this.call("Search", this.searchBody(q));
    const root = parseXml(xml);
    const seen = new Set<string>();
    const results: CompanySearchResult[] = [];
    for (const organisation of findAll(root, "organisation")) {
      const normalized = normalizeSwissUidOrganisation(organisation);
      if (!normalized || seen.has(normalized.externalId)) continue;
      seen.add(normalized.externalId);
      results.push(normalized);
      if (results.length >= Math.min(limit, 10)) break;
    }
    return results.slice(0, limit);
  }

  async get(externalId: string) {
    const q = normalizeQuery(externalId);
    const uid = parseSwissUid(q);
    if (uid) return this.getByUid(uid);
    const results = await this.search(q, 1);
    return results[0] ?? null;
  }

  private async getByUid(uidDigits: string) {
    const xml = await this.call("GetByUID", this.uidBody(uidDigits));
    const root = parseXml(xml);
    return normalizeSwissUidOrganisation(findFirst(root, "organisation"));
  }

  private async call(operation: "Search" | "GetByUID", inner: string): Promise<string> {
    const envelope =
      `<?xml version="1.0" encoding="utf-8"?>` +
      `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:wse="${SWISS_SOAP_NS}" xmlns:typ="${SWISS_TYPES_NS}">` +
      `<soap:Body>${inner}</soap:Body></soap:Envelope>`;

    const body = await fetchSoapText(this.fetcher, this.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `${SWISS_SOAP_ACTION_BASE}/${operation}`,
      },
      body: envelope,
    }, this.timeoutMs);

    assertNoSoapFault(body);
    return body;
  }

  private searchBody(name: string) {
    return `<wse:Search><wse:search><typ:organisationName>${escapeXml(name)}</typ:organisationName></wse:search></wse:Search>`;
  }

  private uidBody(uidDigits: string) {
    return (
      `<wse:GetByUID><wse:uid>` +
      `<typ:uidOrganisationIdCategorie>CHE</typ:uidOrganisationIdCategorie>` +
      `<typ:uidOrganisationId>${escapeXml(uidDigits)}</typ:uidOrganisationId>` +
      `</wse:uid></wse:GetByUID>`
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
