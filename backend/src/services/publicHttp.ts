import { lookup as dnsLookup } from "node:dns/promises";
import type { ClientRequest, IncomingHttpHeaders, IncomingMessage, RequestOptions } from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { pipeline, type Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

// Requêtes sortantes vers une adresse fournie par un tiers (site d'un client,
// document de métadonnées d'une application). Le nom est résolu UNE fois, les
// adresses obtenues sont vérifiées, puis la connexion est ouverte vers ces
// adresses-là : un domaine qui change de réponse entre la vérification et la
// connexion ne peut plus atteindre le réseau interne. Le nom reste celui du
// certificat (SNI) et de l'en-tête Host.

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

export type ResolvedAddress = { address: string; family: 4 | 6 };
export type HostResolver = (hostname: string) => Promise<ResolvedAddress[]>;
export type Transport = (options: RequestOptions, onResponse: (response: IncomingMessage) => void) => ClientRequest;
export type PublicResponse = { status: number; headers: IncomingHttpHeaders; body: Readable };
export type PublicGetOptions = { headers: Record<string, string>; timeoutMs: number };
export type PublicGetDeps = { resolver?: HostResolver; transport?: Transport };

const systemResolver: HostResolver = async (hostname) =>
  (await dnsLookup(hostname, { all: true })).map(({ address, family }) => ({ address, family: family === 6 ? 6 : 4 }));

// Les adresses d'un nom, ou null si l'une d'elles n'est pas publique : une
// seule adresse interne dans la réponse suffit à refuser le nom entier.
export async function resolvePublicHost(hostname: string, resolver: HostResolver = systemResolver): Promise<ResolvedAddress[] | null> {
  const addresses = await resolver(hostname);
  if (!addresses.length || !addresses.every((entry) => isPublicAddress(entry.address))) return null;
  return addresses;
}

// Remplace la résolution de la connexion : elle ne rend que les adresses déjà
// vérifiées, sous les deux formes que Node demande (une adresse, ou la liste).
export function pinnedLookup(addresses: ResolvedAddress[]): LookupFunction {
  return (_hostname, options, callback) => {
    const wanted = options.family === 4 || options.family === 6 ? addresses.filter((entry) => entry.family === options.family) : addresses;
    const list = wanted.length ? wanted : addresses;
    if (options.all) callback(null, list.map(({ address, family }) => ({ address, family })));
    else callback(null, list[0].address, list[0].family);
  };
}

function decoded(response: IncomingMessage): Readable {
  const encoding = String(response.headers["content-encoding"] ?? "").trim().toLowerCase();
  const decoder = encoding === "gzip" || encoding === "x-gzip" ? createGunzip()
    : encoding === "br" ? createBrotliDecompress()
      : encoding === "deflate" ? createInflate() : null;
  if (!decoder) return response;
  // Une erreur ou un arrêt d'un côté ferme l'autre.
  pipeline(response, decoder, () => undefined);
  return decoder;
}

// GET vers des adresses déjà vérifiées. Une connexion neuve à chaque appel :
// aucune connexion gardée ouverte ne peut servir un nom vérifié plus tôt.
export function pinnedGet(url: URL, addresses: ResolvedAddress[], options: PublicGetOptions, transport: Transport = https.request): Promise<PublicResponse> {
  return new Promise((resolve, reject) => {
    const allowed = new Set(addresses.map((entry) => entry.address));
    const request = transport({
      protocol: url.protocol,
      host: url.hostname,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      method: "GET",
      headers: { "accept-encoding": "gzip, br", ...options.headers },
      agent: false,
      lookup: pinnedLookup(addresses),
      signal: AbortSignal.timeout(options.timeoutMs),
    }, (response) => {
      // Ceinture et bretelles : l'adresse réellement jointe est l'une des adresses vérifiées.
      const remote = response.socket.remoteAddress ?? "";
      if (!allowed.has(remote) && !allowed.has(remote.replace(/^::ffff:/i, ""))) {
        request.destroy();
        reject(new Error("connected to an address that was not validated"));
        return;
      }
      resolve({ status: response.statusCode ?? 0, headers: response.headers, body: decoded(response) });
    });
    request.on("error", reject);
    request.end();
  });
}

// Résout, vérifie, puis joint l'adresse vérifiée. null : le nom n'est pas public.
export async function publicGet(url: URL, options: PublicGetOptions, deps: PublicGetDeps = {}): Promise<PublicResponse | null> {
  const addresses = await resolvePublicHost(url.hostname, deps.resolver);
  if (!addresses) return null;
  return pinnedGet(url, addresses, options, deps.transport);
}
