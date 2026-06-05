-- Make templateId optional on Devis
ALTER TABLE "Devis" ALTER COLUMN "templateId" DROP NOT NULL;
ALTER TABLE "Devis" DROP CONSTRAINT "Devis_templateId_fkey";
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add payment/legal to Devis
ALTER TABLE "Devis" ADD COLUMN "payment" TEXT;
ALTER TABLE "Devis" ADD COLUMN "legal" TEXT;

-- Add payment/legal to Facture
ALTER TABLE "Facture" ADD COLUMN "payment" TEXT;
ALTER TABLE "Facture" ADD COLUMN "legal" TEXT;

-- Create DevisLine table
CREATE TABLE "DevisLine" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "devisId" TEXT NOT NULL,

    CONSTRAINT "DevisLine_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DevisLine_devisId_idx" ON "DevisLine"("devisId");
ALTER TABLE "DevisLine" ADD CONSTRAINT "DevisLine_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create FactureLine table
CREATE TABLE "FactureLine" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "factureId" TEXT NOT NULL,

    CONSTRAINT "FactureLine_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FactureLine_factureId_idx" ON "FactureLine"("factureId");
ALTER TABLE "FactureLine" ADD CONSTRAINT "FactureLine_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;
