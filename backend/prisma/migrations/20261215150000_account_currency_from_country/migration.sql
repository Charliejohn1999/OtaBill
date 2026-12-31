-- Audit de décembre 2026, MET-04 : un compte suisse naissait en euros. La
-- devise d'un nouveau compte vient de son pays, et l'utilisateur la confirme
-- une fois à sa première connexion.

ALTER TABLE "User" ADD COLUMN "currencyConfirmedAt" TIMESTAMP(3);
ALTER TABLE "User" ALTER COLUMN "defaultCurrency" SET DEFAULT 'CHF';

-- Aucune devise n'est changée d'office. Un compte dont la devise est déjà
-- celle de son pays n'a rien à confirmer ; les autres (compte suisse resté en
-- euros, devise absente) verront la question une fois.
UPDATE "User"
SET "currencyConfirmedAt" = CURRENT_TIMESTAMP
WHERE ("countryCode" = 'CH' AND "defaultCurrency" = 'CHF')
   OR ("countryCode" = 'FR' AND "defaultCurrency" = 'EUR');
