import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const verifyOnly = process.argv.includes("--verify");
const PAGE_SIZE = 100;

type AttachmentRow = {
  id: string;
  size: number;
  data: Uint8Array | null;
  sha256: string | null;
  storageBackend: string;
};

function digest(data: Uint8Array) {
  return createHash("sha256").update(data).digest("hex");
}

async function main() {
  let cursor: string | undefined;
  let checked = 0;
  let backfilled = 0;
  let failures = 0;

  while (true) {
    const rows: AttachmentRow[] = await prisma.devisAttachment.findMany({
      where: { storageBackend: "postgres" },
      orderBy: { id: "asc" },
      take: PAGE_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, size: true, data: true, sha256: true, storageBackend: true },
    });
    if (rows.length === 0) break;

    for (const row of rows) {
      checked += 1;
      if (!row.data) {
        failures += 1;
        console.error(`[storage] ${row.id}: bytes PostgreSQL absents`);
        continue;
      }
      const actualSize = row.data.length;
      const actualHash = digest(row.data);

      if (verifyOnly) {
        if (row.size !== actualSize || row.sha256 !== actualHash) {
          failures += 1;
          console.error(`[storage] ${row.id}: métadonnées ou hash invalides`);
        }
        continue;
      }

      if (row.size !== actualSize || row.sha256 !== actualHash) {
        await prisma.devisAttachment.update({
          where: { id: row.id },
          data: { size: actualSize, sha256: actualHash },
        });
        backfilled += 1;
      }
    }

    cursor = rows.at(-1)!.id;
  }

  console.log(`[storage] checked=${checked} backfilled=${backfilled} failures=${failures} mode=${verifyOnly ? "verify" : "backfill"}`);
  if (failures > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("[storage] maintenance failed", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
