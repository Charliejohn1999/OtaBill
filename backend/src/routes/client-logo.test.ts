import assert from "node:assert/strict";
import test from "node:test";
import { usageCounterFake } from "../testing/usageCounterFake.js";
import Fastify from "fastify";
import { clientRoutes } from "./clients.js";
import { brandWords, decodeUploadedLogo, findClientLogo, guessDomains, iconLinksFromHtml, imageWidth, logoDomainFromEmail, overrideLogoHttp, overrideSiteSearch, pageMatchesName, sniffImage } from "../services/clientLogo.js";

// PNG minimal avec un en-tête IHDR aux dimensions voulues.
function png(width: number, height = width) {
  const header = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]).copy(header);
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
}
const PNG = png(180);

// Faux web : une table URL -> page HTML ou image. Tout le reste est introuvable.
function fakeWeb(pages: Record<string, string | Buffer>) {
  const asked: string[] = [];
  overrideLogoHttp(async (url) => {
    asked.push(url.href);
    const hit = pages[url.href];
    return hit === undefined ? null : { url, body: typeof hit === "string" ? Buffer.from(hit) : hit };
  });
  return asked;
}
const page = (title: string, head = "") => `<!doctype html><html><head><title>${title}</title>${head}</head><body></body></html>`;

function fakePrisma(clients: Record<string, any>) {
  const logos = new Map<string, { clientId: string; mime: string; data: Uint8Array }>();
  const prisma: any = {
    logos,
    usageCounter: usageCounterFake(),
    client: {
      findFirst: async ({ where }: any) => {
        const client = clients[where.id];
        return client && client.userId === where.userId ? { ...client } : null;
      },
      update: async ({ where, data }: any) => Object.assign(clients[where.id], data),
    },
    clientLogo: {
      findFirst: async ({ where }: any) => {
        const logo = logos.get(where.clientId);
        return logo && clients[where.clientId]?.userId === where.client.userId ? logo : null;
      },
      upsert: async ({ where, create }: any) => logos.set(where.clientId, create),
      deleteMany: async ({ where }: any) => logos.delete(where.clientId),
    },
    $transaction: async (run: any) => run(prisma),
  };
  return prisma;
}

async function buildApp(prisma: any, userId = "user-a") {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => { (request as any).user = { userId }; });
  await app.register(clientRoutes, { prefix: "/api/clients" });
  await app.ready();
  return app;
}

test("logo domain comes from a business email only", () => {
  assert.equal(logoDomainFromEmail("contact@Studio-Nord.ch "), "studio-nord.ch");
  assert.equal(logoDomainFromEmail("someone@gmail.com"), null);
  assert.equal(logoDomainFromEmail("someone@bluewin.ch"), null);
  assert.equal(logoDomainFromEmail("admin@localhost"), null);
  assert.equal(logoDomainFromEmail("admin@10.0.0.1"), null);
  assert.equal(logoDomainFromEmail("admin@intranet.local"), null);
  assert.equal(logoDomainFromEmail(null), null);
});

