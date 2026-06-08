DROP INDEX IF EXISTS "Devis_number_key";
DROP INDEX IF EXISTS "Facture_number_key";

CREATE UNIQUE INDEX "Devis_userId_number_key" ON "Devis"("userId", "number");
CREATE UNIQUE INDEX "Facture_userId_number_key" ON "Facture"("userId", "number");
