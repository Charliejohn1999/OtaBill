-- Échéance structurée des factures : mode (« à réception », délai en jours,
-- personnalisée) et délai. dueDate reste la date matérialisée dérivée.
-- Colonnes nullable : les factures existantes conservent leur dueDate manuel.
ALTER TABLE "Facture" ADD COLUMN "dueMode" TEXT;
ALTER TABLE "Facture" ADD COLUMN "dueDays" INTEGER;
