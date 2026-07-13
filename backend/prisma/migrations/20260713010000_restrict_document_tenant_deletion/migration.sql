-- Une suppression de User ne doit jamais effacer en cascade devis, factures,
-- avoirs et artefacts associés. Le compte est suspendu pendant la rétention ;
-- toute purge définitive exige une opération explicite et contrôlée.
BEGIN;

ALTER TABLE "Devis" DROP CONSTRAINT "Devis_userId_fkey";
ALTER TABLE "Devis"
  ADD CONSTRAINT "Devis_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Facture" DROP CONSTRAINT "Facture_userId_fkey";
ALTER TABLE "Facture"
  ADD CONSTRAINT "Facture_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
