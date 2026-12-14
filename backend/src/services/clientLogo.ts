import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPublicAddress } from "./oauthClientMetadata.js";

// Logos de clients. OtaBill retrouve le site du client (site renseigné, sinon
// domaine de son email, sinon noms de domaine déduits du nom de l'entreprise)
// puis y prend la meilleure icône. Les requêtes partent du serveur OtaBill vers
// le site du client lui-même : aucun service tiers ne reçoit la liste des
// clients. Comme l'adresse vient d'une saisie, tout ce fichier sert à
// empêcher que la requête atteigne le réseau interne et à ne garder que de
// vraies images matricielles (jamais de SVG, qui peut porter du script).

export type LogoImage = { mime: string; data: Buffer };
export type FoundLogo = LogoImage & { domain: string };
export type LogoSubject = { name?: string | null; companyName?: string | null; email?: string | null; website?: string | null; country?: string | null };
export type HttpGet = (url: URL, maxBytes: number, accept: string) => Promise<{ url: URL; body: Buffer } | null>;

export const LOGO_MAX_BYTES = 256 * 1024;
const PAGE_MAX_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const MAX_ICON_TRIES = 6;
const MAX_GUESSED_DOMAINS = 8;
const GOOD_ICON_PX = 96;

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

// GET borné : hôte public à chaque saut, redirections suivies à la main. Une
// réponse plus longue que la limite est coupée (les icônes d'une page sont
// déclarées dans son en-tête) ; une image doit, elle, tenir en entier.
async function networkGet(start: URL, maxBytes: number, accept: string): Promise<{ url: URL; body: Buffer } | null> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const addresses = await lookup(url.hostname, { all: true });
    if (!addresses.length || !addresses.every((entry) => isPublicAddress(entry.address))) return null;
    const response = await fetch(url, {
      headers: { accept, "accept-language": "fr-CH,fr;q=0.9,en;q=0.6", "user-agent": "Mozilla/5.0 (compatible; OtaBillLogo/1.0)" },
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
    const truncate = accept.startsWith("text/html");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > maxBytes) {
        if (!truncate) return null;
        chunks.push(chunk.subarray(0, chunk.byteLength - (size - maxBytes)));
        break;
      }
      chunks.push(chunk);
    }
    return { url, body: Buffer.concat(chunks) };
  }
  return null;
}

let httpGetOverride: HttpGet | null = null;

// Tests : remplace l'accès réseau.
export function overrideLogoHttp(get: HttpGet | null) {
  httpGetOverride = get;
}

const httpGet: HttpGet = (url, maxBytes, accept) => (httpGetOverride ?? networkGet)(url, maxBytes, accept).catch(() => null);

// Largeur en pixels d'une image, lue dans son en-tête (0 si inconnue).
export function imageWidth(data: Buffer): number {
  const mime = sniffImage(data);
  if (mime === "image/png" && data.length >= 24) return data.readUInt32BE(16);
  if (mime === "image/x-icon" && data.length >= 6) {
    let best = 0;
    const count = Math.min(data.readUInt16LE(4), 32);
    for (let index = 0; index < count && 6 + index * 16 + 1 <= data.length; index += 1) best = Math.max(best, data[6 + index * 16] || 256);
    return best;
  }
  if (mime === "image/jpeg") {
    let offset = 2;
    while (offset + 9 < data.length && data[offset] === 0xff) {
      const marker = data[offset + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return data.readUInt16BE(offset + 7);
      offset += 2 + data.readUInt16BE(offset + 2);
    }
    return 0;
  }
  if (mime === "image/webp" && data.length >= 30) {
    const kind = data.subarray(12, 16).toString("latin1");
    if (kind === "VP8X") return 1 + data.readUIntLE(24, 3);
    if (kind === "VP8 ") return data.readUInt16LE(26) & 0x3fff;
    if (kind === "VP8L") return 1 + (data.readUInt32LE(21) & 0x3fff);
  }
  return 0;
}

function imageIsSquarish(data: Buffer): boolean {
  if (sniffImage(data) !== "image/png" || data.length < 24) return true;
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  return width > 0 && height > 0 && Math.max(width, height) / Math.min(width, height) <= 1.6;
}

const attribute = (tag: string, name: string) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").replace(/&amp;/g, "&").trim();
};

