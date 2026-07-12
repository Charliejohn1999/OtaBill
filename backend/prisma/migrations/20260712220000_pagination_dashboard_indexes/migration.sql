-- Stable cursor pagination and dashboard aggregates are always tenant scoped.
CREATE INDEX "Client_userId_createdAt_id_idx"
  ON "Client"("userId", "createdAt", "id");

CREATE INDEX "Devis_userId_createdAt_id_idx"
  ON "Devis"("userId", "createdAt", "id");
CREATE INDEX "Devis_userId_status_idx"
  ON "Devis"("userId", "status");

CREATE INDEX "Facture_userId_createdAt_id_idx"
  ON "Facture"("userId", "createdAt", "id");
CREATE INDEX "Facture_userId_status_paidAt_idx"
  ON "Facture"("userId", "status", "paidAt");
