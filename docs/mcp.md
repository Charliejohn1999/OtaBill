# Connexion MCP : brancher OtaBill à Claude, ChatGPT, Codex…

OtaBill expose un serveur [MCP](https://modelcontextprotocol.io) distant. Un
assistant compatible (Claude, ChatGPT, Codex, Cursor, VS Code…) peut s'y
connecter avec le compte OtaBill de l'utilisateur, lire ses chiffres, faire
le bilan du compte et préparer des brouillons. Si l'utilisateur l'autorise
explicitement, il peut aussi créer des fiches clients et des brouillons de
devis ou de facture, affichés en direct dans le client. Il ne peut jamais
émettre, envoyer, modifier, supprimer ni encaisser
([ai-safety.md](ai-safety.md)).

## Se connecter (côté utilisateur)

Adresse du serveur : `https://<domaine>/mcp` (affichée avec un bouton Copier
dans Réglages, section « Applications connectées »).

| Client | Marche à suivre |
|---|---|
| Claude (web, bureau, mobile) | Paramètres, Connecteurs, « Ajouter un connecteur personnalisé », coller l'adresse |
| Claude Code | `claude mcp add --transport http otabill https://<domaine>/mcp`, puis `/mcp` pour s'authentifier |
| ChatGPT | Paramètres, Connecteurs (mode développeur), nouveau connecteur avec l'adresse, authentification OAuth |
| Codex CLI | `codex mcp add otabill --url https://<domaine>/mcp`, puis `codex mcp login otabill` |
| Cursor, VS Code, autres | Ajouter un serveur MCP de type HTTP avec l'adresse ; l'authentification OAuth se lance seule |

Les menus des clients évoluent : en cas de doute, chercher « serveur MCP
distant » ou « connecteur personnalisé » dans leur documentation.

Le client ouvre l'écran OtaBill « Connecter … à OtaBill ? ». L'utilisateur
se connecte si besoin, peut décocher « Préparer des brouillons et des
relances » (lecture seule), peut activer « Créer des clients et des
brouillons » (désactivé par défaut), puis clique sur Autoriser. Une connexion
existante ne gagne jamais la création : il faut la déconnecter et la
refaire. La connexion apparaît
ensuite dans Réglages, où « Déconnecter » la coupe immédiatement.

## Outils exposés

Les outils d'Otarie IA (`backend/src/services/otarie/tools.ts`) et quatre
outils propres à la connexion (`backend/src/services/mcp/accountTools.ts`),
avec la même minimisation des résultats : jamais d'email, de téléphone,
d'adresse postale, d'IBAN ni de numéro d'identification de client.

| Outil | Autorisation | Rôle |
|---|---|---|
| `search_clients` | `otabill:read` | Clients, payé, dû, retards |
| `list_quotes` | `otabill:read` | Devis, filtres statut, client, texte |
| `list_invoices` | `otabill:read` | Factures et avoirs, dont « en retard » |
| `get_document` | `otabill:read` | Détail d'un devis ou d'une facture |
| `get_account_summary` | `otabill:read` | Chiffres du tableau de bord et liste « à faire » |
| `search_price_history` | `otabill:read` | Prix déjà facturés |
| `propose_quote` | `otabill:propose` | Brouillon de devis (`AiDraft`), lien vers l'éditeur |
| `propose_invoice_reminder` | `otabill:propose` | Lien vers la relance pré-remplie |
| `propose_invoice_from_quote` | `otabill:propose` | Lien vers la facture pré-remplie |
| `get_account_review` | `otabill:read` | Bilan : douze mois facturés et encaissés, encours par ancienneté, délais de paiement, conversion des devis, poids des clients, points d'attention |
| `create_client` | `otabill:write` | Crée une fiche client (doublon de nom refusé sauf confirmation). `individual: true` marque une personne privée : OtaBill ne cherchera ni son site ni son logo sur le web |
| `create_quote` | `otabill:write` | Crée un devis en brouillon |
| `create_invoice` | `otabill:write` | Crée une facture en brouillon, libre ou depuis un devis accepté |
| `update_draft` | `otabill:write`, vue seulement | Remplace le titre et les lignes d'un brouillon, depuis l'aperçu |
| `confirm_document` | `otabill:act`, vue seulement | Émet une facture en brouillon, ou envoie un devis en brouillon ou une facture émise, depuis l'aperçu |

Une proposition renvoie un lien OtaBill (`/devis/nouveau?brouillon=…`,
`/factures/<id>?relance=1`, `/factures/nouvelle?devis=…`). L'utilisateur
l'ouvre, vérifie et valide lui-même ; le lien survit à l'écran de connexion.

### Création de brouillons (`otabill:write`)

Les outils `create_*` écrivent dans le compte, avec ces limites :

- autorisation dédiée, **jamais accordée par défaut** : l'interrupteur de
  l'écran de consentement est éteint, et le serveur n'accorde `otabill:write`
  que si la décision le nomme explicitement ;
- le statut `DRAFT` est imposé par le serveur
  (`backend/src/domain/draftDocuments.ts`, mêmes règles que `POST /api/devis`
  et `POST /api/factures` : TVA du Country Pack, numéro du devis réservé en
  transaction, montant strictement positif ; un brouillon de facture n'a pas
  de numéro, il le reçoit à l'émission). Aucun outil de l'assistant
  n'émet, n'envoie, n'accepte, ne modifie, ne supprime ni n'encaisse :
  l'émission reste un geste de l'utilisateur, dans OtaBill ou dans l'aperçu ;
- le client, et le devis source d'une facture, doivent appartenir au compte ;
- plafonds d'écriture par connexion, tenus en base (`UsageCounter`, audit de
  décembre 2026, IA-03) : 30 écritures par 10 minutes et 300 par jour
  (`MCP_WRITE_DAILY_LIMIT`), en plus de la limite de requêtes. Ils survivent
  à un redémarrage et valent pour toutes les instances ; l'outil répond
  « Plafond atteint » et demande à l'assistant de prévenir l'utilisateur ;
- un client créé par `create_client` est marqué « créé par un assistant »
  (`Client.assistantCreatedAt`, nom de l'application dans `assistantName`) :
  voir « Fiche à vérifier » plus bas ;
- le résultat donne le lien du brouillon dans OtaBill, où l'utilisateur relit,
  corrige, émet, envoie ou supprime.

### Aperçus dans le client (MCP Apps)

`create_quote`, `create_invoice` et `get_document` affichent le document, et
`get_account_review` un tableau de bord, dans les clients qui gèrent
l'extension MCP Apps (`io.modelcontextprotocol/ui`, spécification
2026-01-26) ; les autres reçoivent le même contenu en texte. Les vues
(`backend/src/services/mcp/ui.ts`) sont des ressources `ui://otabill/…`
servies par `resources/read` : HTML autonome, sans script, style, police ni
appel réseau externe, donc sous la politique de sécurité par défaut de
l'hôte. La vue du bilan ne reçoit que le résultat de l'outil et n'appelle
aucun outil. La vue d'un document peut en plus appeler les deux outils qui
lui sont réservés.

### Corriger, émettre, envoyer depuis l'aperçu (`otabill:act`)

Dans l'aperçu d'un brouillon, l'utilisateur peut modifier les lignes
(« Modifier », puis « Enregistrer » : `update_draft`) et, s'il a activé
« Émettre et envoyer depuis l'aperçu » sur l'écran de consentement, émettre
une facture ou envoyer le document à son client (`confirm_document`, après
une confirmation qui rappelle le montant et le destinataire masqué).
L'assistant n'a pas ces outils :

- ils portent `_meta.ui.visibility: ["app"]` : l'hôte les réserve à la vue ;
- le serveur ne les liste et ne les accepte que si le client a déclaré
  l'extension MCP Apps à `initialize` (mémorisé par connexion,
  `OAuthGrant.appsUi`) ;
