-- Remédiation lot 1 : journal documentaire, numérotation atomique et
-- réservation d'émission. Migration roll-forward et idempotente pour rester
-- sûre si DocumentEvent a été créé manuellement depuis l'ancien chemin erroné.

-- TECH-001 — la migration d'origine vivait sous backend/backend/prisma et
-- n'était jamais copiée dans l'image. CREATE IF NOT EXISTS couvre à la fois une
-- base neuve et une base où l'opérateur aurait appliqué le SQL manuellement.
CREATE TABLE IF NOT EXISTS "DocumentEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "devisId" TEXT,
    "factureId" TEXT,
    "type" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL,
    "providerEventId" TEXT,
    "dedupeKey" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DocumentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DocumentEvent_dedupeKey_key" ON "DocumentEvent"("dedupeKey");
CREATE INDEX IF NOT EXISTS "DocumentEvent_devisId_occurredAt_idx" ON "DocumentEvent"("devisId", "occurredAt");
CREATE INDEX IF NOT EXISTS "DocumentEvent_factureId_occurredAt_idx" ON "DocumentEvent"("factureId", "occurredAt");
CREATE INDEX IF NOT EXISTS "DocumentEvent_userId_occurredAt_idx" ON "DocumentEvent"("userId", "occurredAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentEvent_userId_fkey') THEN
    ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentEvent_devisId_fkey') THEN
    ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_devisId_fkey"
      FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentEvent_factureId_fkey') THEN
    ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_factureId_fkey"
      FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- TECH-012 — compteur réservé transactionnellement. Le code amorce le compteur
-- depuis les numéros existants lors de la première allocation ; aucun backfill
-- risqué ni renumérotation des documents historiques.
CREATE TABLE "DocumentCounter" (
    "userId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "lastValue" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DocumentCounter_pkey" PRIMARY KEY ("userId", "documentType", "year"),
    CONSTRAINT "DocumentCounter_documentType_check" CHECK ("documentType" IN ('D', 'F', 'A')),
    CONSTRAINT "DocumentCounter_lastValue_check" CHECK ("lastValue" > 0)
);
CREATE INDEX "DocumentCounter_userId_idx" ON "DocumentCounter"("userId");
ALTER TABLE "DocumentCounter" ADD CONSTRAINT "DocumentCounter_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- TECH-011 — réservation récupérable de l'émission. Aucun défaut : les factures
-- existantes restent immédiatement disponibles.
ALTER TABLE "Facture" ADD COLUMN "issuanceToken" TEXT;
ALTER TABLE "Facture" ADD COLUMN "issuanceStartedAt" TIMESTAMP(3);
CREATE INDEX "Facture_issuanceStartedAt_idx" ON "Facture"("issuanceStartedAt");

-- Étend la garde à tous les champs de contenu ajoutés après le trigger initial.
-- Seuls le statut de suivi, paidAt/paymentMethod, le lien public et les métriques
-- de consultation restent modifiables après émission.
CREATE OR REPLACE FUNCTION facture_immutability_guard() RETURNS trigger AS $$
BEGIN
  IF OLD."issuedAt" IS NOT NULL AND (
    NEW."amountCts" IS DISTINCT FROM OLD."amountCts" OR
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

-- Bloque aussi INSERT et DELETE de lignes après émission (l'ancien trigger ne
-- couvrait que UPDATE).
CREATE OR REPLACE FUNCTION facture_line_immutability_guard() RETURNS trigger AS $$
DECLARE
  target_facture_id TEXT;
  issued TIMESTAMP(3);
BEGIN
  target_facture_id := CASE WHEN TG_OP = 'INSERT' THEN NEW."factureId" ELSE OLD."factureId" END;
  SELECT "issuedAt" INTO issued FROM "Facture" WHERE "id" = target_facture_id;
  IF issued IS NOT NULL THEN
    RAISE EXCEPTION 'Facture émise : lignes inaltérables. Corriger par un avoir.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS facture_line_immutability ON "FactureLine";
CREATE TRIGGER facture_line_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON "FactureLine"
  FOR EACH ROW EXECUTE FUNCTION facture_line_immutability_guard();
