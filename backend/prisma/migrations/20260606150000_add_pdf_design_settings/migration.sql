ALTER TABLE "DocumentSettings" ADD COLUMN "pdfTheme" TEXT NOT NULL DEFAULT 'modern';
ALTER TABLE "DocumentSettings" ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#5B57E0';
ALTER TABLE "DocumentSettings" ADD COLUMN "pdfTypography" TEXT NOT NULL DEFAULT 'sans';
ALTER TABLE "DocumentSettings" ADD COLUMN "pdfMargin" TEXT NOT NULL DEFAULT 'comfortable';
ALTER TABLE "DocumentSettings" ADD COLUMN "tableStyle" TEXT NOT NULL DEFAULT 'striped';
ALTER TABLE "DocumentSettings" ADD COLUMN "footerStyle" TEXT NOT NULL DEFAULT 'discreet';
ALTER TABLE "DocumentSettings" ADD COLUMN "showLogo" BOOLEAN NOT NULL DEFAULT true;
