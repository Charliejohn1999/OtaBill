-- Audit de décembre 2026, MET-03 : le numéro d'une facture ou d'un avoir est
-- attribué à l'émission, plus à la création du brouillon. Un brouillon supprimé
-- ne laisse donc plus de trou, et les numéros suivent l'ordre des dates
-- d'émission. Les devis gardent leur numéro dès la création.

ALTER TABLE "Facture" ALTER COLUMN "number" DROP NOT NULL;

-- Les brouillons existants rendent leur numéro provisoire. Les documents émis
-- ne sont pas touchés (ils sont de toute façon inaltérables).
UPDATE "Facture" SET "number" = NULL WHERE "issuedAt" IS NULL;

-- Les compteurs des factures (F) et des avoirs (A) repartent du dernier numéro
-- réellement émis : le prochain document émis prend la suite, sans trou. Un
-- compteur dont aucun numéro n'a été émis est supprimé (il se recrée à 1 à la
-- première émission ; la contrainte du compteur interdit la valeur 0).
DELETE FROM "DocumentCounter" AS c
WHERE c."documentType" IN ('F', 'A')
  AND NOT EXISTS (
    SELECT 1 FROM "Facture" AS f
    WHERE f."userId" = c."userId"
      AND f."number" ~ ('^' || c."documentType" || '-' || c."year" || '-[0-9]+$')
  );

UPDATE "DocumentCounter" AS c
SET
  "lastValue" = (
    SELECT MAX(SUBSTRING(f."number" FROM LENGTH(c."documentType" || '-' || c."year" || '-') + 1)::integer)
    FROM "Facture" AS f
    WHERE f."userId" = c."userId"
      AND f."number" ~ ('^' || c."documentType" || '-' || c."year" || '-[0-9]+$')
  ),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE c."documentType" IN ('F', 'A');

-- Invariant en base : un brouillon n'a pas de numéro, un document émis en a un.
ALTER TABLE "Facture"
  ADD CONSTRAINT "Facture_number_issued_check" CHECK (
    ("issuedAt" IS NULL AND "number" IS NULL)
    OR ("issuedAt" IS NOT NULL AND "number" IS NOT NULL)
  );
