-- Chaque lien public sert désormais le PDF exact joint à son intention
-- d'envoi. Migration additive et compatible avec les accès créés par le lot 3.

ALTER TABLE "PublicDocumentAccess"
  ADD COLUMN "pdf" BYTEA,
  ADD COLUMN "pdfSha256" TEXT,
  ADD COLUMN "pdfSizeBytes" INTEGER;

-- Les liens historiques récupèrent l'artefact disponible au moment de
-- l'upgrade. Les factures sont déjà immuables ; pour les devis, c'est la
-- dernière version officiellement partagée conservée par le système legacy.
UPDATE "PublicDocumentAccess" access
SET
  "pdf" = artifact."pdf",
  "pdfSha256" = artifact."sha256",
  "pdfSizeBytes" = artifact."sizeBytes"
FROM "DevisArtifact" artifact
WHERE access."devisId" = artifact."devisId" AND access."pdf" IS NULL;

UPDATE "PublicDocumentAccess" access
SET
  "pdf" = artifact."pdf",
  "pdfSha256" = artifact."sha256",
  "pdfSizeBytes" = artifact."sizeBytes"
FROM "FactureArtifact" artifact
WHERE access."factureId" = artifact."factureId" AND access."pdf" IS NULL;

ALTER TABLE "PublicDocumentAccess"
  ADD CONSTRAINT "PublicDocumentAccess_pdf_consistency_check" CHECK (
    ("pdf" IS NULL AND "pdfSha256" IS NULL AND "pdfSizeBytes" IS NULL)
    OR
    (
      "pdf" IS NOT NULL
      AND "pdfSha256" ~ '^[0-9a-f]{64}$'
      AND "pdfSizeBytes" = octet_length("pdf")
      AND "pdfSizeBytes" > 0
    )
  );
