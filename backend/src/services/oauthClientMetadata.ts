import { isIP } from "node:net";
import { publicGet } from "./publicHttp.js";

export { isPublicAddress } from "./publicHttp.js";

// Documents de métadonnées de client OAuth (CIMD) : le client_id est une URL
// https qui décrit le client, au lieu d'une inscription préalable. OtaBill
// va donc chercher un document à une adresse fournie par un tiers : la
// requête passe par publicHttp.ts, qui résout le nom une fois, refuse toute
// adresse interne et se connecte à l'adresse vérifiée.

export type ClientMetadata = { client_id?: unknown; client_name?: unknown; client_uri?: unknown; redirect_uris?: unknown };
export type ClientMetadataFetcher = (url: string) => Promise<ClientMetadata>;

const MAX_DOCUMENT_BYTES = 64 * 1024;
const FETCH_TIMEOUT_MS = 5000;

// Un client_id CIMD : URL https avec un chemin, sans identifiants ni fragment,
// sur un nom de domaine public (ni adresse IP, ni nom interne sans point).
export function isClientMetadataUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    const host = url.hostname;
    return url.protocol === "https:" && !url.username && !url.password && !url.hash && url.pathname !== "/"
      && !url.port && !isIP(host.replace(/^\[|\]$/g, "")) && host.includes(".") && !host.endsWith(".")
      && !/\.(local|internal|localhost|lan|home|corp)$/i.test(host) && url.href === value;
  } catch {
    return false;
  }
}

async function fetchPublicDocument(url: string): Promise<ClientMetadata> {
  const response = await publicGet(new URL(url), { headers: { accept: "application/json" }, timeoutMs: FETCH_TIMEOUT_MS });
  if (!response) throw new Error("client metadata host is not public");
  try {
    // Aucune redirection suivie : le document vit à l'adresse du client_id.
    if (response.status < 200 || response.status >= 300) throw new Error(`client metadata responded ${response.status}`);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_DOCUMENT_BYTES) throw new Error("client metadata document too large");
      chunks.push(chunk);
    }
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("client metadata is not an object");
    return parsed as ClientMetadata;
  } finally {
    response.body.destroy();
  }
}

let fetcherOverride: ClientMetadataFetcher | null = null;

// Tests : remplace l'accès réseau.
export function overrideClientMetadataFetcher(fetcher: ClientMetadataFetcher | null) {
  fetcherOverride = fetcher;
}

export function fetchClientMetadata(url: string) {
  return (fetcherOverride ?? fetchPublicDocument)(url);
}
