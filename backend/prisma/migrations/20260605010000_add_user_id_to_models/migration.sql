-- Add userId column to Client, Template, Devis, Facture
-- First add as nullable, backfill from first user, then make NOT NULL

-- Add nullable columns
ALTER TABLE "Client" ADD COLUMN "userId" TEXT;
ALTER TABLE "Template" ADD COLUMN "userId" TEXT;
ALTER TABLE "Devis" ADD COLUMN "userId" TEXT;
ALTER TABLE "Facture" ADD COLUMN "userId" TEXT;

-- Backfill: assign all existing records to the first user
UPDATE "Client" SET "userId" = (SELECT "id" FROM "User" ORDER BY "createdAt" ASC LIMIT 1) WHERE "userId" IS NULL;
UPDATE "Template" SET "userId" = (SELECT "id" FROM "User" ORDER BY "createdAt" ASC LIMIT 1) WHERE "userId" IS NULL;
UPDATE "Devis" SET "userId" = (SELECT "id" FROM "User" ORDER BY "createdAt" ASC LIMIT 1) WHERE "userId" IS NULL;
UPDATE "Facture" SET "userId" = (SELECT "id" FROM "User" ORDER BY "createdAt" ASC LIMIT 1) WHERE "userId" IS NULL;

-- Make NOT NULL
ALTER TABLE "Client" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Template" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Devis" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Facture" ALTER COLUMN "userId" SET NOT NULL;

-- Add foreign keys
ALTER TABLE "Client" ADD CONSTRAINT "Client_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Template" ADD CONSTRAINT "Template_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add indexes
CREATE INDEX "Client_userId_idx" ON "Client"("userId");
CREATE INDEX "Template_userId_idx" ON "Template"("userId");
CREATE INDEX "Devis_userId_idx" ON "Devis"("userId");
CREATE INDEX "Facture_userId_idx" ON "Facture"("userId");
