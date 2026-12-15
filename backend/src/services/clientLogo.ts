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
// Délais courts : une proposition lente ne sert à rien pendant la saisie.
const FETCH_TIMEOUT_MS = 3000;
const REQUEST_DEADLINE_MS = 3500;
const SEARCH_HEDGE_MS = 600;
// Un site valide n'attend pas longtemps un candidat mieux classé mais muet.
const PRIORITY_GRACE_MS = 400;
const MAX_REDIRECTS = 3;
const MAX_ICON_TRIES = 6;
const MAX_GUESSED_DOMAINS = 12;
const MAX_SEARCH_HOSTS = 4;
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

const sleep = (ms: number) => new Promise<null>((resolve) => { setTimeout(() => resolve(null), ms).unref(); });

// Une requête entière (DNS, redirections, corps) ne dépasse jamais le délai.
const httpGet: HttpGet = (url, maxBytes, accept) =>
  Promise.race([(httpGetOverride ?? networkGet)(url, maxBytes, accept).catch(() => null), sleep(REQUEST_DEADLINE_MS)]);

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

const TLDS_BY_COUNTRY: Record<string, string[]> = {
  ch: ["ch", "com", "swiss", "org"], fr: ["fr", "com", "org", "net"], be: ["be", "com", "org"], ca: ["ca", "com", "org"],
};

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
  const stems = [...new Set([
    words.join(""), words.join("-"),
    // Noms longs : les deux premiers mots, puis le sigle (« Communauté
    // professionnelle territoriale santé » donne cpts).
    ...(words.length > 2 ? [words.slice(0, 2).join(""), words.slice(0, 2).join("-"), words.map((word) => word[0]).join("")] : []),
    ...(words.length > 1 && words[0].length >= 4 ? [words[0]] : []),
  ])].filter((stem) => stem.length >= 3 && stem.length <= 40);
  const tlds = TLDS_BY_COUNTRY[countryCode(country)] ?? ["ch", "com", "fr", "org"];
  const domains: string[] = [];
  for (const tld of tlds) for (const stem of stems) domains.push(`${stem}.${tld}`);
  return domains.filter(isPublicHostname).slice(0, MAX_GUESSED_DOMAINS);
}

