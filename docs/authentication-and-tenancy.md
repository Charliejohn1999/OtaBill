# Authentification et isolation des comptes

Ce document décrit le contrat actif du backend. Il remplace les anciennes
références à une authentification JWT : OtaBill utilise des sessions opaques
révocables, stockées sous forme de hash en PostgreSQL.

## Inscription et vérification d'email

`REGISTRATION_MODE` accepte uniquement `open` ou `closed`.

- En production, l'absence de variable vaut `closed`. Le Compose la fixe aussi
  à `closed` par défaut.
- En mode `closed`, `POST /api/auth/register` refuse la création avant tout
  accès à la base. Google peut reconnecter une identité existante, mais ne peut
  pas créer un nouveau compte.
- En mode `open`, l'inscription par mot de passe crée un compte non vérifié,
  envoie un lien valable 48 heures et ne crée aucune session.
- `POST /api/auth/resend-verification` répond toujours `204`, que l'adresse
  existe ou non. Un nouvel envoi invalide les anciens liens actifs.
- `POST /api/auth/verify-email` consomme le lien une seule fois. Un compte non
  vérifié ne peut ni se connecter ni continuer à utiliser une ancienne session.

Le frontend public reste volontairement fermé tant que son parcours
d'inscription n'est pas activé explicitement. Passer seulement le backend à
`REGISTRATION_MODE=open` ouvre l'API mais ne remplace pas la page
`RegisterClosed` : le lancement public doit donc inclure une décision produit
et un smoke test navigateur.

## Sessions

Après authentification, le backend génère un jeton aléatoire. Seul son hash est
persisté dans `Session`; le navigateur reçoit le jeton dans le cookie
`otabill_session` `HttpOnly`, `SameSite=Lax` et `Secure` en production.

À chaque requête protégée, `authenticate` contrôle le hash, l'expiration, la
révocation, le statut du compte et la vérification d'email. Une session d'un
compte suspendu ou non vérifié est révoquée. La déconnexion révoque le jeton et
efface le cookie. Il n'existe plus de secret JWT ni de bearer token applicatif.

## Jetons d'accès des applications connectées (MCP)

Seule exception au « cookie de session uniquement » : `POST /mcp` accepte un
jeton d'accès OAuth (`Authorization: Bearer`), émis après consentement
explicite de l'utilisateur sous session. Ces jetons sont opaques, hachés en
base, révocables, limités aux outils de lecture et de proposition, et ne
donnent accès à aucune route `/api/*` métier. Détail dans [mcp.md](mcp.md).

## Tenant V1 et propriété des ressources

En V1, un `User` est le tenant. Il n'existe pas encore de modèle Organisation,
d'adhésion ou de rôle par organisation. Toutes les ressources privées portent
un `userId` et les routes doivent combiner l'identifiant demandé avec
`request.user.userId`; un identifiant seul n'est jamais une preuve de propriété.

Les liens `/p/:token` sont l'exception publique volontaire : ce sont des
capabilities aléatoires, hashées en base, expirables, révocables et liées à une
version précise du document et de son PDF. Ils ne créent pas de session et ne
donnent accès à aucune autre ressource du tenant.

Le test d'intégration `backend/src/integration/lot5.integration.ts` exerce deux
tenants réels et couvre listes, lectures, écritures, suppressions, PDF, envoi,
paiement, avoir, pièces jointes, paramètres, services, recherche et brouillons
IA. Ce test est un garde-fou obligatoire, pas une preuve d'un futur modèle
multi-utilisateur.

La suppression d'un `User` ne cascade plus vers `Devis` ou `Facture` : les
clés étrangères la bloquent tant qu'un document existe. La clôture, les durées
et la trajectoire `Organization` sont définies dans
[Tenant V1 et rétention](tenant-v1-and-retention.md).

## Cache et stockage navigateur

Toutes les réponses `/api/*` reçoivent `Cache-Control: private, no-store`,
`Pragma: no-cache`, `Expires: 0` et `X-Content-Type-Options: nosniff`.

Le profil professionnel, les coordonnées bancaires et les réglages PDF ne sont
plus persistés dans `localStorage`. Le frontend purge les anciennes clés
`otabill_user`, `otabill_document_settings` et `otabill_token`. Seule une
préférence non sensible, comme le thème sombre, peut y rester.

## Déploiement sur une base existante

Avant d'activer ce contrat, inventorier les comptes qui seraient bloqués :

```sql
SELECT id, email, status, "createdAt"
FROM "User"
WHERE "emailVerified" = false
ORDER BY "createdAt";
```

Ne jamais exécuter de mise à jour globale de `emailVerified`. Pour chaque
compte légitime, demander un renvoi via `/api/auth/resend-verification`; si
l'adresse n'est plus accessible, appliquer une vérification manuelle seulement
après contrôle d'identité documenté. Révoquer les sessions existantes du compte
si l'identité est douteuse.

La seed marque uniquement l'administrateur explicitement provisionné et le
compte démo local comme vérifiés. Elle s'arrête dès qu'un utilisateur existe et
ne constitue donc pas un mécanisme de migration des comptes de production.
