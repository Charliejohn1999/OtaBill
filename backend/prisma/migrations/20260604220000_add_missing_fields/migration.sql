-- AlterTable
ALTER TABLE "Client" ADD COLUMN "type" TEXT,
ADD COLUMN "color" TEXT;

-- AlterTable
ALTER TABLE "Template" ADD COLUMN "icon" TEXT,
ADD COLUMN "tag" TEXT,
ADD COLUMN "payment" TEXT,
ADD COLUMN "legal" TEXT,
ADD COLUMN "custom" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Devis" ADD COLUMN "date" TEXT,
ADD COLUMN "selectedOptions" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "Facture" ADD COLUMN "date" TEXT,
ADD COLUMN "due" TEXT;
