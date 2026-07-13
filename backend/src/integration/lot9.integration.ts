import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { checkDatabaseReadiness } from "../services/readiness.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
let app: FastifyInstance | null = null;

before(async () => {
  if (!enabled) return;
  await prisma.$connect();
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  await app?.close();
  await prisma.$disconnect();
});

test("readiness verifies the real database and the complete migration history", { skip: !enabled }, async () => {
  const readiness = await checkDatabaseReadiness(prisma);
  assert.equal(readiness.database, "ok");
  assert.equal(readiness.migrations, "ok");
  assert.equal(readiness.expectedMigrations, readiness.appliedMigrations);
  assert.deepEqual(readiness.missingMigrations, []);
  assert.deepEqual(readiness.failedMigrations, []);
});

test("Prometheus metrics use route templates and never echo query values", { skip: !enabled }, async () => {
  const secret = "private-document-token-that-must-not-leak";
  await app!.inject({ method: "GET", url: `/health?token=${secret}` });
  const response = await app!.inject({ method: "GET", url: "/metrics" });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /otabill_http_requests_total/);
  assert.match(response.body, /route="\/health"/);
  assert.doesNotMatch(response.body, new RegExp(secret));
});
