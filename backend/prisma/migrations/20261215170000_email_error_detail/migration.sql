-- Audit de décembre 2026, MAIL-04. `error` porte désormais une phrase stable
-- montrée à l'utilisateur ; la réponse brute du fournisseur d'e-mail est
-- conservée à part, pour le support. Colonne facultative, aucune réécriture.
ALTER TABLE "EmailMessage" ADD COLUMN "errorDetail" TEXT;
