-- Accès public aux documents (page client sans compte) + acceptation figée.
-- Le token public est stocké HASHÉ (SHA-256), jamais en clair.
ALTER TABLE "Devis" ADD COLUMN "publicTokenHash" TEXT;
ALTER TABLE "Facture" ADD COLUMN "publicTokenHash" TEXT;
CREATE UNIQUE INDEX "Devis_publicTokenHash_key" ON "Devis"("publicTokenHash");
CREATE UNIQUE INDEX "Facture_publicTokenHash_key" ON "Facture"("publicTokenHash");

-- Artefact PDF public figé d'un devis (rendu officiel au moment de l'envoi).
CREATE TABLE "DevisArtifact" (
    "devisId" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "sha256" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DevisArtifact_pkey" PRIMARY KEY ("devisId")
);
ALTER TABLE "DevisArtifact" ADD CONSTRAINT "DevisArtifact_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Acceptation : référence l'artefact accepté par son hash (pas de bytes ici).
CREATE TABLE "DevisAcceptance" (
    "devisId" TEXT NOT NULL,
    "signerName" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,
    "sha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DevisAcceptance_pkey" PRIMARY KEY ("devisId")
);
ALTER TABLE "DevisAcceptance" ADD CONSTRAINT "DevisAcceptance_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
