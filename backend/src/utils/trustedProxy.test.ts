import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { isInternalAddress, trustInternalProxyHop } from "./trustedProxy.js";

test("isInternalAddress reconnaît la boucle locale et les plages privées", () => {
  for (const address of ["127.0.0.1", "10.4.5.6", "172.16.0.1", "172.31.255.254", "192.168.1.10", "::1", "fd00::1", "fc12:3456::1", "::ffff:172.18.0.3"]) {
    assert.equal(isInternalAddress(address), true, address);
  }
  for (const address of ["8.8.8.8", "172.32.0.1", "172.15.0.1", "193.168.1.1", "2606:4700::1", "::ffff:8.8.8.8", "", "not-an-ip", "10.0.0", null, undefined]) {
    assert.equal(isInternalAddress(address as string), false, String(address));
  }
});

test("seul le premier saut interne est cru", () => {
  assert.equal(trustInternalProxyHop("172.18.0.3", 0), true);
  assert.equal(trustInternalProxyHop("172.18.0.3", 1), false);
  assert.equal(trustInternalProxyHop("8.8.8.8", 0), false);
});

async function ipSeenBy(remoteAddress: string, forwardedFor?: string) {
  const app = Fastify({ logger: false, trustProxy: trustInternalProxyHop });
  app.get("/ip", async (request) => ({ ip: request.ip }));
  try {
    const response = await app.inject({
      method: "GET", url: "/ip", remoteAddress,
      headers: forwardedFor ? { "x-forwarded-for": forwardedFor } : {},
    });
    return response.json().ip as string;
  } finally {
    await app.close();
  }
}

test("request.ip est l'adresse posée par le proxy interne, jamais celle écrite par le visiteur", async () => {
  // Nginx remplace X-Forwarded-For par une seule adresse.
  assert.equal(await ipSeenBy("172.18.0.3", "203.0.113.7"), "203.0.113.7");
  // Même si une chaîne arrivait, seule la dernière entrée (celle du proxy) compte.
  assert.equal(await ipSeenBy("172.18.0.3", "1.2.3.4, 203.0.113.7"), "203.0.113.7");
  assert.equal(await ipSeenBy("172.18.0.3", "1.2.3.4, 10.0.0.9, 203.0.113.7"), "203.0.113.7");
  // Sans en-tête : l'adresse de la connexion.
  assert.equal(await ipSeenBy("172.18.0.3"), "172.18.0.3");
});

test("un appel direct depuis Internet ne peut pas se donner une autre adresse", async () => {
  assert.equal(await ipSeenBy("198.51.100.20", "8.8.8.8"), "198.51.100.20");
  assert.equal(await ipSeenBy("198.51.100.20", "8.8.8.8, 127.0.0.1"), "198.51.100.20");
});
