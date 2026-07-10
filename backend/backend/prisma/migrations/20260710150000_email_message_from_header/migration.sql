-- Traçabilité de l'identité d'expédition réellement transmise au provider.
-- Colonnes nullable : les envois historiques restent valides sans backfill.
ALTER TABLE "EmailMessage" ADD COLUMN "fromHeader" TEXT;
ALTER TABLE "EmailMessage" ADD COLUMN "replyTo" TEXT;