// Les icônes déclarées par une page d'accueil, les meilleures d'abord :
// icône tactile, puis icônes par taille, puis l'image de partage (souvent une
// bannière, donc en dernier). Jamais de SVG ni d'hôte interne.
export function iconLinksFromHtml(html: string, pageUrl: string): string[] {
  const found: { href: string; rank: number }[] = [];
  const add = (target: string, rank: number) => {
    if (!target || /\.svg(\?|#|$)/i.test(target)) return;
    const url = safeUrl(target, pageUrl);
    if (url) found.push({ href: url.href, rank });
  };
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attribute(tag, "rel").toLowerCase();
    if (!/\bicon\b/.test(rel) || /image\/svg/i.test(tag) || rel.includes("mask-icon")) continue;
    const size = Number(attribute(tag, "sizes").match(/^(\d+)x\d+/i)?.[1] ?? 0);
    add(attribute(tag, "href"), (rel.includes("apple-touch") ? 1000 : 0) + Math.min(size, 512) + 100);
  }
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attribute(tag, "property") || attribute(tag, "name")).toLowerCase();
    if (key === "og:image" || key === "og:image:secure_url") add(attribute(tag, "content"), 10);
  }
  return [...new Set(found.sort((a, b) => b.rank - a.rank).map((entry) => entry.href))];
}

const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Mots qui ne distinguent pas une entreprise : formes juridiques et lieux.
const GENERIC_WORDS = new Set([
  "sa", "sarl", "sas", "sasu", "eurl", "sci", "snc", "ag", "gmbh", "ltd", "llc", "inc", "plc", "bv", "nv", "srl", "spa", "co", "cie", "corp",
  "company", "group", "groupe", "holding", "international", "the", "le", "la", "les", "de", "du", "des", "et", "and",
  "suisse", "schweiz", "svizzera", "switzerland", "france", "romandie", "geneve", "lausanne", "europe",
]);

// Les mots qui font le nom : « Fnac Suisse SA » donne ["fnac"].
export function brandWords(name: string): string[] {
  const words = fold(name).replace(/&/g, " et ").split(/[^a-z0-9]+/).filter(Boolean);
  const kept = words.filter((word) => !GENERIC_WORDS.has(word));
  return kept.length ? kept : words;
}

const TLDS_BY_COUNTRY: Record<string, string[]> = { ch: ["ch", "com", "swiss"], fr: ["fr", "com"], be: ["be", "com"], ca: ["ca", "com"] };

function countryCode(country: unknown): string {
  const value = fold(typeof country === "string" ? country : "");
  if (["ch", "suisse", "schweiz", "switzerland", "svizzera"].includes(value)) return "ch";
  if (["fr", "france"].includes(value)) return "fr";
  if (["be", "belgique", "belgium"].includes(value)) return "be";
  if (["ca", "canada"].includes(value)) return "ca";
  return "";
}

// Noms de domaine plausibles pour un nom d'entreprise, les plus probables
// d'abord : « Atelier Lumen » (Suisse) donne atelierlumen.ch, atelier-lumen.ch,
// atelierlumen.com…
export function guessDomains(name: string, country?: string | null): string[] {
  const words = brandWords(name);
  if (!words.length || words.join("").length < 3) return [];
  const stems = [...new Set([words.join(""), words.join("-"), ...(words.length > 1 && words[0].length >= 4 ? [words[0]] : [])])]
    .filter((stem) => stem.length >= 3 && stem.length <= 40);
  const tlds = [...new Set([...(TLDS_BY_COUNTRY[countryCode(country)] ?? []), "ch", "com", "fr"])];
  const domains: string[] = [];
  for (const tld of tlds) for (const stem of stems) domains.push(`${stem}.${tld}`);
  return domains.filter(isPublicHostname).slice(0, MAX_GUESSED_DOMAINS);
}

// Un domaine deviné n'est retenu que si la page parle bien de l'entreprise :
// son titre ou son nom de site contient le mot principal du nom. Cela écarte
// les homonymes évidents et les domaines à vendre.
export function pageMatchesName(html: string, name: string): boolean {
  const words = brandWords(name);
  if (!words.length) return false;
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
  const site = (html.match(/<meta\b[^>]*>/gi) ?? [])
    .filter((tag) => /og:site_name|application-name|og:title/i.test(tag)).map((tag) => attribute(tag, "content")).join(" ");
  const text = fold(`${title} ${site}`).replace(/[^a-z0-9]+/g, " ");
  if (/domain (is )?for sale|domaine (est )?a vendre|buy this domain|parked/.test(text)) return false;
  const compact = text.replace(/ /g, "");
  return compact.includes(words.join("")) || (words[0].length >= 4 && text.split(" ").includes(words[0]));
}

