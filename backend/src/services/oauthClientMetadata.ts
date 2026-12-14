import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

// Documents de métadonnées de client OAuth (CIMD) : le client_id est une URL
// https qui décrit le client, au lieu d'une inscription préalable. OtaBill
// va donc chercher un document à une adresse fournie par un tiers : tout ce
// fichier sert à empêcher que cette requête atteigne le réseau interne.

export type ClientMetadata = { client_id?: unknown; client_name?: unknown; client_uri?: unknown; redirect_uris?: unknown };
export type ClientMetadataFetcher = (url: string) => Promise<ClientMetadata>;

const MAX_DOCUMENT_BYTES = 64 * 1024;
const FETCH_TIMEOUT_MS = 5000;

const PRIVATE_RANGES = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) PRIVATE_RANGES.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const) {
  PRIVATE_RANGES.addSubnet(network, prefix, "ipv6");
}

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (!family) return false;
  const mapped = family === 6 ? address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/) : null;
  if (mapped) return !PRIVATE_RANGES.check(mapped[1], "ipv4");
  return !PRIVATE_RANGES.check(address, family === 4 ? "ipv4" : "ipv6");
}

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
  const addresses = await lookup(new URL(url).hostname, { all: true });
  if (!addresses.length || !addresses.every((entry) => isPublicAddress(entry.address))) {
    throw new Error("client metadata host is not public");
  }
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok || !response.body) throw new Error(`client metadata responded ${response.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_DOCUMENT_BYTES) throw new Error("client metadata document too large");
    chunks.push(chunk);
  }
  const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("client metadata is not an object");
  return parsed as ClientMetadata;
}

let fetcherOverride: ClientMetadataFetcher | null = null;

// Tests : remplace l'accès réseau.
export function overrideClientMetadataFetcher(fetcher: ClientMetadataFetcher | null) {
  fetcherOverride = fetcher;
}

export function fetchClientMetadata(url: string) {
  return (fetcherOverride ?? fetchPublicDocument)(url);
}
