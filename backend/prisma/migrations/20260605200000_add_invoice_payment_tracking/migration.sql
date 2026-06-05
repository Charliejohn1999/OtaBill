ALTER TABLE "Facture" ADD COLUMN "dueDate" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "paidAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "paymentMethod" TEXT;

CREATE INDEX "Facture_dueDate_idx" ON "Facture"("dueDate");
