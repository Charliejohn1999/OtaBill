-- Remédiation lot 3 : outbox email idempotente, corrélation provider et liens
-- publics versionnés. Les hashes historiques sont conservés et migrés.

ALTER TABLE "EmailMessage"
  ADD COLUMN "provider" TEXT,
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "payloadHash" TEXT,
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastAttemptAt" TIMESTAMP(3),
  ADD COLUMN "publicAccessId" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3);

UPDATE "EmailMessage"
SET
  -- Un provider legacy distinct par ligne rend la future unicité sûre même si
  -- l'historique contient des providerId dupliqués ou d'origine inconnue.
  "provider" = 'legacy:' || "id",
  "idempotencyKey" = 'legacy:' || "id",
  "payloadHash" = 'legacy:' || "id",
  "attempts" = CASE WHEN "status" IN ('sent', 'failed') THEN 1 ELSE 0 END,
  "lastAttemptAt" = CASE WHEN "status" IN ('sent', 'failed') THEN "createdAt" ELSE NULL END,
  "updatedAt" = "createdAt";

ALTER TABLE "EmailMessage"
  ALTER COLUMN "provider" SET NOT NULL,
  ALTER COLUMN "idempotencyKey" SET NOT NULL,
  ALTER COLUMN "payloadHash" SET NOT NULL,
  ALTER COLUMN "updatedAt" SET NOT NULL;

CREATE TABLE "PublicDocumentAccess" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "docType" TEXT NOT NULL,
  "devisId" TEXT,
  "factureId" TEXT,
  "expiresAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PublicDocumentAccess_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PublicDocumentAccess_exactly_one_document_check" CHECK (
    (("devisId" IS NOT NULL)::integer + ("factureId" IS NOT NULL)::integer) = 1
  )
);

-- Conserve les liens déjà distribués avant le lot 3.
INSERT INTO "PublicDocumentAccess" ("id", "tokenHash", "userId", "docType", "devisId", "createdAt")
SELECT 'legacy-devis-' || "id", "publicTokenHash", "userId", 'devis', "id", "createdAt"
FROM "Devis" WHERE "publicTokenHash" IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "PublicDocumentAccess" ("id", "tokenHash", "userId", "docType", "factureId", "createdAt")
SELECT 'legacy-facture-' || "id", "publicTokenHash", "userId", 'facture', "id", "createdAt"
FROM "Facture" WHERE "publicTokenHash" IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE UNIQUE INDEX "EmailMessage_userId_idempotencyKey_key" ON "EmailMessage"("userId", "idempotencyKey");
CREATE UNIQUE INDEX "EmailMessage_provider_providerId_key" ON "EmailMessage"("provider", "providerId");
CREATE UNIQUE INDEX "EmailMessage_publicAccessId_key" ON "EmailMessage"("publicAccessId");
CREATE UNIQUE INDEX "PublicDocumentAccess_tokenHash_key" ON "PublicDocumentAccess"("tokenHash");
CREATE INDEX "PublicDocumentAccess_devisId_idx" ON "PublicDocumentAccess"("devisId");
CREATE INDEX "PublicDocumentAccess_factureId_idx" ON "PublicDocumentAccess"("factureId");
CREATE INDEX "PublicDocumentAccess_userId_createdAt_idx" ON "PublicDocumentAccess"("userId", "createdAt");

ALTER TABLE "PublicDocumentAccess" ADD CONSTRAINT "PublicDocumentAccess_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicDocumentAccess" ADD CONSTRAINT "PublicDocumentAccess_devisId_fkey"
  FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicDocumentAccess" ADD CONSTRAINT "PublicDocumentAccess_factureId_fkey"
  FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_publicAccessId_fkey"
  FOREIGN KEY ("publicAccessId") REFERENCES "PublicDocumentAccess"("id") ON DELETE SET NULL ON UPDATE CASCADE;
