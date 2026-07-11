-- Journal append-only du cycle de vie des documents (timeline).
CREATE TABLE "DocumentEvent" (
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

-- Idempotence des webhooks : un dedupeKey non nul ne peut apparaître qu'une fois.
CREATE UNIQUE INDEX "DocumentEvent_dedupeKey_key" ON "DocumentEvent"("dedupeKey");
CREATE INDEX "DocumentEvent_devisId_occurredAt_idx" ON "DocumentEvent"("devisId", "occurredAt");
CREATE INDEX "DocumentEvent_factureId_occurredAt_idx" ON "DocumentEvent"("factureId", "occurredAt");
CREATE INDEX "DocumentEvent_userId_occurredAt_idx" ON "DocumentEvent"("userId", "occurredAt");

ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;
