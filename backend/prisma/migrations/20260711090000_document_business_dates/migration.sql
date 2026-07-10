-- Date métier typée (issueDate) : source de vérité des calculs de validité et
-- d'échéance, distincte de createdAt. Backfill des anciennes lignes sur
-- createdAt (repli documenté : la date métier exacte n'est pas récupérable pour
-- l'historique). Compteurs de consultation (hors journal métier).
ALTER TABLE "Devis" ADD COLUMN "issueDate" TIMESTAMP(3);
ALTER TABLE "Devis" ADD COLUMN "firstViewedAt" TIMESTAMP(3);
ALTER TABLE "Devis" ADD COLUMN "lastViewedAt" TIMESTAMP(3);
ALTER TABLE "Devis" ADD COLUMN "viewCount" INTEGER NOT NULL DEFAULT 0;
UPDATE "Devis" SET "issueDate" = "createdAt" WHERE "issueDate" IS NULL;

ALTER TABLE "Facture" ADD COLUMN "issueDate" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "firstViewedAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "lastViewedAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "viewCount" INTEGER NOT NULL DEFAULT 0;
UPDATE "Facture" SET "issueDate" = "createdAt" WHERE "issueDate" IS NULL;
