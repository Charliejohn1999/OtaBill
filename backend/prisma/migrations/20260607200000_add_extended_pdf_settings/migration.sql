-- AlterTable
ALTER TABLE "DocumentSettings" ADD COLUMN "secondaryColor" TEXT NOT NULL DEFAULT '#6E6A63';
ALTER TABLE "DocumentSettings" ADD COLUMN "decorationStyle" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "DocumentSettings" ADD COLUMN "showDecorations" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showCompanyInfo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showClientInfo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showNotes" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showPaymentTerms" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showLegalMentions" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showSignature" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "logoImage" TEXT;
ALTER TABLE "DocumentSettings" ADD COLUMN "footerLogos" TEXT;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnNumber" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnDesignation" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnUnit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnQuantity" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnUnitPrice" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnAmountHT" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DocumentSettings" ADD COLUMN "showColumnAmountTTC" BOOLEAN NOT NULL DEFAULT false;
