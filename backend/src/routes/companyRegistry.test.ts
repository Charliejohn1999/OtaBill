import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { makeCompanyRegistryRoutes } from "./companyRegistry.js";
import type { CompanyCountry, CompanySearchResult } from "../services/companyRegistry.js";

type MockService = {
  searchCalls: Array<{ country: CompanyCountry; query: string; limit: number }>;
  getCalls: Array<{ country: CompanyCountry; externalId: string }>;
  search(country: CompanyCountry, query: string, limit: number): Promise<CompanySearchResult[]>;
  get(country: CompanyCountry, externalId: string): Promise<CompanySearchResult | null>;
};

const company: CompanySearchResult = {
  externalId: "55210055400013",
  country: "FR",
  legalName: "PEUGEOT SA",
  registryNumber: "552100554",
  establishmentNumber: "55210055400013",
  status: "ACTIVE",
  source: "FR_COMPANY_DIRECTORY",
};

function createMockService(): MockService {
  return {
    searchCalls: [],
    getCalls: [],
    async search(country, query, limit) {
      this.searchCalls.push({ country, query, limit });
      return [company];
    },
    async get(country, externalId) {
      this.getCalls.push({ country, externalId });
      return { ...company, country };
    },
  };
}

async function buildApp(service: MockService, userId = "user-a") {
  const app = Fastify({ logger: false });
  app.addHook("onRequest", async (request) => {
    request.user = { userId };
  });
  await app.register(makeCompanyRegistryRoutes(service), { prefix: "/api/company-registry" });
  return app;
}

test("company registry search validates and delegates to the service", async () => {
  const service = createMockService();
  const app = await buildApp(service);
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/api/company-registry/search?country=FR&q=peugeot" });

    assert.equal(response.statusCode, 200);
    assert.equal(response.json().results[0].legalName, "PEUGEOT SA");
    assert.deepEqual(service.searchCalls[0], { country: "FR", query: "peugeot", limit: 8 });
  } finally {
    await app.close();
  }
});

test("company registry search rejects short queries", async () => {
  const service = createMockService();
  const app = await buildApp(service);
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/api/company-registry/search?country=FR&q=a" });

    assert.equal(response.statusCode, 400);
    assert.equal(service.searchCalls.length, 0);
  } finally {
    await app.close();
  }
});

test("company registry detail validates and delegates to the service", async () => {
  const service = createMockService();
  const app = await buildApp(service);
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/api/company-registry/FR/55210055400013" });

    assert.equal(response.statusCode, 200);
    assert.equal(response.json().externalId, "55210055400013");
    assert.deepEqual(service.getCalls[0], { country: "FR", externalId: "55210055400013" });
  } finally {
    await app.close();
  }
});
