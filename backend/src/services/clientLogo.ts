import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPublicAddress } from "./oauthClientMetadata.js";

// Logos de clients. OtaBill va chercher l'icône du site du client, à partir
// du domaine de son adresse email. La requête part du serveur OtaBill vers le
// site du client lui-même : aucun service tiers ne reçoit la liste des
// clients. Comme l'adresse vient d'une saisie, tout ce fichier sert à
// empêcher que la requête atteigne le réseau interne et à ne garder que de
// vraies images matricielles (jamais de SVG, qui peut porter du script).

export type LogoImage = { mime: string; data: Buffer };
export type SiteLogoFetcher = (domain: string) => Promise<LogoImage | null>;

export const LOGO_MAX_BYTES = 256 * 1024;
const PAGE_MAX_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const MAX_CANDIDATES = 6;

// Messageries grand public : le domaine ne dit rien de l'entreprise.
const PUBLIC_MAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "outlook.fr", "hotmail.com", "hotmail.fr", "hotmail.ch", "live.com",
  "live.fr", "msn.com", "yahoo.com", "yahoo.fr", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com",
  "proton.me", "protonmail.com", "protonmail.ch", "pm.me", "gmx.ch", "gmx.net", "gmx.de", "gmx.fr", "gmx.com",
  "bluewin.ch", "sunrise.ch", "hispeed.ch", "netplus.ch", "vtxnet.ch", "romandie.com", "orange.fr", "wanadoo.fr",
  "free.fr", "sfr.fr", "laposte.net", "bbox.fr", "neuf.fr", "web.de", "t-online.de", "mail.com", "zoho.com",
  "yandex.com", "tutanota.com", "tuta.io", "hey.com", "fastmail.com",
]);

function isPublicHostname(host: string) {
  return host.length <= 253 && host.includes(".") && !host.endsWith(".") && !isIP(host.replace(/^\[|\]$/g, ""))
    && /^[a-z0-9.-]+$/.test(host) && !/\.(local|internal|localhost|lan|home|corp|test|example|invalid)$/.test(host);
}

// Le domaine d'entreprise d'une adresse email, ou null s'il n'y en a pas.
export function logoDomainFromEmail(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const match = email.trim().toLowerCase().match(/^[^@\s]+@([^@\s]+)$/);
  if (!match) return null;
  const domain = match[1];
  if (!isPublicHostname(domain) || PUBLIC_MAIL_DOMAINS.has(domain)) return null;
  return domain;
}

// Reconnaît une image par ses premiers octets, sans croire l'en-tête reçu.
export function sniffImage(data: Uint8Array): string | null {
  const bytes = Buffer.from(data.buffer, data.byteOffset, Math.min(data.byteLength, 16));
  if (bytes.length < 12) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x00, 0x00, 0x01, 0x00]))) return "image/x-icon";
  return null;
}

function safeUrl(value: string, base?: string): URL | null {
  try {
    const url = new URL(value, base);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return isPublicHostname(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

// GET borné : hôte public à chaque saut, redirections suivies à la main,
// taille plafonnée.
async function safeGet(start: URL, maxBytes: number, accept: string): Promise<{ url: URL; body: Buffer } | null> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const addresses = await lookup(url.hostname, { all: true });
    if (!addresses.length || !addresses.every((entry) => isPublicAddress(entry.address))) return null;
    const response = await fetch(url, {
      headers: { accept, "user-agent": "OtaBill-logo/1.0" },
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (response.status >= 300 && response.status < 400) {
      const next = safeUrl(response.headers.get("location") ?? "", url.href);
      await response.body?.cancel().catch(() => undefined);
      if (!next) return null;
      url = next;
      continue;
    }
    if (!response.ok || !response.body) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > maxBytes) return null;
      chunks.push(chunk);
    }
    return { url, body: Buffer.concat(chunks) };
  }
  return null;
}

// Les icônes déclarées par une page d'accueil, les plus grandes d'abord.
export function iconLinksFromHtml(html: string, pageUrl: string): string[] {
  const found: { href: string; rank: number }[] = [];
  for (const tag of html.slice(0, PAGE_MAX_BYTES).match(/<link\b[^>]*>/gi) ?? []) {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    const href = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const target = href?.[1] ?? href?.[2] ?? href?.[3];
    if (!target || !/\bicon\b/.test(rel)) continue;
    if (/\.svg(\?|#|$)/i.test(target) || /image\/svg/i.test(tag)) continue;
    const url = safeUrl(target.replace(/&amp;/g, "&"), pageUrl);
    if (!url) continue;
    const size = Number(tag.match(/\bsizes\s*=\s*["']?(\d+)x\d+/i)?.[1] ?? 0);
    found.push({ href: url.href, rank: (rel.includes("apple-touch") ? 1000 : 0) + size });
  }
  return [...new Set(found.sort((a, b) => b.rank - a.rank).map((entry) => entry.href))];
}

async function fetchImage(url: URL): Promise<LogoImage | null> {
  const result = await safeGet(url, LOGO_MAX_BYTES, "image/png,image/webp,image/jpeg,image/x-icon").catch(() => null);
  if (!result) return null;
  const mime = sniffImage(result.body);
  return mime ? { mime, data: result.body } : null;
}

async function fetchSiteLogoFromNetwork(domain: string): Promise<LogoImage | null> {
  if (!isPublicHostname(domain)) return null;
  const candidates: string[] = [];
  for (const host of [domain, `www.${domain}`]) {
    const home = safeUrl(`https://${host}/`);
    const page = home ? await safeGet(home, PAGE_MAX_BYTES, "text/html").catch(() => null) : null;
    if (!page) continue;
    candidates.push(...iconLinksFromHtml(page.body.toString("utf8"), page.url.href));
    candidates.push(new URL("/apple-touch-icon.png", page.url).href, new URL("/favicon.ico", page.url).href);
    break;
  }
  for (const candidate of [...new Set(candidates)].slice(0, MAX_CANDIDATES)) {
    const url = safeUrl(candidate);
    const image = url ? await fetchImage(url) : null;
    if (image) return image;
  }
  return null;
}

let fetcherOverride: SiteLogoFetcher | null = null;

// Tests : remplace l'accès réseau.
export function overrideSiteLogoFetcher(fetcher: SiteLogoFetcher | null) {
  fetcherOverride = fetcher;
}

export function fetchSiteLogo(domain: string) {
  return (fetcherOverride ?? fetchSiteLogoFromNetwork)(domain);
}

// Logo déposé par l'utilisateur : PNG, JPEG ou WebP, taille plafonnée.
export function decodeUploadedLogo(base64: string): LogoImage | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length > Math.ceil(LOGO_MAX_BYTES / 3) * 4 + 4) return null;
  const data = Buffer.from(base64, "base64");
  if (!data.length || data.length > LOGO_MAX_BYTES) return null;
  const mime = sniffImage(data);
  return mime && mime !== "image/x-icon" ? { mime, data } : null;
}
