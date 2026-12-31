import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { pinnedGet, pinnedLookup, publicGet, resolvePublicHost, type ResolvedAddress, type Transport } from "./publicHttp.js";

const OPTIONS = { headers: { accept: "text/html" }, timeoutMs: 2000 };
const LOOPBACK: ResolvedAddress[] = [{ address: "127.0.0.1", family: 4 }];

async function text(body: AsyncIterable<Uint8Array>) {
  const chunks: Uint8Array[] = [];
  for await (const chunk of body) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function withServer(handler: http.RequestListener, run: (port: number) => Promise<void>) {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run((server.address() as AddressInfo).port);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test("SEC-08 a name with one internal address is refused as a whole", async () => {
  assert.deepEqual(await resolvePublicHost("ok.example", async () => [{ address: "93.184.216.34", family: 4 }]), [{ address: "93.184.216.34", family: 4 }]);
  assert.equal(await resolvePublicHost("mixed.example", async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]), null);
  assert.equal(await resolvePublicHost("mapped.example", async () => [{ address: "::ffff:127.0.0.1", family: 6 }]), null);
  assert.equal(await resolvePublicHost("empty.example", async () => []), null);
});

test("SEC-08 the name is resolved once and the connection only sees the validated address", async () => {
  // Le domaine répond une adresse publique à la vérification, puis une adresse interne.
  let resolutions = 0;
  const resolver = async () => {
    resolutions += 1;
    return resolutions === 1 ? [{ address: "93.184.216.34", family: 4 as const }] : [{ address: "127.0.0.1", family: 4 as const }];
  };
  const offered: string[] = [];
  const transport: Transport = (options) => {
    const lookup = options.lookup!;
    lookup("rebind.example", { all: true }, (_error, list) => offered.push(...(list as unknown as ResolvedAddress[]).map((entry) => entry.address)));
    lookup("rebind.example", { family: 4 }, (_error, address) => offered.push(String(address)));
    lookup("rebind.example", { family: 6 }, (_error, address) => offered.push(String(address)));
    assert.equal(options.agent, false, "aucune connexion réutilisée");
    assert.equal(options.host, "rebind.example", "le nom reste celui du certificat");
    const request = new EventEmitter() as any;
    request.destroy = () => undefined;
    request.end = () => queueMicrotask(() => request.emit("error", new Error("stopped before any network")));
    return request;
  };
  await assert.rejects(publicGet(new URL("https://rebind.example/logo.png"), OPTIONS, { resolver, transport }), /stopped before any network/);
  assert.equal(resolutions, 1);
  assert.deepEqual(offered, ["93.184.216.34", "93.184.216.34", "93.184.216.34"]);

  // Un nom interne n'ouvre aucune connexion.
  let connected = false;
  const refused = await publicGet(new URL("https://intranet.example/"), OPTIONS, {
    resolver: async () => [{ address: "192.168.1.10", family: 4 }],
    transport: () => { connected = true; throw new Error("unreachable"); },
  });
  assert.equal(refused, null);
  assert.equal(connected, false);
});

test("SEC-08 a pinned request reaches the given address without resolving the name again", async () => {
  const seen: Array<{ host?: string; url?: string }> = [];
  await withServer((request, response) => {
    seen.push({ host: request.headers.host, url: request.url });
    if (request.url === "/moved") {
      response.writeHead(302, { location: "https://elsewhere.example/" }).end();
    } else if (request.url === "/packed") {
      response.writeHead(200, { "content-encoding": "gzip", "content-type": "text/html" }).end(gzipSync("<title>Atelier Rochat</title>"));
    } else {
      response.writeHead(200, { "content-type": "text/html" }).end("bonjour");
    }
  }, async (port) => {
    // Ce nom n'existe dans aucun DNS : seule l'adresse épinglée permet de répondre.
    const base = `http://pinned.otabill.invalid:${port}`;
    const plain = await pinnedGet(new URL(`${base}/page?x=1`), LOOPBACK, OPTIONS, http.request);
    assert.equal(plain.status, 200);
    assert.equal(await text(plain.body), "bonjour");
    assert.deepEqual(seen[0], { host: `pinned.otabill.invalid:${port}`, url: "/page?x=1" });

    const packed = await pinnedGet(new URL(`${base}/packed`), LOOPBACK, OPTIONS, http.request);
    assert.equal(await text(packed.body), "<title>Atelier Rochat</title>");

    // Une redirection est rendue telle quelle : l'appelant vérifie le saut suivant.
    const moved = await pinnedGet(new URL(`${base}/moved`), LOOPBACK, OPTIONS, http.request);
    assert.equal(moved.status, 302);
    assert.equal(moved.headers.location, "https://elsewhere.example/");
    moved.body.destroy();
    assert.equal(seen.length, 3);

    // Si la connexion aboutit ailleurs que sur une adresse vérifiée, la réponse est refusée.
    const elsewhere: Transport = (options, onResponse) => http.request({ ...options, lookup: pinnedLookup(LOOPBACK) }, onResponse);
    await assert.rejects(
      pinnedGet(new URL(`${base}/page`), [{ address: "93.184.216.34", family: 4 }], OPTIONS, elsewhere),
      /not validated/,
    );
  });
});

test("SEC-08 a response that never ends is cut at the deadline", async () => {
  await withServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html" });
    response.write("début");
  }, async (port) => {
    const started = Date.now();
    const slow = await pinnedGet(new URL(`http://slow.otabill.invalid:${port}/`), LOOPBACK, { ...OPTIONS, timeoutMs: 300 }, http.request);
    await assert.rejects(text(slow.body));
    assert.ok(Date.now() - started < 1500, "coupée par le délai");
  });
});
