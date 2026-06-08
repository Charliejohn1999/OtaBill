-- Add subtitle fields to Devis
ALTER TABLE "Devis" ADD COLUMN "subtitle" TEXT;
ALTER TABLE "Devis" ADD COLUMN "showSubtitle" BOOLEAN NOT NULL DEFAULT false;

-- Add subtitle fields to Facture
ALTER TABLE "Facture" ADD COLUMN "subtitle" TEXT;
ALTER TABLE "Facture" ADD COLUMN "showSubtitle" BOOLEAN NOT NULL DEFAULT false;

-- Update DocumentSettings default theme and migrate existing values
ALTER TABLE "DocumentSettings" ALTER COLUMN "pdfTheme" SET DEFAULT 'default';
UPDATE "DocumentSettings" SET "pdfTheme" = 'default' WHERE "pdfTheme" NOT IN ('default', 'epure');
