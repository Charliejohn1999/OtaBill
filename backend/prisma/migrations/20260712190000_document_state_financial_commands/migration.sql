-- Lot 4 : état ISSUED explicite, version optimiste et idempotence des commandes
-- financières. La V1 suit uniquement un règlement total (pas de faux modèle
-- de paiement partiel).

ALTER TABLE "Devis" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Facture"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "paymentIdempotencyKey" TEXT,
  ADD COLUMN "paymentPayloadHash" TEXT,
  ADD COLUMN "creditRequestKey" TEXT,
  ADD COLUMN "creditPayloadHash" TEXT;

-- Conserve une piste d'audit avant de normaliser les états legacy impossibles.
INSERT INTO "DocumentEvent" (
  "id", "userId", "docType", "factureId", "type", "source", "dedupeKey", "metadata", "occurredAt"
)
SELECT
  'migration-state-' || f."id",
  f."userId",
  'facture',
  f."id",
  'STATUS_CHANGED',
  'system',
  'MIGRATION_STATE:' || f."id",
  jsonb_build_object(
    'from', f."status"::text,
    'to', CASE WHEN f."issuedAt" IS NULL THEN 'DRAFT' ELSE 'ISSUED' END,
    'reason', 'lot4-state-normalization'
  ),
  CURRENT_TIMESTAMP
FROM "Facture" f
WHERE (f."issuedAt" IS NULL AND f."status" <> 'DRAFT')
   OR (f."issuedAt" IS NOT NULL AND f."status" = 'DRAFT')
ON CONFLICT ("dedupeKey") DO NOTHING;

UPDATE "Facture" SET "status" = 'DRAFT' WHERE "issuedAt" IS NULL AND "status" <> 'DRAFT';
UPDATE "Facture" SET "status" = 'ISSUED' WHERE "issuedAt" IS NOT NULL AND "status" = 'DRAFT';

-- Un paidAt sur une facture active fait foi sur l'ancien statut de suivi.
-- Journalise aussi les lignes déjà PAID : DocumentEvent n'existait pas
-- nécessairement au moment de leur règlement historique.
INSERT INTO "DocumentEvent" (
  "id", "userId", "docType", "factureId", "type", "source", "dedupeKey", "metadata", "occurredAt"
)
SELECT
  'migration-paid-' || f."id",
  f."userId",
  'facture',
  f."id",
  'PAID',
  'system',
  'MIGRATION_PAID:' || f."id",
  jsonb_build_object(
    'from', f."status"::text,
    'to', 'PAID',
    'settlement', 'full',
    'reason', 'lot4-payment-normalization'
  ),
  COALESCE(f."paidAt", f."issuedAt", f."updatedAt", f."createdAt")
FROM "Facture" f
WHERE f."status" = 'PAID'
   OR (
     f."issuedAt" IS NOT NULL
     AND f."paidAt" IS NOT NULL
     AND f."status" IN ('ISSUED', 'SENT', 'OVERDUE')
   )
ON CONFLICT ("dedupeKey") DO NOTHING;

UPDATE "Facture"
SET "status" = 'PAID'
WHERE "issuedAt" IS NOT NULL
  AND "paidAt" IS NOT NULL
  AND "status" IN ('ISSUED', 'SENT', 'OVERDUE');

UPDATE "Facture"
SET
  "paidAt" = COALESCE("paidAt", "issuedAt", "updatedAt", "createdAt"),
  "paymentMethod" = COALESCE(NULLIF(BTRIM("paymentMethod"), ''), 'Non renseigné'),
  "paymentIdempotencyKey" = 'legacy-payment:' || "id",
  "paymentPayloadHash" = 'legacy:' || "id"
WHERE "status" = 'PAID';

UPDATE "Facture"
SET
  "creditRequestKey" = 'legacy-credit:' || "id",
  "creditPayloadHash" = 'legacy:' || "id"
WHERE "kind" = 'CREDIT_NOTE';

-- Les identifiants d'une réservation d'avoir font partie de l'identité légale
-- de cet avoir après émission. Les métadonnées de règlement restent, elles,
-- modifiables uniquement par la commande de paiement dédiée.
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
    NEW."creditRequestKey" IS DISTINCT FROM OLD."creditRequestKey" OR
    NEW."creditPayloadHash" IS DISTINCT FROM OLD."creditPayloadHash" OR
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

CREATE UNIQUE INDEX "Facture_userId_paymentIdempotencyKey_key"
  ON "Facture"("userId", "paymentIdempotencyKey");
CREATE UNIQUE INDEX "Facture_userId_creditRequestKey_key"
  ON "Facture"("userId", "creditRequestKey");

ALTER TABLE "Facture"
  ADD CONSTRAINT "Facture_issuance_status_check" CHECK (
    ("issuedAt" IS NULL AND "status" = 'DRAFT')
    OR ("issuedAt" IS NOT NULL AND "status" <> 'DRAFT')
  ),
  ADD CONSTRAINT "Facture_paid_state_check" CHECK (
    "status" <> 'PAID'
    OR (
      "paidAt" IS NOT NULL
      AND NULLIF(BTRIM("paymentMethod"), '') IS NOT NULL
      AND "paymentIdempotencyKey" IS NOT NULL
      AND "paymentPayloadHash" IS NOT NULL
    )
  );
