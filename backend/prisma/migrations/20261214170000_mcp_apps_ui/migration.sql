-- Connexion MCP : le client a déclaré savoir afficher les aperçus (MCP Apps).
-- Les outils réservés à l'aperçu ne sont proposés qu'à ces connexions.
ALTER TABLE "OAuthGrant" ADD COLUMN "appsUi" BOOLEAN NOT NULL DEFAULT false;
