-- Accès public aux documents (page client sans compte) + acceptation figée.
ALTER TABLE "Devis" ADD COLUMN "publicToken" TEXT;
ALTER TABLE "Facture" ADD COLUMN "publicToken" TEXT;
CREATE UNIQUE INDEX "Devis_publicToken_key" ON "Devis"("publicToken");
CREATE UNIQUE INDEX "Facture_publicToken_key" ON "Facture"("publicToken");

CREATE TABLE "DevisAcceptance" (
    "devisId" TEXT NOT NULL,
    "signerName" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,
    "pdf" BYTEA NOT NULL,
    "sha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DevisAcceptance_pkey" PRIMARY KEY ("devisId")
);

ALTER TABLE "DevisAcceptance" ADD CONSTRAINT "DevisAcceptance_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