// Un domaine deviné n'est retenu que si la page parle bien de l'entreprise :
// son titre, son nom de site, sa description ou son premier titre contiennent
// tous les mots du nom ; ou bien l'adresse elle-même est le nom complet
// (cpts-montreuil.fr pour « CPTS Montreuil »). Cela écarte les homonymes
// (atelier.ch pour « Atelier Lumen ») et les domaines à vendre.
export function pageMatchesName(html: string, name: string, domain = ""): boolean {
  const words = brandWords(name);
  if (!words.length) return false;
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
  const site = (html.match(/<meta\b[^>]*>/gi) ?? [])
    .filter((tag) => /og:site_name|application-name|og:title|name=["']?description|og:description/i.test(tag)).map((tag) => attribute(tag, "content")).join(" ");
  const heading = (html.match(/<h1[^>]*>([\s\S]{0,300}?)<\/h1>/i)?.[1] ?? "").replace(/<[^>]+>/g, " ");
  const head = fold(`${title} ${site}`).replace(/[^a-z0-9]+/g, " ");
  if (/domain (is )?for sale|domaine (est )?a vendre|buy this domain|parked|domain parking/.test(head)) return false;
  const text = `${head} ${fold(heading).replace(/[^a-z0-9]+/g, " ")}`;
  const tokens = new Set(text.split(" "));
  if (text.replace(/ /g, "").includes(words.join("")) || words.every((word) => tokens.has(word))) return true;
  const label = domain.replace(/^www\./, "").split(".")[0].replace(/-/g, "");
  return words.length > 1 && label === words.join("");
}

function hostFromWebsite(website: unknown): string | null {
  if (typeof website !== "string" || !website.trim()) return null;
  const value = website.trim().toLowerCase();
  const url = safeUrl(/^https?:\/\//.test(value) ? value.replace(/^http:/, "https:") : `https://${value}`);
  return url ? url.hostname.replace(/^www\./, "") : null;
}

// Les icônes candidates sont téléchargées en même temps ; on garde la
// première assez grande dans l'ordre de préférence, sinon la plus large.
async function bestIcon(page: { url: URL; body: Buffer }): Promise<LogoImage | null> {
  const html = page.body.toString("utf8");
  const candidates = [...new Set([
    ...iconLinksFromHtml(html, page.url.href),
    new URL("/apple-touch-icon.png", page.url).href,
    new URL("/favicon.ico", page.url).href,
  ])].slice(0, MAX_ICON_TRIES);
  const images = await Promise.all(candidates.map(async (candidate) => {
    const url = safeUrl(candidate);
    const result = url ? await httpGet(url, LOGO_MAX_BYTES, "image/png,image/webp,image/jpeg,image/x-icon") : null;
    const mime = result ? sniffImage(result.body) : null;
    if (!result || !mime || !imageIsSquarish(result.body)) return null;
    return { mime, data: result.body, width: imageWidth(result.body) };
  }));
  const usable = images.filter((image): image is LogoImage & { width: number } => Boolean(image));
  const best = usable.find((image) => image.width >= GOOD_ICON_PX) ?? usable.reduce<(LogoImage & { width: number }) | null>((widest, image) => (!widest || image.width > widest.width ? image : widest), null);
  return best ? { mime: best.mime, data: best.data } : null;
}

export type FoundSite = { domain: string; title: string; logo: LogoImage | null };

function pageTitle(html: string): string {
  const raw = /<title[^>]*>([^<]{1,300})/i.exec(html)?.[1] ?? "";
  return raw.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z0-9#]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}

// Le site d'un domaine : sa page d'accueil doit répondre et, pour un domaine
// qui n'a pas été donné par l'utilisateur, parler de l'entreprise. Le logo
// peut manquer, le site reste trouvé.
async function siteFromDomain(domain: string, accepts: ((html: string) => boolean) | null): Promise<FoundSite | null> {
  // Adresse nue et www sont interrogées ensemble, l'adresse nue a la priorité.
  const pages = [domain, `www.${domain}`].map((host) => {
    const home = safeUrl(`https://${host}/`);
    return home ? httpGet(home, PAGE_MAX_BYTES, "text/html,application/xhtml+xml") : Promise.resolve(null);
  });
  for (const pending of pages) {
    const page = await pending;
    if (!page) continue;
    const html = page.body.toString("utf8");
    if (accepts && !accepts(html)) return null;
    return { domain, title: pageTitle(html), logo: await bestIcon(page) };
  }
  return null;
}

// Recherche web externe, facultative : éteinte tant que BRAVE_SEARCH_API_KEY
// n'est pas définie. Seuls le nom de l'entreprise et son pays sont envoyés.
export type SiteSearch = (name: string, country: string) => Promise<string[]>;

// Annuaires, réseaux et registres : jamais le site de l'entreprise elle-même.
const NOT_A_COMPANY_SITE = /(^|\.)(facebook|linkedin|instagram|twitter|x|youtube|tiktok|wikipedia|pagesjaunes|societe|pappers|infogreffe|verif|kompass|local|search|zefix|moneyhouse|google|bing|yelp|tripadvisor|doctolib|mappy|annuaire-entreprises\.data\.gouv|sante|ameli|gouv|admin)\.[a-z.]+$/;

async function braveSearch(name: string, country: string): Promise<string[]> {
  const key = process.env.BRAVE_SEARCH_API_KEY?.trim();
  if (!key) return [];
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", name);
  url.searchParams.set("count", "10");
  if (country) url.searchParams.set("country", country.toUpperCase());
  const response = await fetch(url, {
    headers: { accept: "application/json", "x-subscription-token": key },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) return [];
  const data = await response.json() as { web?: { results?: { url?: unknown }[] } };
  return (data.web?.results ?? []).map((result) => (typeof result.url === "string" ? result.url : "")).filter(Boolean);
}

let siteSearchOverride: SiteSearch | null = null;
export function overrideSiteSearch(search: SiteSearch | null) {
  siteSearchOverride = search;
}

export function siteSearchEnabled(): boolean {
  return Boolean(siteSearchOverride || process.env.BRAVE_SEARCH_API_KEY?.trim());
}

// Les sites que le moteur propose pour ce nom, sans annuaires ni réseaux.
async function searchedDomains(name: string, country: string): Promise<string[]> {
  if (brandWords(name).join("").length < 3) return [];
  const urls = await (siteSearchOverride ?? braveSearch)(name, country).catch(() => []);
  const hosts = urls.map((value) => safeUrl(value)?.hostname.replace(/^www\./, "") ?? "")
    .filter((host) => host && isPublicHostname(host) && !NOT_A_COMPANY_SITE.test(host));
  return [...new Set(hosts)].slice(0, MAX_SEARCH_HOSTS);
}

// Un résultat de recherche est retenu si sa page parle de l'entreprise, ou si
// son adresse porte un mot distinctif du nom.
function searchResultMatches(html: string, name: string, domain: string): boolean {
  if (pageMatchesName(html, name, domain)) return true;
  if (!pageMatchesName(html, brandWords(name)[0] ?? "", domain)) return false;
  const label = domain.split(".")[0].replace(/-/g, "");
  return brandWords(name).filter((word) => word.length >= 4).some((word) => label.includes(word));
}

type Candidate = { domain: string; accepts: ((html: string) => boolean) | null };

type SiteResult = { found: FoundSite | null; withoutLogo: FoundSite | null };

// Tous les candidats sont interrogés en même temps. Le mieux classé
// l'emporte, mais dès qu'un site valide est connu, les candidats mieux
// classés qui n'ont pas encore répondu n'ont plus qu'un court sursis.
function firstSite(candidates: Candidate[], needLogo: boolean): Promise<SiteResult> {
  if (!candidates.length) return Promise.resolve({ found: null, withoutLogo: null });
  return new Promise((resolve) => {
    const sites: (FoundSite | null | undefined)[] = candidates.map(() => undefined);
    let done = false;
    let grace: NodeJS.Timeout | null = null;
    const good = (site: FoundSite | null | undefined) => Boolean(site && (site.logo || !needLogo));
    const finish = () => {
      if (done) return;
      done = true;
      if (grace) clearTimeout(grace);
      resolve({ found: sites.find(good) ?? null, withoutLogo: sites.find((site) => Boolean(site)) ?? null });
    };
    const check = () => {
      const best = sites.findIndex(good);
      const pending = sites.findIndex((site) => site === undefined);
      if (pending === -1 || (best !== -1 && pending > best)) finish();
      else if (best !== -1 && !grace) grace = setTimeout(finish, PRIORITY_GRACE_MS);
    };
    candidates.forEach(({ domain, accepts }, index) => {
      siteFromDomain(domain, accepts).catch(() => null).then((site) => { sites[index] = site; check(); });
    });
  });
}

// La chaîne complète : site renseigné, domaine de l'email, domaines déduits
// du nom (vérifiés contre la page), puis recherche web si elle est activée.
// `needLogo` passe au domaine suivant quand le site trouvé n'a aucune icône.
// `allowSearch` : appelé juste avant d'interroger le moteur de recherche,
// seule étape payante. Un refus (plafond du compte atteint) laisse la
// recherche se finir avec les seuls domaines déduits du nom.
export type SiteLookupOptions = { allowSearch?: () => Promise<boolean> };

export async function findClientSite(subject: LogoSubject, needLogo = false, options: SiteLookupOptions = {}): Promise<FoundSite | null> {
  const name = subject.companyName || subject.name || "";
  const known = [...new Set([hostFromWebsite(subject.website), logoDomainFromEmail(subject.email)].filter((host): host is string => Boolean(host)))];
  const guessed = guessDomains(name, subject.country).filter((domain) => !known.includes(domain));
  const direct = firstSite([
    ...known.map((domain) => ({ domain, accepts: null })),
    ...guessed.map((domain) => ({ domain, accepts: (html: string) => pageMatchesName(html, name, domain) })),
  ], needLogo);

  // Le moteur n'est interrogé que si rien n'est trouvé très vite : la plupart
  // des noms n'en ont pas besoin, et il ne reçoit alors rien du tout.
  const quick = await Promise.race([direct, sleep(SEARCH_HEDGE_MS)]);
  if (quick?.found) return quick.found;
  if (quick || !siteSearchEnabled()) {
    const settled = quick ?? await direct;
    if (settled.found || settled.withoutLogo || !siteSearchEnabled()) return settled.found ?? (needLogo ? null : settled.withoutLogo);
  }
  const allowed = options.allowSearch ? await options.allowSearch().catch(() => false) : true;
  const searched = (allowed ? searchedDomains(name, countryCode(subject.country)) : Promise.resolve([])).then((domains) => firstSite(
    domains.filter((domain) => !known.includes(domain) && !guessed.includes(domain))
      .map((domain) => ({ domain, accepts: (html: string) => searchResultMatches(html, name, domain) })),
    needLogo,
  ));
  // Un site trouvé par le moteur laisse le même court sursis à la devinette.
  const viaSearch = searched.then(async (result) => {
    if (!result.found) return null;
    const late = await Promise.race([direct, sleep(PRIORITY_GRACE_MS)]);
    return late?.found ?? result.found;
  });
  const early = await Promise.race([direct.then((result) => result.found), viaSearch]);
  if (early) return early;
  const [fromName, fromSearch] = await Promise.all([direct, searched]);
  return fromName.found ?? fromSearch.found ?? (needLogo ? null : fromName.withoutLogo ?? fromSearch.withoutLogo);
}

export async function findClientLogo(subject: LogoSubject, options: SiteLookupOptions = {}): Promise<FoundLogo | null> {
  const site = await findClientSite(subject, true, options);
  return site?.logo ? { ...site.logo, domain: site.domain } : null;
}

export function decodeUploadedLogo(base64: string): LogoImage | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length > Math.ceil(LOGO_MAX_BYTES / 3) * 4 + 4) return null;
  const data = Buffer.from(base64, "base64");
  if (!data.length || data.length > LOGO_MAX_BYTES) return null;
  const mime = sniffImage(data);
  return mime && mime !== "image/x-icon" ? { mime, data } : null;
}
