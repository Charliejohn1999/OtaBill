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

Une session a deux échéances, et la plus courte s'applique (audit de décembre
2026, SEC-05) :

- l'inactivité, `SESSION_TTL_DAYS` (30 jours) : chaque usage la repousse, par
  une écriture au plus quand la moitié du délai est passée ;
- l'âge, `SESSION_MAX_AGE_DAYS` (30 jours) : compté depuis la connexion, rien
  ne le repousse. Passé ce terme la session est refusée, même si une ancienne
  version avait déjà repoussé son échéance plus loin, et l'utilisateur se
  reconnecte. Un cookie volé ne sert donc jamais plus longtemps.

Le cookie ne vit pas plus longtemps que la session. Les sessions mortes depuis
plus de sept jours sont retirées par le ménage périodique
(`backend/src/services/maintenance.ts`), comme les liens de vérification et de
réinitialisation périmés.

## Connexion par Google et compte existant

Google peut être rattaché à un compte qui porte la même adresse, si Google
déclare cette adresse vérifiée. Deux cas (`linkGoogleIdentity`,
`backend/src/routes/auth.ts`) :

- compte déjà vérifié : l'identité Google s'ajoute, rien d'autre ne change ;
- compte jamais vérifié (audit de décembre 2026, SEC-06) : rien ne prouve que
  son créateur possède l'adresse. Il a pu l'ouvrir avec l'adresse d'un tiers
  et attendre que ce tiers arrive par Google. Dans la même transaction que la
  liaison, le mot de passe devient inutilisable, les sessions et les
  applications connectées sont révoquées, les liens de vérification et de
  réinitialisation sont supprimés. Si le compte n'a encore ni client, ni
  devis, ni facture, les coordonnées saisies à l'inscription (nom, société,
  adresse, téléphone, banque, IBAN, BIC) sont effacées et le nom vient de
  Google : un IBAN laissé là finirait sur les factures du vrai titulaire. Un
  ancien compte qui contient déjà des documents garde ses coordonnées.

Le titulaire qui voudra un mot de passe passe par « Mot de passe oublié ».

## Administration : second facteur et journal

Audit de décembre 2026, SEC-09. Le rôle `ADMIN` voit tous les comptes et peut
en suspendre un : un mot de passe ou une session ne suffisent pas à l'exercer.

- **Ce qui est protégé.** Toutes les routes `/api/admin/*` qui lisent ou
  modifient des comptes (`requireAdminSecondFactor`, posé après
  `requireAdmin`). Le reste du compte de l'administrateur (ses devis, ses
  factures) s'ouvre comme pour tout le monde.
- **Le second facteur.** Un code à six chiffres d'une application
  d'authentification (TOTP, RFC 6238, `backend/src/domain/totp.ts`). Validé, il
  ouvre l'administration pour **cette session** et pour **douze heures**
  (`Session.adminVerifiedAt`). Une autre session du même compte doit donner
  son propre code.
- **Configuration.** À la première ouverture de l'administration : mot de
  passe du compte, puis code QR (ou clé à saisir), puis un premier code. Dix
  codes de secours à usage unique sont alors affichés une seule fois. Un
  compte créé avec Google définit d'abord un mot de passe par « Mot de passe
  oublié ».
- **En base** (`AdminSecondFactor`) : le secret est chiffré (AES-256-GCM, clé
  dérivée de `PUBLIC_LINK_SECRET`) et les codes de secours ne sont gardés que
  sous forme d'empreinte. Changer `PUBLIC_LINK_SECRET` rend le secret
  illisible : le second facteur est alors à réinitialiser (ci-dessous).
- **Codes faux.** Un code ne sert qu'une fois (dernier pas de temps mémorisé).
  Cinq codes faux ferment la saisie pendant une heure et préviennent
  l'administrateur par e-mail ; une session déjà validée continue de
  travailler.
- **Changer de téléphone.** Bouton « Changer de téléphone » de
  l'administration : mot de passe, retrait, nouvelle configuration.
- **Téléphone et codes de secours perdus.** Sur le serveur uniquement, comme la
  nomination d'un administrateur :

  ```bash
  docker compose exec backend node dist/scripts/resetAdminSecondFactor.js admin@exemple.ch
  ```

  (en développement : `npx tsx src/scripts/resetAdminSecondFactor.ts <email>`).
- **Avis par e-mail** à l'administrateur : activation, retrait, saisie fermée.
- **Réglage.** `ADMIN_SECOND_FACTOR` vaut `required` partout par défaut et
  Compose le fixe à cette valeur. `off` n'est accepté qu'hors production, pour
  le développement local ; en production le serveur refuse de démarrer.

Le **journal de l'administration** (`AdminAuditLog`, lisible dans
l'administration) garde une ligne par geste : compte consulté, suspendu,
réactivé, administrateur nommé, et tout ce qui touche au second facteur
(configuration, ouverture, code de secours utilisé, code faux, saisie fermée,
retrait, réinitialisation depuis le serveur), avec l'adresse IP et le
navigateur. Une action qui modifie des données écrit sa ligne dans la même
transaction : pas d'action sans trace, pas de trace d'une action annulée.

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
ne constitue donc pas un mécanisme de migration des comptes de production. En
production (`NODE_ENV=production`), elle ne crée que le compte principal : ni
compte de démonstration, ni client, ni document. Hors production, le jeu de
démonstration passe par les commandes du produit (création de brouillon,
émission, paiement) et se contrôle lui-même ; la CI le rejoue sur une base
vide.
