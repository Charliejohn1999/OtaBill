-- Identité d'envoi des emails commerciaux (devis/factures).
-- Colonnes nullable : les comptes existants conservent le comportement de
-- fallback (nom d'entreprise puis email du compte) sans migration de données.
ALTER TABLE "User" ADD COLUMN "emailSenderName" TEXT;
ALTER TABLE "User" ADD COLUMN "emailReplyTo" TEXT;
