-- Validité du devis (mode + date personnalisée) et unité des prestations.
-- Rétrocompatible : les devis existants prennent le mode par défaut « 1 mois »
-- (identique au comportement implicite précédent : date + 30 jours), et les
-- lignes existantes gardent une unité nulle (rendue « Forfait » sur le PDF).

ALTER TABLE "Devis" ADD COLUMN "validityMode" TEXT NOT NULL DEFAULT 'ONE_MONTH';
ALTER TABLE "Devis" ADD COLUMN "validityDate" TIMESTAMP(3);

-- Le titre (objet) du devis est désormais affiché par défaut.
ALTER TABLE "Devis" ALTER COLUMN "showSubtitle" SET DEFAULT true;

ALTER TABLE "DevisLine" ADD COLUMN "unit" TEXT;
ALTER TABLE "FactureLine" ADD COLUMN "unit" TEXT;
