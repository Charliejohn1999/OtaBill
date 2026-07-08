-- Immutabilité des factures émises + avoirs (notes de crédit).

-- CreateEnum
CREATE TYPE "DocKind" AS ENUM ('INVOICE', 'CREDIT_NOTE');

-- Facture : nature, émission, snapshot, lien avoir→facture
ALTER TABLE "Facture"
  ADD COLUMN "kind" "DocKind" NOT NULL DEFAULT 'INVOICE',
  ADD COLUMN "issuedAt" TIMESTAMP(3),
  ADD COLUMN "snapshot" JSONB,
  ADD COLUMN "relatedFactureId" TEXT;

CREATE INDEX "Facture_relatedFactureId_idx" ON "Facture"("relatedFactureId");

ALTER TABLE "Facture" ADD CONSTRAINT "Facture_relatedFactureId_fkey"
  FOREIGN KEY ("relatedFactureId") REFERENCES "Facture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- PDF émis figé
CREATE TABLE "FactureArtifact" (
    "factureId" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "sha256" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FactureArtifact_pkey" PRIMARY KEY ("factureId")
);

ALTER TABLE "FactureArtifact" ADD CONSTRAINT "FactureArtifact_factureId_fkey"
  FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===================== Garde-fous d'immutabilité =====================
-- Ceinture-bretelles sous le verrou applicatif : une fois issuedAt posé,
-- le CONTENU d'une facture ne peut plus changer en base, quel que soit le
-- chemin de code. Les champs de suivi de paiement (status, paidAt,
-- paymentMethod, dueDate, due, updatedAt) restent modifiables.
-- Volontairement pas de trigger sur DELETE : la suppression est bloquée au
-- niveau applicatif, et la cascade de suppression de compte (RGPD/nLPD) doit
-- rester possible.

CREATE OR REPLACE FUNCTION facture_immutability_guard() RETURNS trigger AS $$
BEGIN
  IF OLD."issuedAt" IS NOT NULL AND (
    NEW."amountCts" IS DISTINCT FROM OLD."amountCts" OR
    NEW."clientId" IS DISTINCT FROM OLD."clientId" OR
    NEW."number" IS DISTINCT FROM OLD."number" OR
    NEW."date" IS DISTINCT FROM OLD."date" OR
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
    NEW."userId" IS DISTINCT FROM OLD."userId"
  ) THEN
    RAISE EXCEPTION 'Facture émise : contenu inaltérable. Corriger par un avoir.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER facture_immutability
  BEFORE UPDATE ON "Facture"
  FOR EACH ROW EXECUTE FUNCTION facture_immutability_guard();

CREATE OR REPLACE FUNCTION facture_line_immutability_guard() RETURNS trigger AS $$
DECLARE
  issued TIMESTAMP(3);
BEGIN
  SELECT "issuedAt" INTO issued FROM "Facture" WHERE "id" = OLD."factureId";
  IF issued IS NOT NULL THEN
    RAISE EXCEPTION 'Facture émise : lignes inaltérables. Corriger par un avoir.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER facture_line_immutability
  BEFORE UPDATE ON "FactureLine"
  FOR EACH ROW EXECUTE FUNCTION facture_line_immutability_guard();
