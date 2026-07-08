-- Refactor domaine : statuts en enum, montants en centimes entiers,
-- TVA par ligne (nullable), pays de facturation, taux de TVA versionnés.
-- Cette migration transforme les données existantes (prod incluse) :
-- chaque étape ajoute la nouvelle colonne, convertit, verrouille, puis
-- supprime l'ancienne.

-- CreateEnum
CREATE TYPE "Country" AS ENUM ('CH', 'FR');
CREATE TYPE "DocStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REFUSED', 'PAID', 'OVERDUE', 'CANCELLED');

-- User : pays de facturation + régime TVA (pilotent le Country Pack)
ALTER TABLE "User" ADD COLUMN "countryCode" "Country" NOT NULL DEFAULT 'CH';
ALTER TABLE "User" ADD COLUMN "vatRegime" TEXT NOT NULL DEFAULT 'FRANCHISE';

-- ===================== Devis : statut → enum =====================
ALTER TABLE "Devis" ADD COLUMN "statusEnum" "DocStatus";
UPDATE "Devis" SET "statusEnum" = (CASE lower(trim("status"))
  WHEN 'brouillon' THEN 'DRAFT'
  WHEN 'draft' THEN 'DRAFT'
  WHEN 'envoyé' THEN 'SENT'
  WHEN 'envoyée' THEN 'SENT'
  WHEN 'envoye' THEN 'SENT'
  WHEN 'envoyee' THEN 'SENT'
  WHEN 'sent' THEN 'SENT'
  WHEN 'accepté' THEN 'ACCEPTED'
  WHEN 'accepte' THEN 'ACCEPTED'
  WHEN 'accepted' THEN 'ACCEPTED'
  WHEN 'refusé' THEN 'REFUSED'
  WHEN 'refuse' THEN 'REFUSED'
  WHEN 'refused' THEN 'REFUSED'
  WHEN 'annulé' THEN 'CANCELLED'
  WHEN 'annule' THEN 'CANCELLED'
  ELSE 'DRAFT'
END)::"DocStatus";
ALTER TABLE "Devis" ALTER COLUMN "statusEnum" SET NOT NULL;
ALTER TABLE "Devis" ALTER COLUMN "statusEnum" SET DEFAULT 'DRAFT';
ALTER TABLE "Devis" DROP COLUMN "status";
ALTER TABLE "Devis" RENAME COLUMN "statusEnum" TO "status";

-- ===================== Devis : montant → centimes =====================
ALTER TABLE "Devis" ADD COLUMN "amountCts" INTEGER;
UPDATE "Devis" SET "amountCts" = ROUND("amount" * 100)::integer;
ALTER TABLE "Devis" ALTER COLUMN "amountCts" SET NOT NULL;
ALTER TABLE "Devis" DROP COLUMN "amount";

-- ===================== DevisLine : quantités/prix entiers + TVA =====================
ALTER TABLE "DevisLine"
  ADD COLUMN "quantityMilli" INTEGER,
  ADD COLUMN "unitPriceCts" INTEGER,
  ADD COLUMN "vatRateCode" TEXT,
  ADD COLUMN "vatRatePpm" INTEGER;
UPDATE "DevisLine" SET
  "quantityMilli" = ROUND("quantity" * 1000)::integer,
  "unitPriceCts" = ROUND("unitPrice" * 100)::integer;
ALTER TABLE "DevisLine" ALTER COLUMN "quantityMilli" SET NOT NULL;
ALTER TABLE "DevisLine" ALTER COLUMN "unitPriceCts" SET NOT NULL;
ALTER TABLE "DevisLine" DROP COLUMN "quantity";
ALTER TABLE "DevisLine" DROP COLUMN "unitPrice";

-- ===================== Facture : statut → enum =====================
ALTER TABLE "Facture" ADD COLUMN "statusEnum" "DocStatus";
UPDATE "Facture" SET "statusEnum" = (CASE lower(trim("status"))
  WHEN 'brouillon' THEN 'DRAFT'
  WHEN 'draft' THEN 'DRAFT'
  WHEN 'envoyé' THEN 'SENT'
  WHEN 'envoyée' THEN 'SENT'
  WHEN 'envoye' THEN 'SENT'
  WHEN 'envoyee' THEN 'SENT'
  WHEN 'sent' THEN 'SENT'
  WHEN 'payé' THEN 'PAID'
  WHEN 'payée' THEN 'PAID'
  WHEN 'paye' THEN 'PAID'
  WHEN 'payee' THEN 'PAID'
  WHEN 'paid' THEN 'PAID'
  WHEN 'réglée' THEN 'PAID'
  WHEN 'reglee' THEN 'PAID'
  WHEN 'impayé' THEN 'OVERDUE'
  WHEN 'impaye' THEN 'OVERDUE'
  WHEN 'overdue' THEN 'OVERDUE'
  WHEN 'retard' THEN 'OVERDUE'
  WHEN 'en retard' THEN 'OVERDUE'
  WHEN 'annulé' THEN 'CANCELLED'
  WHEN 'annulée' THEN 'CANCELLED'
  ELSE 'DRAFT'
END)::"DocStatus";
ALTER TABLE "Facture" ALTER COLUMN "statusEnum" SET NOT NULL;
ALTER TABLE "Facture" ALTER COLUMN "statusEnum" SET DEFAULT 'DRAFT';
ALTER TABLE "Facture" DROP COLUMN "status";
ALTER TABLE "Facture" RENAME COLUMN "statusEnum" TO "status";

