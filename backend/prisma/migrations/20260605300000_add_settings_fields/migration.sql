-- AlterTable
ALTER TABLE "User" ADD COLUMN "postalCode" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "country" TEXT,
ADD COLUMN "vatNumber" TEXT,
ADD COLUMN "siret" TEXT,
ADD COLUMN "paymentTerms" TEXT,
ADD COLUMN "legalMentions" TEXT,
ADD COLUMN "defaultCurrency" TEXT DEFAULT 'EUR';
