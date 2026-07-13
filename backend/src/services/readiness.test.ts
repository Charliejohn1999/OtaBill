import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkDatabaseReadiness } from "./readiness.js";

test("readiness proves every filesystem migration is finished", async () => {
  const directory = await mkdtemp(join(tmpdir(), "otabill-migrations-"));
  await mkdir(join(directory, "001_init"));
  await mkdir(join(directory, "002_safe"));
  const queries: string[] = [];
  const prisma = { $queryRawUnsafe: async (query: string) => {
    queries.push(query);
    return query === "SELECT 1" ? [{ ok: 1 }] : [
      { migration_name: "001_init", finished_at: new Date(), rolled_back_at: null },
      { migration_name: "002_safe", finished_at: new Date(), rolled_back_at: null },
    ];
  } };
  try {
    const result = await checkDatabaseReadiness(prisma, directory);
    assert.equal(result.database, "ok");
    assert.equal(result.migrations, "ok");
    assert.equal(result.appliedMigrations, 2);
    assert.deepEqual(result.missingMigrations, []);
    assert.equal(queries.length, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("readiness is red when a migration is missing or unfinished", async () => {
  const directory = await mkdtemp(join(tmpdir(), "otabill-migrations-"));
  await mkdir(join(directory, "001_init"));
  await mkdir(join(directory, "002_missing"));
  const prisma = { $queryRawUnsafe: async (query: string) => query === "SELECT 1" ? [] : [
    { migration_name: "001_init", finished_at: null, rolled_back_at: null },
  ] };
  try {
    const result = await checkDatabaseReadiness(prisma, directory);
    assert.equal(result.database, "ok");
    assert.equal(result.migrations, "error");
    assert.deepEqual(result.missingMigrations, ["001_init", "002_missing"]);
    assert.deepEqual(result.failedMigrations, ["001_init"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
