import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { clientRoutes } from "./clients.js";
import { decodeUploadedLogo, iconLinksFromHtml, logoDomainFromEmail, overrideSiteLogoFetcher, sniffImage } from "../services/clientLogo.js";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);

function fakePrisma(clients: Record<string, any>) {
  const logos = new Map<string, { clientId: string; mime: string; data: Uint8Array }>();
  const prisma: any = {
    logos,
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

test("fetching a logo stores it, serves it to its owner only and never calls out for public mailboxes", async (t) => {
  const domains: string[] = [];
  overrideSiteLogoFetcher(async (domain) => { domains.push(domain); return { mime: "image/png", data: PNG }; });
  t.after(() => overrideSiteLogoFetcher(null));
  const clients: Record<string, any> = {
    c1: { id: "c1", userId: "user-a", email: "contact@studio-nord.ch", logoSource: null },
    c2: { id: "c2", userId: "user-a", email: "someone@gmail.com", logoSource: null },
    c3: { id: "c3", userId: "user-b", email: "contact@autre.ch", logoSource: null },
  };
  const prisma = fakePrisma(clients);
  const app = await buildApp(prisma);
  t.after(() => app.close());

  const found = await app.inject({ method: "POST", url: "/api/clients/c1/logo/fetch" });
  assert.equal(found.statusCode, 200);
  assert.equal(found.json().logoSource, "site");
  const image = await app.inject({ method: "GET", url: "/api/clients/c1/logo" });
  assert.equal(image.statusCode, 200);
  assert.equal(image.headers["content-type"], "image/png");
  assert.equal(image.headers["x-content-type-options"], "nosniff");
  assert.ok(image.rawPayload.equals(PNG));

  const none = await app.inject({ method: "POST", url: "/api/clients/c2/logo/fetch" });
  assert.equal(none.json().logoSource, "none");
  assert.deepEqual(domains, ["studio-nord.ch"]);

  assert.equal((await app.inject({ method: "POST", url: "/api/clients/c3/logo/fetch" })).statusCode, 404);
  assert.equal((await app.inject({ method: "GET", url: "/api/clients/c3/logo" })).statusCode, 404);

  const other = await buildApp(prisma, "user-b");
  t.after(() => other.close());
  assert.equal((await other.inject({ method: "GET", url: "/api/clients/c1/logo" })).statusCode, 404);
});

test("an uploaded logo is validated, is not replaced by a search, and can be removed", async (t) => {
  let calls = 0;
  overrideSiteLogoFetcher(async () => { calls += 1; return { mime: "image/png", data: PNG }; });
  t.after(() => overrideSiteLogoFetcher(null));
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
  assert.equal(calls, 0);

  const removed = await app.inject({ method: "DELETE", url: "/api/clients/c1/logo" });
  assert.equal(removed.json().logoSource, "off");
  assert.equal(prisma.logos.size, 0);
  assert.equal((await app.inject({ method: "GET", url: "/api/clients/c1/logo" })).statusCode, 404);
});