-- ===================== Facture : montant → centimes =====================
ALTER TABLE "Facture" ADD COLUMN "amountCts" INTEGER;
UPDATE "Facture" SET "amountCts" = ROUND("amount" * 100)::integer;
ALTER TABLE "Facture" ALTER COLUMN "amountCts" SET NOT NULL;
ALTER TABLE "Facture" DROP COLUMN "amount";

-- ===================== FactureLine : quantités/prix entiers + TVA =====================
ALTER TABLE "FactureLine"
  ADD COLUMN "quantityMilli" INTEGER,
  ADD COLUMN "unitPriceCts" INTEGER,
  ADD COLUMN "vatRateCode" TEXT,
  ADD COLUMN "vatRatePpm" INTEGER;
UPDATE "FactureLine" SET
  "quantityMilli" = ROUND("quantity" * 1000)::integer,
  "unitPriceCts" = ROUND("unitPrice" * 100)::integer;
ALTER TABLE "FactureLine" ALTER COLUMN "quantityMilli" SET NOT NULL;
ALTER TABLE "FactureLine" ALTER COLUMN "unitPriceCts" SET NOT NULL;
ALTER TABLE "FactureLine" DROP COLUMN "quantity";
ALTER TABLE "FactureLine" DROP COLUMN "unitPrice";

-- ===================== Taux de TVA versionnés =====================
-- Miroir SQL de src/countries/vatSeed.ts — les deux doivent rester alignés.
CREATE TABLE "VatRateSchedule" (
    "id" TEXT NOT NULL,
    "country" "Country" NOT NULL,
    "code" TEXT NOT NULL,
    "ratePpm" INTEGER NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3),
    "labels" JSONB NOT NULL,

    CONSTRAINT "VatRateSchedule_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VatRateSchedule_country_code_validFrom_idx" ON "VatRateSchedule"("country", "code", "validFrom");

-- Suisse — taux en vigueur depuis le 01.01.2024 (relèvement AVS)
INSERT INTO "VatRateSchedule" ("id", "country", "code", "ratePpm", "validFrom", "validTo", "labels") VALUES
  ('vat_ch_standard_2024', 'CH', 'STANDARD', 81000, '2024-01-01', NULL, '{"fr": "Taux normal", "de": "Normalsatz"}'),
  ('vat_ch_reduced_2024',  'CH', 'REDUCED',  26000, '2024-01-01', NULL, '{"fr": "Taux réduit", "de": "Reduzierter Satz"}'),
  ('vat_ch_lodging_2024',  'CH', 'LODGING',  38000, '2024-01-01', NULL, '{"fr": "Taux hébergement", "de": "Sondersatz Beherbergung"}'),
  ('vat_ch_zero',          'CH', 'ZERO',         0, '2018-01-01', NULL, '{"fr": "Exonéré / hors champ", "de": "Befreit"}'),
-- Suisse — taux historiques 2018-2023 (documents antérieurs)
  ('vat_ch_standard_2018', 'CH', 'STANDARD', 77000, '2018-01-01', '2023-12-31', '{"fr": "Taux normal", "de": "Normalsatz"}'),
  ('vat_ch_reduced_2018',  'CH', 'REDUCED',  25000, '2018-01-01', '2023-12-31', '{"fr": "Taux réduit", "de": "Reduzierter Satz"}'),
  ('vat_ch_lodging_2018',  'CH', 'LODGING',  37000, '2018-01-01', '2023-12-31', '{"fr": "Taux hébergement", "de": "Sondersatz Beherbergung"}'),
-- France — taux en vigueur depuis le 01.01.2014
  ('vat_fr_standard_2014',      'FR', 'STANDARD',      200000, '2014-01-01', NULL, '{"fr": "Taux normal"}'),
  ('vat_fr_intermediate_2014',  'FR', 'INTERMEDIATE',  100000, '2014-01-01', NULL, '{"fr": "Taux intermédiaire"}'),
  ('vat_fr_reduced_2014',       'FR', 'REDUCED',        55000, '2014-01-01', NULL, '{"fr": "Taux réduit"}'),
  ('vat_fr_super_reduced_2014', 'FR', 'SUPER_REDUCED',  21000, '2014-01-01', NULL, '{"fr": "Taux particulier"}'),
  ('vat_fr_zero',               'FR', 'ZERO',               0, '2014-01-01', NULL, '{"fr": "Exonéré / hors champ"}');