- les droits de la vue (`canEdit`, `actions`, destinataire masqué, ticket)
  voyagent dans `_meta.otabill` du résultat, que l'hôte remet à la vue et non
  au modèle ;
- `confirm_document` exige ce ticket : HMAC (`PUBLIC_LINK_SECRET`) sur la
  connexion, le document, sa version et une échéance de 30 minutes. Une
  correction change la version et invalide le ticket ;
- l'émission passe par `issueFactureIfNeeded`, l'envoi par
  `backend/src/services/documentDelivery.ts` (partagé avec les routes
  `/:id/send`), avec une clé d'idempotence par version : un double clic
  n'envoie qu'un email. Le destinataire est l'email de la fiche client.

Trois gardes ne dépendent pas de l'hôte (audit de décembre 2026, IA-01) :

- **Fiche à vérifier.** Un client créé par l'assistant ne reçoit aucun envoi
  depuis une connexion tant que l'utilisateur n'a pas vérifié sa fiche dans
  OtaBill. La fiche affiche un bandeau « Fiche à vérifier » avec l'adresse ;
  « J'ai vérifié cette fiche » (`POST /api/clients/:id/review`) ou une
  correction de la fiche lève la garde. Ces routes n'acceptent qu'une session
  OtaBill, jamais un jeton de connexion. D'ici là `confirm_document` refuse
  l'envoi, et l'aperçu propose « Vérifier la fiche » au lieu de « Confirmer
  l'envoi ». Sans cette garde, une connexion pouvait créer une fiche avec
  l'adresse de son choix puis lui écrire au nom du compte.
