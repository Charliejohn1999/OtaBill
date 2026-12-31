-- Audit de décembre 2026, SEC-04 : un client marqué « particulier » n'est
-- jamais cherché sur le web (site, logo, moteur de recherche).
-- Les fiches existantes restent des entreprises tant que l'utilisateur ne
-- les marque pas.
ALTER TABLE "Client" ADD COLUMN "isIndividual" BOOLEAN NOT NULL DEFAULT false;
