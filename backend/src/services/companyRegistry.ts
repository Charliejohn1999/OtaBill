import { config } from "../config.js";

export type CompanyCountry = "FR" | "CH";
export type CompanyStatus = "ACTIVE" | "INACTIVE" | "UNKNOWN";
export type CompanySource = "FR_COMPANY_DIRECTORY" | "ZEFIX";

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

function zefixUid(row: Record<string, unknown>) {
  const uid = firstString(row.uid, row.uidFormatted, row.uidOrganisationId, row.ehraid, row.chid);
  if (!uid) return undefined;
  return uid.replace(/^CHE-?/, "CHE-");
}

function zefixAddress(row: Record<string, unknown>) {
  const address = asRecord(row.address);
  const legalSeat = asRecord(row.legalSeat);
  const street = firstString(
    address.street,
    address.addressLine1,
    address.line1,
    row.address,
  );
  const city = firstString(address.city, legalSeat.city, legalSeat.name, row.legalSeat);
  const postalCode = firstString(address.swissZipCode, address.zipCode, address.postalCode);
  if (!street && !city && !postalCode) return undefined;
  return { street, postalCode, city, country: "CH" as const };
}

function withOptionalFields(
  base: CompanySearchResult,
  fields: Partial<Pick<CompanySearchResult, "registryNumber" | "establishmentNumber" | "vatNumber" | "legalForm" | "address">>,
) {
  const next: CompanySearchResult = { ...base };
  if (fields.registryNumber) next.registryNumber = fields.registryNumber;
  if (fields.establishmentNumber) next.establishmentNumber = fields.establishmentNumber;
  if (fields.vatNumber) next.vatNumber = fields.vatNumber;
  if (fields.legalForm) next.legalForm = fields.legalForm;
  if (fields.address) next.address = fields.address;
  return next;
}

function zefixRows(json: unknown) {
  const response = asRecord(json);
  return [
    asArray(response.list),
    asArray(response.results),
    asArray(response.items),
    asArray(response.companies),
    asArray(response.data),
    asArray(json),
  ].find(rows => rows.length) ?? [];
}

export function normalizeSwitzerlandCompany(raw: unknown): CompanySearchResult | null {
  const row = asRecord(raw);
  const externalId = firstString(row.uid, row.uidFormatted, row.ehraid, row.chid, row.id);
  const legalName = firstString(row.name, row.legalName, row.companyName, row.firm);
  if (!externalId || !legalName) return null;

  const statusText = firstString(row.status, row.legalStatus, row.statusText)?.toLowerCase();
  const status: CompanyStatus = statusText?.includes("active") || statusText?.includes("eingetragen") ? "ACTIVE" : "UNKNOWN";

  return withOptionalFields({
    externalId,
    country: "CH",
    legalName,
    status,
    source: "ZEFIX",
  }, {
    registryNumber: zefixUid(row),
    establishmentNumber: firstString(row.ehraid, row.chid),
    vatNumber: firstString(row.vatNumber, row.uidFormatted),
    legalForm: firstString(row.legalForm, asRecord(row.legalForm).name, asRecord(row.legalForm).uid),
    address: zefixAddress(row),
  });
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

export class SwitzerlandCompanyRegistryProvider implements CompanyRegistryProvider {
  constructor(
    private readonly fetcher: Fetcher = fetch,
    private readonly timeoutMs = config.companyRegistryTimeoutMs,
    private readonly baseUrl = config.zefixBaseUrl,
    private readonly username = config.zefixUsername,
    private readonly password = config.zefixPassword,
  ) {}

  private headers() {
    if (!this.username || !this.password) {
      throw new CompanyRegistryUnavailableError(
        "Zefix credentials are missing",
        "La recherche Suisse n’est pas configurée. Vous pouvez saisir le client manuellement.",
      );
    }
    const token = Buffer.from(`${this.username}:${this.password}`, "utf8").toString("base64");
    return { Authorization: `Basic ${token}`, "Content-Type": "application/json" };
  }

  async search(query: string, limit: number) {
    const q = normalizeQuery(query);
    const maxEntries = Math.min(limit, 10);
    const bodies = [
      { name: q, searchType: "CONTAINS", maxEntries, activeOnly: false },
      { name: q, searchType: "contains", maxEntries, activeOnly: false },
      { search: q, maxEntries, activeOnly: false },
    ];
    let json: unknown;
    let lastError: unknown;

    for (const body of bodies) {
      try {
        json = await fetchJson(this.fetcher, `${this.baseUrl}/api/v1/company/search`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify(body),
        }, this.timeoutMs);
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
        if (!(error instanceof CompanyRegistryHttpError) || ![400, 404, 405, 422].includes(error.status)) break;
      }
    }

    if (lastError) throw lastError;
    const rows = zefixRows(json);
    return rows.map(normalizeSwitzerlandCompany).filter((item): item is CompanySearchResult => Boolean(item)).slice(0, limit);
  }

  async get(externalId: string) {
    const encoded = encodeURIComponent(normalizeQuery(externalId));
    try {
      const json = await fetchJson(this.fetcher, `${this.baseUrl}/api/v1/company/uid/${encoded}`, {
        method: "GET",
        headers: this.headers(),
      }, this.timeoutMs);
      return normalizeSwitzerlandCompany(json);
    } catch {
      const results = await this.search(externalId, 1);
      return results[0] ?? null;
    }
  }
}

export class CompanyRegistryService {
  private readonly cache = new Map<string, { expiresAt: number; value: CompanySearchResult[] | CompanySearchResult | null }>();

  constructor(
    private readonly providers: Record<CompanyCountry, CompanyRegistryProvider> = {
      FR: new FranceCompanyRegistryProvider(),
      CH: new SwitzerlandCompanyRegistryProvider(),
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