- **Avis au titulaire.** Chaque émission ou envoi confirmé depuis un aperçu
  déclenche un e-mail au titulaire du compte (`assistantActionEmails.ts`) :
  document, montant, destinataire masqué, nom de l'application, et la marche
  à suivre si ce n'est pas lui (retirer l'accès dans Réglages). L'avis part
  après le geste et ne le conditionne pas.
- **Plafond des gestes.** 50 émissions et envois par jour et par connexion
  (`MCP_ACT_DAILY_LIMIT`), essais refusés compris, en plus des plafonds
  d'écriture et des 100 e-mails par jour du compte.

Un client sans MCP Apps garde le comportement précédent : brouillon créé,
lien vers OtaBill.

Un outil ajouté à Otarie n'est **pas** exposé en MCP tant qu'il n'est pas
classé dans `TOOL_META` (`backend/src/services/mcp/server.ts`) ; un test échoue
si ce classement manque. Tout nouvel outil d'écriture exige d'abord la revue
décrite dans [ai-safety.md](ai-safety.md).

## Frontière de données

Avec une connexion MCP, les résultats d'outils partent chez le fournisseur de
l'assistant **que l'utilisateur a lui-même choisi et autorisé**. OtaBill
n'est pas partie à cette relation, mais doit l'indiquer dans sa politique de
confidentialité avant l'ouverture à des comptes clients.

## Architecture

- **Transport** : Streamable HTTP sans état. `POST /mcp` reçoit un message
  JSON-RPC et répond en JSON ; pas de flux SSE, pas de session serveur, donc
  aucune affinité entre instances. Méthodes : `initialize`, `ping`,
  `tools/list`, `tools/call`, `resources/list`, `resources/read`. Versions de protocole acceptées :
  2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05.
- **Autorisation** : serveur OAuth 2.1 intégré (`backend/src/services/oauth.ts`,
  `backend/src/routes/oauth.ts`), conforme à la spécification d'autorisation
  MCP :
  - découverte : `/.well-known/oauth-protected-resource` (RFC 9728, annoncée
    dans l'en-tête `WWW-Authenticate` du 401) et
    `/.well-known/oauth-authorization-server` (RFC 8414) ;
  - inscription dynamique des clients (RFC 7591) : `POST /api/oauth/register` ;
  - ou document de métadonnées de client (CIMD) : le `client_id` est une URL
    `https` que le serveur lit, au plus une fois par heure
    (`backend/src/services/oauthClientMetadata.ts`) ;
  - consentement : page `/oauth/authorize` de la SPA, sous session OtaBill
    (styles scopés dans `src/styles/connect.css`, partagés avec la section
    « Applications connectées » des Réglages) ;
  - jetons : `POST /api/oauth/token`, révocation `POST /api/oauth/revoke`.
- **Modèle** (`OAuthClient`, `OAuthGrant`, `OAuthAuthorizationCode`,
  `OAuthToken`) : une ligne `OAuthGrant` = une application connectée d'un
  utilisateur.

## Garde-fous

- Clients publics uniquement, PKCE S256 obligatoire, aucun secret client.
- Jetons opaques, stockés hachés (SHA-256) comme les sessions : accès 1 heure,
  rafraîchissement 30 jours à usage unique. Rejouer un code d'autorisation, ou
  un rafraîchissement déjà utilisé depuis plus de 60 secondes, révoque toute
  l'autorisation.
- Réponse de rotation perdue (audit de décembre 2026, IA-04) : dans les
  60 secondes, rejouer le même rafraîchissement rend la paire déjà émise au
  lieu d'une erreur, et deux rotations simultanées reçoivent la même paire. La
  paire suivante est gardée chiffrée sur la ligne du jeton tourné
  (`OAuthToken.replayCipher`, AES-256-GCM, clé dérivée du jeton présenté, que
  la base ne contient pas), puis effacée par le ménage périodique.
- Durée maximale d'une application connectée : `OAUTH_GRANT_MAX_AGE_DAYS`
  (90 jours) depuis l'accord de l'utilisateur, que l'usage ne prolonge pas.
  Aucun jeton n'est émis au-delà, un jeton d'accès est refusé dès que
  l'autorisation a atteint cet âge, et la rotation suivante la révoque.
  L'utilisateur relie alors l'application de nouveau ; la date figure dans
  Réglages, « Applications connectées » (« à relier le … »).
- Ménage périodique (`backend/src/services/maintenance.ts`, un passage par
  heure) : autorisations arrivées à leur âge maximal, jetons tournés ou
  périmés, codes périmés, autorisations révoquées depuis 30 jours, clients
  jamais autorisés. L'ancien ménage ne tournait qu'au hasard d'une inscription
  de client.
- Redirections : `https`, `http` en boucle locale (port libre, RFC 8252) ou
  schéma d'application ; `javascript:`, `data:`, `file:` et consorts refusés.
  Une demande dont l'adresse de retour ne correspond pas au client enregistré
  n'est jamais redirigée.
- Document de client (CIMD) : seule requête sortante déclenchée par un tiers.
  Elle exige une session OtaBill, une URL `https` sur un nom de domaine public
  (ni adresse IP, ni nom interne), des adresses résolues toutes publiques,
  aucune redirection, 5 secondes et 64 Ko au plus ; le document doit porter
  son propre `client_id`. Le nom est résolu une seule fois et la connexion
  part vers l'adresse vérifiée (`backend/src/services/publicHttp.ts`, audit
  de décembre 2026, SEC-08) : un domaine qui change de réponse entre la
  vérification et la connexion n'atteint pas le réseau interne. Volume borné (audit de décembre 2026, IA-05) :
  60 lectures de l'écran par minute et par adresse IP, 10 documents lus par
  compte et par tranche de 10 minutes (compteur en base), et une adresse qui
  n'a rien donné n'est pas relue pendant 10 minutes.
