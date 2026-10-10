ALTER TABLE "Facture" ADD COLUMN "paidAmountCts" INTEGER;
-- Preserve historical recorded full payments: do not infer a refund from a credit.
UPDATE "Facture" SET "paidAmountCts" = "amountCts" WHERE kind = 'INVOICE' AND "paidAt" IS NOT NULL;
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_paidAmountCts_nonnegative" CHECK ("paidAmountCts" IS NULL OR "paidAmountCts" >= 0);