test("only raster images are recognised", () => {
  assert.equal(sniffImage(PNG), "image/png");
  assert.equal(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>")), null);
  assert.equal(sniffImage(Buffer.from("<!doctype html><html></html>")), null);
  assert.equal(decodeUploadedLogo(Buffer.from("<svg onload=alert(1)></svg>").toString("base64")), null);
  assert.equal(decodeUploadedLogo(PNG.toString("base64"))?.mime, "image/png");
});

test("icon links keep public https targets and drop svg and internal hosts", () => {
  const html = `
    <link rel="icon" href="/favicon-32.png" sizes="32x32">
    <link rel="apple-touch-icon" href="https://cdn.example-site.ch/touch.png">
    <link rel="icon" type="image/svg+xml" href="/logo.svg">
    <link rel="icon" href="http://169.254.169.254/latest/meta-data">
    <link rel="icon" href="https://127.0.0.1/icon.png">
    <link rel="stylesheet" href="/app.css">`;
  assert.deepEqual(iconLinksFromHtml(html, "https://studio-nord.ch/"), [
    "https://cdn.example-site.ch/touch.png",
    "https://studio-nord.ch/favicon-32.png",
  ]);
});

test("domains are guessed from the company name, legal forms and places aside", () => {
  assert.deepEqual(brandWords("Fnac Suisse SA"), ["fnac"]);
  assert.deepEqual(brandWords("Boulangerie Müller & Fils Sàrl"), ["boulangerie", "muller", "fils"]);
  assert.deepEqual(guessDomains("Apple", "Suisse").slice(0, 3), ["apple.ch", "apple.com", "apple.swiss"]);
  assert.deepEqual(guessDomains("Atelier Lumen", "CH").slice(0, 3), ["atelierlumen.ch", "atelier-lumen.ch", "atelier.ch"]);
  assert.deepEqual(guessDomains("Fnac", "France").slice(0, 2), ["fnac.fr", "fnac.com"]);
  assert.deepEqual(guessDomains("AB", "CH"), []);
});

test("a guessed site must talk about the company", () => {
  assert.equal(pageMatchesName(page("Apple (Suisse)"), "Apple"), true);
  assert.equal(pageMatchesName(page("FNAC.ch : livres, high-tech"), "Fnac Suisse SA"), true);
  assert.equal(pageMatchesName(page("Accueil", '<meta property="og:site_name" content="Atelier Lumen">'), "Atelier Lumen"), true);
  assert.equal(pageMatchesName(page("Plomberie Dupont"), "Atelier Lumen"), false);
  assert.equal(pageMatchesName(page("atelierlumen.ch - This domain is for sale"), "Atelier Lumen"), false);
});

test("image width is read from the file header", () => {
  assert.equal(imageWidth(png(180)), 180);
  assert.equal(imageWidth(Buffer.from([0, 0, 1, 0, 2, 0, 16, 16, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 48, 48, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0])), 48);
});

test("the chain tries the website, then the email domain, then the name", async (t) => {
  t.after(() => overrideLogoHttp(null));

  // 1. Site renseigné : pris tel quel, sans contrôle du titre.
  let asked = fakeWeb({
    "https://maison-b.ch/": page("Bienvenue", '<link rel="apple-touch-icon" href="/touch.png">'),
    "https://maison-b.ch/touch.png": png(180),
  });
  let found = await findClientLogo({ name: "Boulangerie B", website: "www.maison-b.ch", email: "b@gmail.com" });
  assert.equal(found?.domain, "maison-b.ch");
  assert.equal(asked[0], "https://maison-b.ch/");

  // 2. Aucun site ni email : le nom donne fnac.ch, dont le titre confirme.
  asked = fakeWeb({
    "https://fnac.ch/": page("Fnac Suisse : achat en ligne", '<link rel="icon" href="/f-32.png" sizes="32x32"><link rel="icon" href="/f-192.png" sizes="192x192">'),
    "https://fnac.ch/f-32.png": png(32),
    "https://fnac.ch/f-192.png": png(192),
  });
  found = await findClientLogo({ name: "Fnac Suisse SA", country: "Suisse" });
  assert.equal(found?.domain, "fnac.ch");
  assert.equal(imageWidth(found!.data), 192);

  // 3. Homonyme : apple.ch appartient à quelqu'un d'autre, apple.com est le bon.
  asked = fakeWeb({
    "https://apple.ch/": page("Verger de la pomme, Valais"),
    "https://apple.ch/favicon.ico": png(64),
    "https://www.apple.com/": page("Apple", ""),
    "https://www.apple.com/apple-touch-icon.png": png(180),
  });
  found = await findClientLogo({ name: "Apple", country: "CH" });
  assert.equal(found?.domain, "apple.com");
  assert.ok(!asked.includes("https://apple.ch/favicon.ico"));

  // 4. Une bannière de partage n'est pas un logo : on garde le favicon.
  asked = fakeWeb({
    "https://studio-nord.ch/": page("Studio Nord", '<meta property="og:image" content="https://studio-nord.ch/share.png">'),
    "https://studio-nord.ch/share.png": png(1200, 630),
    "https://studio-nord.ch/favicon.ico": png(48),
  });
  found = await findClientLogo({ name: "Studio Nord", email: "contact@studio-nord.ch" });
  assert.equal(imageWidth(found!.data), 48);

  // 5. Rien de probant : pas de logo, et jamais de requête pour un nom trop court.
  asked = fakeWeb({});
  assert.equal(await findClientLogo({ name: "Atelier Lumen", country: "CH" }), null);
  assert.ok(asked.length > 0 && asked.every((url) => url.startsWith("https://")));
  asked = fakeWeb({});
  assert.equal(await findClientLogo({ name: "AB" }), null);
  assert.equal(asked.length, 0);
});

test("fetching a logo stores it, serves it to its owner only and never calls out for public mailboxes", async (t) => {
  const asked = fakeWeb({
    "https://studio-nord.ch/": page("Studio Nord"),
    "https://studio-nord.ch/apple-touch-icon.png": PNG,
  });
  t.after(() => overrideLogoHttp(null));
  const clients: Record<string, any> = {
    c1: { id: "c1", userId: "user-a", email: "contact@studio-nord.ch", logoSource: null },
    c2: { id: "c2", userId: "user-a", name: "XY", email: "someone@gmail.com", logoSource: null },
    c3: { id: "c3", userId: "user-b", email: "contact@autre.ch", logoSource: null },
  };
  const prisma = fakePrisma(clients);
  const app = await buildApp(prisma);
  t.after(() => app.close());

  const found = await app.inject({ method: "POST", url: "/api/clients/c1/logo/fetch" });
  assert.equal(found.statusCode, 200);
  assert.equal(found.json().logoSource, "site");
  assert.equal(found.json().logoDomain, "studio-nord.ch");
  const image = await app.inject({ method: "GET", url: "/api/clients/c1/logo" });
  assert.equal(image.statusCode, 200);
  assert.equal(image.headers["content-type"], "image/png");
  assert.equal(image.headers["x-content-type-options"], "nosniff");
  assert.ok(image.rawPayload.equals(PNG));

  const none = await app.inject({ method: "POST", url: "/api/clients/c2/logo/fetch" });
  assert.equal(none.json().logoSource, "none");
  assert.ok(asked.every((url) => url.includes("studio-nord.ch")));

  assert.equal((await app.inject({ method: "POST", url: "/api/clients/c3/logo/fetch" })).statusCode, 404);
  assert.equal((await app.inject({ method: "GET", url: "/api/clients/c3/logo" })).statusCode, 404);

  const other = await buildApp(prisma, "user-b");
  t.after(() => other.close());
  assert.equal((await other.inject({ method: "GET", url: "/api/clients/c1/logo" })).statusCode, 404);
});

test("an uploaded logo is validated, is not replaced by a search, and can be removed", async (t) => {
  const asked = fakeWeb({ "https://studio-nord.ch/": page("Studio Nord"), "https://studio-nord.ch/favicon.ico": PNG });
  t.after(() => overrideLogoHttp(null));
  const clients: Record<string, any> = { c1: { id: "c1", userId: "user-a", email: "contact@studio-nord.ch", logoSource: null } };
  const prisma = fakePrisma(clients);
  const app = await buildApp(prisma);
  t.after(() => app.close());

  const svg = await app.inject({ method: "PUT", url: "/api/clients/c1/logo", payload: { data: Buffer.from("<svg onload=alert(1)></svg>").toString("base64") } });
  assert.equal(svg.statusCode, 400);
  assert.equal(prisma.logos.size, 0);

  const upload = await app.inject({ method: "PUT", url: "/api/clients/c1/logo", payload: { data: PNG.toString("base64") } });
  assert.equal(upload.json().logoSource, "upload");

  const refetch = await app.inject({ method: "POST", url: "/api/clients/c1/logo/fetch" });
  assert.equal(refetch.json().logoSource, "upload");
  assert.equal(asked.length, 0);

  const removed = await app.inject({ method: "DELETE", url: "/api/clients/c1/logo" });
  assert.equal(removed.json().logoSource, "off");
  assert.equal(prisma.logos.size, 0);
  assert.equal((await app.inject({ method: "GET", url: "/api/clients/c1/logo" })).statusCode, 404);
});

test("the site of a company is suggested from its name, and completes the client once its logo is found", async (t) => {
  fakeWeb({
    "https://fnac.ch/": page("Fnac Suisse : achat en ligne"),
    "https://fnac.ch/apple-touch-icon.png": PNG,
    "https://atelier-lumen.ch/": page("Atelier Lumen &amp; fils"),
    "https://lumen.ch/": page("lumen.ch - domain for sale"),
  });
  t.after(() => overrideLogoHttp(null));
  const clients: Record<string, any> = {
    c1: { id: "c1", userId: "user-a", name: "Fnac Suisse SA", country: "CH", website: null, logoSource: null },
    c2: { id: "c2", userId: "user-a", name: "Fnac Suisse SA", country: "CH", website: "boutique-fnac.ch", logoSource: null },
  };
  const app = await buildApp(fakePrisma(clients));
  t.after(() => app.close());

  const suggest = (payload: object) => app.inject({ method: "POST", url: "/api/clients/site-suggestion", payload });

  const fnac = (await suggest({ name: "Fnac Suisse SA", country: "CH" })).json();
  assert.equal(fnac.domain, "fnac.ch");
  assert.equal(fnac.title, "Fnac Suisse : achat en ligne");
  assert.ok(fnac.logo.startsWith("data:image/png;base64,"));

  // Un site sans icône exploitable reste une bonne suggestion de site.
  const lumen = (await suggest({ name: "Atelier Lumen", country: "Suisse" })).json();
  assert.deepEqual(lumen, { domain: "atelier-lumen.ch", title: "Atelier Lumen & fils", logo: null });

  assert.deepEqual((await suggest({ name: "Garage Introuvable", country: "CH" })).json(), { domain: null });
  assert.equal((await suggest({ name: "AB" })).statusCode, 400);

  // La recherche de logo complète le site d'une fiche qui n'en a pas, sans
  // jamais remplacer celui que l'utilisateur a saisi.
  const found = (await app.inject({ method: "POST", url: "/api/clients/c1/logo/fetch" })).json();
  assert.equal(found.logoSource, "site");
  assert.equal(found.website, "fnac.ch");
  await app.inject({ method: "POST", url: "/api/clients/c2/logo/fetch" });
  assert.equal(clients.c2.website, "boutique-fnac.ch");
});

test("acronyms and compound names are guessed, and a homonym on a shorter address is refused", async (t) => {
  t.after(() => overrideLogoHttp(null));
  assert.deepEqual(guessDomains("CPTS Montreuil", "France").slice(0, 3), ["cptsmontreuil.fr", "cpts-montreuil.fr", "cpts.fr"]);
  assert.ok(guessDomains("CPTS Montreuil", "France").includes("cpts-montreuil.org"));
  assert.ok(guessDomains("Communauté professionnelle territoriale santé", "FR").includes("cpts.fr"));

  // L'adresse est le nom complet : retenue même si le titre développe le sigle.
  assert.equal(pageMatchesName(page("Communauté professionnelle territoriale de santé"), "CPTS Montreuil", "cpts-montreuil.fr"), true);
  // Un seul mot du nom ne suffit plus pour une adresse plus courte.
  assert.equal(pageMatchesName(page("CPTS : le portail national"), "CPTS Montreuil", "cpts.fr"), false);
  assert.equal(pageMatchesName(page("Accueil", '<meta name="description" content="La CPTS de Montreuil réunit les soignants">'), "CPTS Montreuil", "cpts.fr"), true);

  fakeWeb({
    "https://cpts.fr/": page("CPTS : le portail national"),
    "https://cpts-montreuil.org/": page("Soigner ensemble à Montreuil"),
    "https://cpts-montreuil.org/favicon.ico": PNG,
  });
  const found = await findClientLogo({ name: "CPTS Montreuil", country: "France" });
  assert.equal(found?.domain, "cpts-montreuil.org");
});

test("the optional web search finds a site whose address does not look like the name", async (t) => {
  t.after(() => { overrideLogoHttp(null); overrideSiteSearch(null); });
  const web = {
    "https://sante-est-ensemble.fr/": page("CPTS Montreuil, Bagnolet : communauté de santé"),
    "https://sante-est-ensemble.fr/apple-touch-icon.png": PNG,
    "https://autre-cabinet.fr/": page("Cabinet médical de Vincennes"),
  };

  // Éteinte par défaut : rien ne sort, rien n'est trouvé.
  fakeWeb(web);
  assert.equal(await findClientLogo({ name: "CPTS Montreuil", country: "France" }), null);

  const queries: string[] = [];
  overrideSiteSearch(async (name, country) => {
    queries.push(`${name}|${country}`);
    return ["https://www.linkedin.com/company/cpts-montreuil", "https://www.pagesjaunes.fr/pros/1", "https://autre-cabinet.fr/contact", "https://www.sante-est-ensemble.fr/la-cpts"];
  });
  const asked = fakeWeb(web);
  const found = await findClientLogo({ name: "CPTS Montreuil", country: "France", email: "h.vasseur@gmail.com" });
  assert.equal(found?.domain, "sante-est-ensemble.fr");
  // Seuls le nom et le pays partent vers le moteur ; annuaires et réseaux ne sont jamais visités.
  assert.deepEqual(queries, ["CPTS Montreuil|fr"]);
  assert.ok(asked.every((url) => !/linkedin|pagesjaunes/.test(url)));

  // Un site deviné suffit : le moteur n'est pas interrogé.
  queries.length = 0;
  fakeWeb({ "https://fnac.ch/": page("Fnac Suisse"), "https://fnac.ch/favicon.ico": PNG });
  assert.equal((await findClientLogo({ name: "Fnac Suisse SA", country: "CH" }))?.domain, "fnac.ch");
  assert.deepEqual(queries, []);
});

test("a silent site does not hold back a valid one, and a repeated suggestion is served from memory", async (t) => {
  t.after(() => overrideLogoHttp(null));
  let calls = 0;
  const pages: Record<string, string | Buffer> = {
    "https://atelier-lumen.ch/": page("Atelier Lumen"),
    "https://atelier-lumen.ch/favicon.ico": PNG,
  };
  overrideLogoHttp(async (url) => {
    calls += 1;
    // atelierlumen.ch, mieux classé, ne répond jamais dans les temps.
    if (url.hostname.endsWith("atelierlumen.ch")) await new Promise((resolve) => setTimeout(resolve, 2500));
    const hit = pages[url.href];
    return hit === undefined ? null : { url, body: typeof hit === "string" ? Buffer.from(hit) : hit };
  });
  const app = await buildApp(fakePrisma({}));
  t.after(() => app.close());

  const started = Date.now();
  const first = await app.inject({ method: "POST", url: "/api/clients/site-suggestion", payload: { name: "Atelier Lumen", country: "CH" } });
  assert.equal(first.json().domain, "atelier-lumen.ch");
  assert.ok(Date.now() - started < 1500, `réponse en ${Date.now() - started} ms`);

  const before = calls;
  const again = await app.inject({ method: "POST", url: "/api/clients/site-suggestion", payload: { name: " atelier lumen ", country: "CH" } });
  assert.equal(again.json().domain, "atelier-lumen.ch");
  assert.equal(calls, before);
});

// Audit de décembre 2026, SEC-04 : le nom d'une personne privée ne quitte
// pas OtaBill.
test("SEC-04 an individual is never looked up on the web: no guessed site, no search engine, no logo fetch", async (t) => {
  const asked = fakeWeb({
    "https://marie-dupont.ch/": page("Marie Dupont, photographe"),
    "https://marie-dupont.ch/apple-touch-icon.png": PNG,
  });
  let searches = 0;
  overrideSiteSearch(async () => { searches += 1; return []; });
  t.after(() => { overrideLogoHttp(null); overrideSiteSearch(null); });
  const clients: Record<string, any> = {
    p1: { id: "p1", userId: "user-a", name: "Marie Dupont", country: "CH", website: null, logoSource: null, isIndividual: true },
    e1: { id: "e1", userId: "user-a", name: "Marie Dupont", country: "CH", website: null, logoSource: null, isIndividual: false },
  };
  const prisma = fakePrisma(clients);
  const app = await buildApp(prisma);
  t.after(() => app.close());

  const suggested = await app.inject({ method: "POST", url: "/api/clients/site-suggestion", payload: { name: "Marie Dupont", country: "CH", isIndividual: true } });
  assert.deepEqual(suggested.json(), { domain: null });
  const fetched = (await app.inject({ method: "POST", url: "/api/clients/p1/logo/fetch" })).json();
  assert.equal(fetched.logoSource, null);
  assert.equal(fetched.website, null);
  assert.deepEqual(asked, [], "aucune page chargée pour une personne privée");
  assert.equal(searches, 0);
  // Rien n'est compté non plus : aucune recherche n'a eu lieu.
  assert.equal(prisma.usageCounter.total("site_lookup"), 0);

  // La même fiche en entreprise est cherchée comme avant.
  const company = (await app.inject({ method: "POST", url: "/api/clients/e1/logo/fetch" })).json();
  assert.equal(company.logoSource, "site");
  assert.ok(asked.length > 0);
});