function hostFromWebsite(website: unknown): string | null {
  if (typeof website !== "string" || !website.trim()) return null;
  const value = website.trim().toLowerCase();
  const url = safeUrl(/^https?:\/\//.test(value) ? value.replace(/^http:/, "https:") : `https://${value}`);
  return url ? url.hostname.replace(/^www\./, "") : null;
}

async function bestIcon(page: { url: URL; body: Buffer }): Promise<LogoImage | null> {
  const html = page.body.toString("utf8");
  const candidates = [...new Set([
    ...iconLinksFromHtml(html, page.url.href),
    new URL("/apple-touch-icon.png", page.url).href,
    new URL("/favicon.ico", page.url).href,
  ])].slice(0, MAX_ICON_TRIES);
  let best: (LogoImage & { width: number }) | null = null;
  for (const candidate of candidates) {
    const url = safeUrl(candidate);
    const result = url ? await httpGet(url, LOGO_MAX_BYTES, "image/png,image/webp,image/jpeg,image/x-icon") : null;
    const mime = result ? sniffImage(result.body) : null;
    if (!result || !mime || !imageIsSquarish(result.body)) continue;
    const width = imageWidth(result.body);
    if (!best || width > best.width) best = { mime, data: result.body, width };
    if (width >= GOOD_ICON_PX) break;
  }
  return best ? { mime: best.mime, data: best.data } : null;
}

export type FoundSite = { domain: string; title: string; logo: LogoImage | null };

function pageTitle(html: string): string {
  const raw = /<title[^>]*>([^<]{1,300})/i.exec(html)?.[1] ?? "";
  return raw.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z0-9#]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}

// Le site d'un domaine : sa page d'accueil doit répondre et, pour un domaine
// deviné, parler de l'entreprise. Le logo peut manquer, le site reste trouvé.
async function siteFromDomain(domain: string, mustMatchName: string | null): Promise<FoundSite | null> {
  for (const host of [domain, `www.${domain}`]) {
    const home = safeUrl(`https://${host}/`);
    const page = home ? await httpGet(home, PAGE_MAX_BYTES, "text/html,application/xhtml+xml") : null;
    if (!page) continue;
    const html = page.body.toString("utf8");
    if (mustMatchName && !pageMatchesName(html, mustMatchName)) return null;
    return { domain, title: pageTitle(html), logo: await bestIcon(page) };
  }
  return null;
}

// La chaîne complète : site renseigné, domaine de l'email, puis domaines
// déduits du nom (vérifiés contre le titre de la page). `needLogo` passe au
// domaine suivant quand le site trouvé n'a aucune icône exploitable.
export async function findClientSite(subject: LogoSubject, needLogo = false): Promise<FoundSite | null> {
  const name = subject.companyName || subject.name || "";
  const known = [...new Set([hostFromWebsite(subject.website), logoDomainFromEmail(subject.email)].filter((host): host is string => Boolean(host)))];
  const candidates = [
    ...known.map((domain) => ({ domain, check: null as string | null })),
    ...guessDomains(name, subject.country).filter((domain) => !known.includes(domain)).map((domain) => ({ domain, check: name })),
  ];
  let withoutLogo: FoundSite | null = null;
  for (const { domain, check } of candidates) {
    const found = await siteFromDomain(domain, check);
    if (!found) continue;
    if (found.logo || !needLogo) return found;
    withoutLogo ??= found;
  }
  return needLogo ? null : withoutLogo;
}

export async function findClientLogo(subject: LogoSubject): Promise<FoundLogo | null> {
  const site = await findClientSite(subject, true);
  return site?.logo ? { ...site.logo, domain: site.domain } : null;
}

export function decodeUploadedLogo(base64: string): LogoImage | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length > Math.ceil(LOGO_MAX_BYTES / 3) * 4 + 4) return null;
  const data = Buffer.from(base64, "base64");
  if (!data.length || data.length > LOGO_MAX_BYTES) return null;
  const mime = sniffImage(data);
  return mime && mime !== "image/x-icon" ? { mime, data } : null;
}
