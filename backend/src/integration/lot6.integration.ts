import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import {
  AttachmentQuotaError,
  PostgresAttachmentStorage,
  validateAttachmentUpload,
} from "../services/attachmentStorage.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID();
const createdUsers: string[] = [];

before(async () => {
  if (enabled) await prisma.$connect();
});

after(async () => {
  if (enabled) {
    await deleteIntegrationTenants(prisma, createdUsers);
    await prisma.$disconnect();
  }
});

async function tenant(suffix: string) {
  const user = await prisma.user.create({
    data: {
      email: `lot6-${suffix}-${runId}@example.test`,
      passwordHash: "not-used",
      name: `Lot 6 ${suffix}`,
      initials: suffix.slice(0, 2).toUpperCase(),
      emailVerified: true,
    },
  });
  createdUsers.push(user.id);
  const client = await prisma.client.create({ data: { userId: user.id, name: `Client ${suffix}` } });
  const devis = await prisma.devis.create({
    data: {
      userId: user.id,
      clientId: client.id,
      number: `D-LOT6-${suffix}-${runId.slice(0, 8)}`,
      status: "DRAFT",
      amountCts: 0,
    },
  });
  return { user, devis };
}

test("concurrent attachment reservations cannot cross a real tenant quota", { skip: !enabled }, async () => {
  const a = await tenant("A");
  const b = await tenant("B");
  const storage = new PostgresAttachmentStorage();
  const attachment = validateAttachmentUpload({
    filename: "preuve.png",
    mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    maxBytes: 1024,
  });
  const quotas = { maxFilesPerDevis: 1, maxFilesPerTenant: 1, maxBytesPerTenant: 1024 };

  const attempts = await Promise.allSettled([
    storage.putForDevis(prisma, { userId: a.user.id, devisId: a.devis.id, attachment, quotas }),
    storage.putForDevis(prisma, { userId: a.user.id, devisId: a.devis.id, attachment, quotas }),
  ]);
  assert.equal(attempts.filter((result) => result.status === "fulfilled").length, 1);
  const rejected = attempts.find((result) => result.status === "rejected") as PromiseRejectedResult;
  assert.ok(rejected.reason instanceof AttachmentQuotaError);

  const storedA = await prisma.devisAttachment.findMany({ where: { devisId: a.devis.id } });
  assert.equal(storedA.length, 1);
  assert.equal(storedA[0].sha256, attachment.sha256);
  assert.match(storedA[0].storageKey, new RegExp(`^tenants/${a.user.id}/devis/${a.devis.id}/attachments/`));
  assert.deepEqual(storage.read(storedA[0]), attachment.bytes);

  // Le verrou et les quotas sont isolés par tenant : B conserve son propre quota.
  await storage.putForDevis(prisma, { userId: b.user.id, devisId: b.devis.id, attachment, quotas });
  assert.equal(await prisma.devisAttachment.count({ where: { devisId: b.devis.id } }), 1);
});
