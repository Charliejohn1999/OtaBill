-- Remédiation lot 2 : devise contractuelle par document.
-- Migration additive puis backfill déterministe depuis le tenant propriétaire.
-- Aucun document historique ni artefact PDF n'est régénéré.

ALTER TABLE "Devis" ADD COLUMN "currency" TEXT;
ALTER TABLE "Facture" ADD COLUMN "currency" TEXT;

UPDATE "Devis" AS d
SET "currency" = CASE
  WHEN u."defaultCurrency" IN ('CHF', 'EUR', 'USD', 'GBP') THEN u."defaultCurrency"
  WHEN u."countryCode" = 'CH' THEN 'CHF'
  ELSE 'EUR'
END
FROM "User" AS u
WHERE d."userId" = u."id" AND d."currency" IS NULL;

UPDATE "Facture" AS f
SET "currency" = CASE
  WHEN u."defaultCurrency" IN ('CHF', 'EUR', 'USD', 'GBP') THEN u."defaultCurrency"
  WHEN u."countryCode" = 'CH' THEN 'CHF'
  ELSE 'EUR'
END
FROM "User" AS u
WHERE f."userId" = u."id" AND f."currency" IS NULL;

-- Défaut défensif pour d'éventuelles lignes orphelines héritées. Les clés
-- étrangères actuelles rendent ce cas impossible sur une base saine.
UPDATE "Devis" SET "currency" = 'CHF' WHERE "currency" IS NULL;
UPDATE "Facture" SET "currency" = 'CHF' WHERE "currency" IS NULL;

ALTER TABLE "Devis" ALTER COLUMN "currency" SET DEFAULT 'CHF';
ALTER TABLE "Devis" ALTER COLUMN "currency" SET NOT NULL;
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_currency_check" CHECK ("currency" IN ('CHF', 'EUR', 'USD', 'GBP'));

ALTER TABLE "Facture" ALTER COLUMN "currency" SET DEFAULT 'CHF';
ALTER TABLE "Facture" ALTER COLUMN "currency" SET NOT NULL;
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_currency_check" CHECK ("currency" IN ('CHF', 'EUR', 'USD', 'GBP'));

-- La devise fait partie du contenu légal inaltérable après émission.
CREATE OR REPLACE FUNCTION facture_immutability_guard() RETURNS trigger AS $$
BEGIN
  IF OLD."issuedAt" IS NOT NULL AND (
    NEW."amountCts" IS DISTINCT FROM OLD."amountCts" OR
    NEW."currency" IS DISTINCT FROM OLD."currency" OR
    NEW."clientId" IS DISTINCT FROM OLD."clientId" OR
    NEW."number" IS DISTINCT FROM OLD."number" OR
    NEW."date" IS DISTINCT FROM OLD."date" OR
    NEW."issueDate" IS DISTINCT FROM OLD."issueDate" OR
    NEW."due" IS DISTINCT FROM OLD."due" OR
    NEW."dueDate" IS DISTINCT FROM OLD."dueDate" OR
    NEW."dueMode" IS DISTINCT FROM OLD."dueMode" OR
    NEW."dueDays" IS DISTINCT FROM OLD."dueDays" OR
    NEW."payment" IS DISTINCT FROM OLD."payment" OR
    NEW."legal" IS DISTINCT FROM OLD."legal" OR
    NEW."subtitle" IS DISTINCT FROM OLD."subtitle" OR
    NEW."showSubtitle" IS DISTINCT FROM OLD."showSubtitle" OR
    NEW."pdfSettings"::text IS DISTINCT FROM OLD."pdfSettings"::text OR
    NEW."devisId" IS DISTINCT FROM OLD."devisId" OR
    NEW."kind" IS DISTINCT FROM OLD."kind" OR
    NEW."relatedFactureId" IS DISTINCT FROM OLD."relatedFactureId" OR
    NEW."snapshot"::text IS DISTINCT FROM OLD."snapshot"::text OR
    NEW."issuedAt" IS DISTINCT FROM OLD."issuedAt" OR
    NEW."issuanceToken" IS DISTINCT FROM OLD."issuanceToken" OR
    NEW."issuanceStartedAt" IS DISTINCT FROM OLD."issuanceStartedAt" OR
    NEW."userId" IS DISTINCT FROM OLD."userId"
  ) THEN
    RAISE EXCEPTION 'Facture émise : contenu inaltérable. Corriger par un avoir.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- TECH-013 — archive sans perte des options PDF qui n'étaient consommées par
-- aucun chemin actif, puis réduction du modèle au contrat réellement rendu.
ALTER TABLE "DocumentSettings" ADD COLUMN "legacySettings" JSONB;
UPDATE "DocumentSettings"
SET "legacySettings" = jsonb_build_object(
  'pdfTypography', "pdfTypography",
  'pdfMargin', "pdfMargin",
  'tableStyle', "tableStyle",
  'footerStyle', "footerStyle",
  'headerNotes', "headerNotes",
  'footerNotes', "footerNotes",
  'showAgaMention', "showAgaMention",
  'agaMention', "agaMention",
  'showSourceQuoteRef', "showSourceQuoteRef",
  'secondaryColor', "secondaryColor",
  'decorationStyle', "decorationStyle",
  'showNotes', "showNotes",
  'showLegalMentions', "showLegalMentions",
  'showSignature', "showSignature",
  'footerLogos', "footerLogos",
  'showColumnDesignation', "showColumnDesignation",
  'showColumnUnit', "showColumnUnit",
  'showColumnQuantity', "showColumnQuantity",
  'showColumnUnitPrice', "showColumnUnitPrice",
  'showColumnAmountHT', "showColumnAmountHT",
  'showColumnAmountTTC', "showColumnAmountTTC"
);

ALTER TABLE "DocumentSettings"
  DROP COLUMN "pdfTypography",
  DROP COLUMN "pdfMargin",
  DROP COLUMN "tableStyle",
  DROP COLUMN "footerStyle",
  DROP COLUMN "headerNotes",
  DROP COLUMN "footerNotes",
  DROP COLUMN "showAgaMention",
  DROP COLUMN "agaMention",
  DROP COLUMN "showSourceQuoteRef",
  DROP COLUMN "secondaryColor",
  DROP COLUMN "decorationStyle",
  DROP COLUMN "showNotes",
  DROP COLUMN "showLegalMentions",
  DROP COLUMN "showSignature",
  DROP COLUMN "footerLogos",
  DROP COLUMN "showColumnDesignation",
  DROP COLUMN "showColumnUnit",
  DROP COLUMN "showColumnQuantity",
  DROP COLUMN "showColumnUnitPrice",
  DROP COLUMN "showColumnAmountHT",
  DROP COLUMN "showColumnAmountTTC";
