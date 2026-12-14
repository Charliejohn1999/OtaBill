-- Logos de clients : site web renseigné sur la fiche et domaine où le logo a été trouvé.
ALTER TABLE "Client" ADD COLUMN "website" TEXT;
ALTER TABLE "Client" ADD COLUMN "logoDomain" TEXT;
-- Les recherches sans résultat faites avec l'ancienne méthode (email seul) sont à refaire.
UPDATE "Client" SET "logoSource" = NULL, "logoUpdatedAt" = NULL WHERE "logoSource" = 'none';
