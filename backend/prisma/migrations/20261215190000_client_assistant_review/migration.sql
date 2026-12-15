-- Audit de décembre 2026, IA-01 : une fiche client créée par un assistant
-- connecté (MCP) doit être vérifiée par l'utilisateur dans OtaBill avant
-- qu'un envoi parte vers elle depuis une connexion.
-- Les fiches existantes ne sont pas marquées : leur origine n'est pas connue.
ALTER TABLE "Client"
  ADD COLUMN "assistantCreatedAt" TIMESTAMP(3),
  ADD COLUMN "assistantReviewedAt" TIMESTAMP(3),
  ADD COLUMN "assistantName" TEXT;