- Identité de l'application : le nom qu'un client se donne est libre (n'importe
  qui peut s'inscrire sous le nom « Claude »). L'écran de consentement met
  donc en titre la destination de l'accès (le domaine de l'adresse de retour,
  ou « une application de cet appareil » pour une boucle locale) et présente
  le nom comme « déclaré, non vérifié » (`src/utils/oauthIdentity.js`). La
  liste des applications connectées affiche la même destination à côté du nom.
- L'écran de consentement affiche le compte, les droits et la destination du
  retour ; la décision est protégée par la garde d'origine (CSRF) et
  revalidée entièrement côté serveur. L'utilisateur peut accorder moins que
  demandé, jamais plus ; la création, et l'émission ou l'envoi depuis
  l'aperçu, ne sont accordés que sur deux choix explicites distincts.
- Une réinitialisation de mot de passe révoque toutes les applications
  connectées, en même temps que les sessions.
- Chaque requête MCP revérifie le jeton, la révocation, le statut du compte et
  la vérification d'email. Un compte suspendu perd l'accès immédiatement.
- Isolation : chaque outil filtre par `userId` ; test d'intégration à deux
  tenants (`backend/src/integration/mcp.integration.ts`) avec le client MCP
  officiel.
- Limites : `MCP_RATE_LIMIT_MAX` requêtes par minute et par autorisation
  (120 par défaut), 10 inscriptions de client et 60 échanges de jeton par
  minute et par IP.
- Journal : méthode et nom d'outil par requête, jamais d'arguments ni de
  résultats.

## Activation en production

1. Appliquer les migrations `20261214090000_mcp_oauth` et
   `20261214170000_mcp_apps_ui` (déploiement normal).
2. Définir `MCP_ENABLED=true` dans `.env`. Sans cette variable, la production
   reste fermée : `/mcp`, la découverte et `/api/oauth/*` répondent 404.
3. Vérifier que `FRONTEND_URL` est l'URL publique exacte (elle sert d'émetteur
   OAuth et d'adresse de ressource).
4. Cloudflare : les clients MCP ne sont pas des navigateurs. Exclure `/mcp`,
   `/api/oauth/token`, `/api/oauth/register`, `/api/oauth/revoke` et
   `/.well-known/oauth-*` des défis anti-bot (Bot Fight Mode, JS challenge,
   « Under attack ») et de tout cache.
5. Contrôles :

```bash
curl -s https://<domaine>/.well-known/oauth-protected-resource/mcp
curl -s https://<domaine>/.well-known/oauth-authorization-server
curl -si -X POST https://<domaine>/mcp | grep -i www-authenticate
```

   Puis connecter un vrai client (tableau ci-dessus), demander « Qui me doit
   de l'argent ? », vérifier la ligne dans Réglages et la déconnecter.

## Tests

```bash
cd backend
npm test                      # protocole, routes, validation OAuth
RUN_DB_INTEGRATION=1 npm run test:integration   # parcours complet, client MCP officiel
```

## Limites connues et suites prévues

- Pas de ressources ni de prompts MCP, pas de sortie structurée.
