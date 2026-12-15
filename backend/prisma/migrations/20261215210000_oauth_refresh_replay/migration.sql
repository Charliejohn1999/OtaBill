-- Audit de décembre 2026, IA-04 : un client qui perd la réponse d'une rotation
-- de jeton retrouve la même paire pendant le délai de grâce, au lieu de devoir
-- refaire toute la connexion. La paire est chiffrée avec une clé dérivée de
-- l'ancien jeton de rafraîchissement, que la base ne contient pas.
ALTER TABLE "OAuthToken" ADD COLUMN "replayCipher" TEXT;
