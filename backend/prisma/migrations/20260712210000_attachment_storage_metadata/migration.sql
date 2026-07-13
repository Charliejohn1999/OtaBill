-- Prépare le déplacement progressif des pièces jointes vers un stockage objet
-- privé sans déplacer ni perdre les blobs existants dans cette migration.
ALTER TABLE "DevisAttachment"
  ADD COLUMN "sha256" TEXT,
  ADD COLUMN "storageBackend" TEXT NOT NULL DEFAULT 'postgres',
  ADD COLUMN "storageKey" TEXT;

UPDATE "DevisAttachment"
SET "storageKey" = 'postgres/legacy/devis/' || "devisId" || '/attachments/' || "id";

ALTER TABLE "DevisAttachment"
  ALTER COLUMN "storageKey" SET NOT NULL,
  ALTER COLUMN "data" DROP NOT NULL;

CREATE UNIQUE INDEX "DevisAttachment_storageKey_key" ON "DevisAttachment"("storageKey");
CREATE INDEX "DevisAttachment_storageBackend_idx" ON "DevisAttachment"("storageBackend");

ALTER TABLE "DevisAttachment"
  ADD CONSTRAINT "DevisAttachment_storage_backend_check"
  CHECK (
    ("storageBackend" = 'postgres' AND "data" IS NOT NULL)
    OR ("storageBackend" <> 'postgres' AND "data" IS NULL)
  ),
  ADD CONSTRAINT "DevisAttachment_sha256_format_check"
  CHECK ("sha256" IS NULL OR "sha256" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "DevisAttachment_size_positive_check"
  CHECK ("size" > 0);

COMMENT ON COLUMN "DevisAttachment"."sha256" IS
  'Nullable only while legacy rows are backfilled by storage:backfill-attachments.';
COMMENT ON COLUMN "DevisAttachment"."storageKey" IS
  'Immutable private object key; never a public or signed URL.';
