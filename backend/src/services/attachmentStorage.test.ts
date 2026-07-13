import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  AttachmentIntegrityError,
  AttachmentQuotaError,
  AttachmentValidationError,
  PostgresAttachmentStorage,
  validateAttachmentUpload,
} from "./attachmentStorage.js";

const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function png(filename = "preuve.png") {
  return validateAttachmentUpload({ filename, mimeType: "image/png", data: PNG_BASE64, maxBytes: 1024 });
}

test("validates magic bytes, canonical MIME, extension, sanitized name and SHA-256", () => {
  const attachment = png("../../preuve.png");
  assert.equal(attachment.filename, "preuve.png");
  assert.equal(attachment.mimeType, "image/png");
  assert.equal(attachment.size, Buffer.from(PNG_BASE64, "base64").length);
  assert.equal(attachment.sha256, createHash("sha256").update(attachment.bytes).digest("hex"));
});

test("rejects MIME spoofing, extension mismatch and malformed base64", () => {
  assert.throws(
    () => validateAttachmentUpload({ filename: "preuve.pdf", mimeType: "application/pdf", data: PNG_BASE64, maxBytes: 1024 }),
    AttachmentValidationError,
  );
  assert.throws(
    () => validateAttachmentUpload({ filename: "preuve.jpg", mimeType: "image/png", data: PNG_BASE64, maxBytes: 1024 }),
    /extension/i,
  );
  assert.throws(
    () => validateAttachmentUpload({ filename: "preuve.png", mimeType: "image/png", data: "not-base64!", maxBytes: 1024 }),
    /base64/i,
  );
});

test("rejects a file above the decoded-byte limit", () => {
  assert.throws(
    () => validateAttachmentUpload({ filename: "preuve.png", mimeType: "image/png", data: PNG_BASE64, maxBytes: 8 }),
    (error: unknown) => error instanceof AttachmentValidationError && error.statusCode === 413,
  );
});

test("read verifies backend, size and SHA-256 before returning bytes", () => {
  const storage = new PostgresAttachmentStorage();
  const bytes = Buffer.from("safe");
  const record = {
    id: "a1",
    filename: "proof.pdf",
    mimeType: "application/pdf",
    size: bytes.length,
    data: new Uint8Array(bytes),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    storageBackend: "postgres",
    storageKey: "private/a1",
    createdAt: new Date(),
  };
  assert.deepEqual(storage.read(record), bytes);
  assert.throws(() => storage.read({ ...record, sha256: "0".repeat(64) }), AttachmentIntegrityError);
  assert.throws(() => storage.read({ ...record, size: bytes.length + 1 }), AttachmentIntegrityError);
  assert.throws(() => storage.read({ ...record, storageBackend: "r2", data: null }), AttachmentIntegrityError);
});

function quotaPrisma(options: { tenantCount?: number; tenantBytes?: number; devisCount?: number }) {
  let created: any = null;
  const tx = {
    $executeRaw: async () => 1,
    devis: { findFirst: async () => ({ id: "d1" }) },
    devisAttachment: {
      aggregate: async () => ({
        _count: { _all: options.tenantCount || 0 },
        _sum: { size: options.tenantBytes || 0 },
      }),
      count: async () => options.devisCount || 0,
      create: async (args: any) => {
        created = args.data;
        return { id: "a1", ...args.data, createdAt: new Date() };
      },
    },
  };
  return {
    get created() { return created; },
    $transaction: async (callback: (transaction: any) => Promise<unknown>) => callback(tx),
  };
}

const quotas = { maxFilesPerDevis: 2, maxFilesPerTenant: 3, maxBytesPerTenant: 1000 };

test("put serializes quota accounting and writes a private immutable key", async () => {
  const prisma = quotaPrisma({ tenantCount: 1, tenantBytes: 100, devisCount: 1 });
  const result = await new PostgresAttachmentStorage().putForDevis(prisma, {
    userId: "u1", devisId: "d1", attachment: png(), quotas,
  });
  assert.equal((result as any).sha256, png().sha256);
  assert.match(prisma.created.storageKey, /^tenants\/u1\/devis\/d1\/attachments\/[0-9a-f-]+-[0-9a-f]{64}$/);
  assert.equal(prisma.created.storageBackend, "postgres");
});

test("put rejects per-document count, tenant count and tenant-byte overages", async () => {
  const storage = new PostgresAttachmentStorage();
  for (const usage of [
    { devisCount: 2 },
    { tenantCount: 3 },
    { tenantBytes: 950 },
  ]) {
    await assert.rejects(
      storage.putForDevis(quotaPrisma(usage), { userId: "u1", devisId: "d1", attachment: png(), quotas }),
      AttachmentQuotaError,
    );
  }
});
