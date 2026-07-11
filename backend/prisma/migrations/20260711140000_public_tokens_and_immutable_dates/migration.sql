-- Point 4 : tokens publics multiples et non destructifs (une facture immuable
-- peut avoir plusieurs liens actifs pointant vers le même artefact).
CREATE TABLE "PublicDocumentToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "devisId" TEXT,
    "factureId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    CONSTRAINT "PublicDocumentToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PublicDocumentToken_tokenHash_key" ON "PublicDocumentToken"("tokenHash");
CREATE INDEX "PublicDocumentToken_devisId_idx" ON "PublicDocumentToken"("devisId");
CREATE INDEX "PublicDocumentToken_factureId_idx" ON "PublicDocumentToken"("factureId");
ALTER TABLE "PublicDocumentToken" ADD CONSTRAINT "PublicDocumentToken_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicDocumentToken" ADD CONSTRAINT "PublicDocumentToken_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill des hash existants en tokens (préserve les liens déjà émis).
INSERT INTO "PublicDocumentToken" ("id", "tokenHash", "docType", "devisId", "createdAt")
  SELECT gen_random_uuid()::text, "publicTokenHash", 'devis', "id", "createdAt"
  FROM "Devis" WHERE "publicTokenHash" IS NOT NULL;
INSERT INTO "PublicDocumentToken" ("id", "tokenHash", "docType", "factureId", "createdAt")
  SELECT gen_random_uuid()::text, "publicTokenHash", 'facture', "id", "createdAt"
  FROM "Facture" WHERE "publicTokenHash" IS NOT NULL;

-- Suppression des colonnes à rotation destructive.
DROP INDEX IF EXISTS "Devis_publicTokenHash_key";
ALTER TABLE "Devis" DROP COLUMN "publicTokenHash";
DROP INDEX IF EXISTS "Facture_publicTokenHash_key";
ALTER TABLE "Facture" DROP COLUMN "publicTokenHash";

-- Point 5 : la date métier (issueDate) et l'échéance (dueMode/dueDays/dueDate)
-- sont du contenu légal du document émis -> figées après émission, au même titre
-- que la date d'affichage. Le suivi de paiement (status, paidAt, paymentMethod)
-- reste modifiable.
CREATE OR REPLACE FUNCTION facture_immutability_guard() RETURNS trigger AS $$
BEGIN
  IF OLD."issuedAt" IS NOT NULL AND (
    NEW."amountCts" IS DISTINCT FROM OLD."amountCts" OR
    NEW."clientId" IS DISTINCT FROM OLD."clientId" OR
    NEW."number" IS DISTINCT FROM OLD."number" OR
    NEW."date" IS DISTINCT FROM OLD."date" OR
    NEW."issueDate" IS DISTINCT FROM OLD."issueDate" OR
    NEW."dueMode" IS DISTINCT FROM OLD."dueMode" OR
    NEW."dueDays" IS DISTINCT FROM OLD."dueDays" OR
    NEW."dueDate" IS DISTINCT FROM OLD."dueDate" OR
    NEW."payment" IS DISTINCT FROM OLD."payment" OR
    NEW."legal" IS DISTINCT FROM OLD."legal" OR
    NEW."subtitle" IS DISTINCT FROM OLD."subtitle" OR
    NEW."showSubtitle" IS DISTINCT FROM OLD."showSubtitle" OR
    NEW."pdfSettings"::text IS DISTINCT FROM OLD."pdfSettings"::text OR
    NEW."devisId" IS DISTINCT FROM OLD."devisId" OR
    NEW."kind" IS DISTINCT FROM OLD."kind" OR
    NEW."relatedFactureId" IS DISTINCT FROM OLD."relatedFactureId" OR
    NEW."snapshot"::text IS DISTINCT FROM OLD."snapshot"::text OR
    NEW."issuedAt" IS DISTINCT FROM OLD."issuedAt" OR
    NEW."userId" IS DISTINCT FROM OLD."userId"
  ) THEN
    RAISE EXCEPTION 'Facture émise : contenu inaltérable. Corriger par un avoir.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
