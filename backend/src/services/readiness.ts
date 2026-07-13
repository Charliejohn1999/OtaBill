import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

type MigrationRow = { migration_name: string; finished_at: Date | null; rolled_back_at: Date | null };
type ReadinessPrisma = {
  $queryRawUnsafe(query: string): Promise<unknown>;
};

export type DatabaseReadiness = {
  database: "ok" | "error";
  migrations: "ok" | "error";
  expectedMigrations: number;
  appliedMigrations: number;
  missingMigrations: string[];
  failedMigrations: string[];
};

export async function expectedMigrationNames(
  migrationsDirectory = fileURLToPath(new URL("../../prisma/migrations", import.meta.url)),
) {
  return (await readdir(migrationsDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export async function checkDatabaseReadiness(
  prisma: ReadinessPrisma,
  migrationsDirectory?: string,
): Promise<DatabaseReadiness> {
  let expected: string[] = [];
  try {
    expected = await expectedMigrationNames(migrationsDirectory);
    await prisma.$queryRawUnsafe("SELECT 1");
  } catch {
    return {
      database: "error", migrations: "error", expectedMigrations: expected.length,
      appliedMigrations: 0, missingMigrations: expected, failedMigrations: [],
    };
  }

  try {
    const rows = await prisma.$queryRawUnsafe(
      'SELECT "migration_name", "finished_at", "rolled_back_at" FROM "_prisma_migrations"',
    ) as MigrationRow[];
    const applied = new Set(rows.filter((row) => row.finished_at && !row.rolled_back_at).map((row) => row.migration_name));
    const failed = rows.filter((row) => !row.finished_at && !row.rolled_back_at).map((row) => row.migration_name).sort();
    const missing = expected.filter((name) => !applied.has(name));
    return {
      database: "ok",
      migrations: missing.length === 0 && failed.length === 0 ? "ok" : "error",
      expectedMigrations: expected.length,
      appliedMigrations: applied.size,
      missingMigrations: missing,
      failedMigrations: failed,
    };
  } catch {
    return {
      database: "ok", migrations: "error", expectedMigrations: expected.length,
      appliedMigrations: 0, missingMigrations: expected, failedMigrations: ["migration-history-unavailable"],
    };
  }
}
