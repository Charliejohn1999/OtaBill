# Connexion MCP : brancher OtaBill à Claude, ChatGPT, Codex…

OtaBill expose un serveur [MCP](https://modelcontextprotocol.io) distant. Un
assistant compatible (Claude, ChatGPT, Codex, Cursor, VS Code…) peut s'y
connecter avec le compte OtaBill de l'utilisateur, lire ses chiffres et
préparer des brouillons. Il ne peut rien créer, émettre, envoyer, modifier,
supprimer ni encaisser : le périmètre est celui d'Otarie IA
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
relances » (lecture seule), puis clique sur Autoriser. La connexion apparaît
ensuite dans Réglages, où « Déconnecter » la coupe immédiatement.

## Outils exposés

Ce sont exactement les outils d'Otarie IA
(`backend/src/services/otarie/tools.ts`), avec la même minimisation : jamais
d'email, de téléphone, d'adresse postale, d'IBAN ni de numéro d'identification
de client.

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

Une proposition renvoie un lien OtaBill (`/devis/nouveau?brouillon=…`,
`/factures/<id>?relance=1`, `/factures/nouvelle?devis=…`). L'utilisateur
l'ouvre, vérifie et valide lui-même ; le lien survit à l'écran de connexion.

Un outil ajouté à Otarie n'est **pas** exposé en MCP tant qu'il n'est pas
classé dans `TOOL_META` (`backend/src/services/mcp/server.ts`) ; un test échoue
si ce classement manque. Tout outil d'écriture exige d'abord la revue décrite
dans [ai-safety.md](ai-safety.md).

## Frontière de données

Avec une connexion MCP, les résultats d'outils partent chez le fournisseur de
l'assistant **que l'utilisateur a lui-même choisi et autorisé**. OtaBill
n'est pas partie à cette relation, mais doit l'indiquer dans sa politique de
confidentialité avant l'ouverture à des comptes clients.

## Architecture

- **Transport** : Streamable HTTP sans état. `POST /mcp` reçoit un message
  JSON-RPC et répond en JSON ; pas de flux SSE, pas de session serveur, donc
  aucune affinité entre instances. Versions de protocole acceptées :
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
  - consentement : page `/oauth/authorize` de la SPA, sous session OtaBill ;
  - jetons : `POST /api/oauth/token`, révocation `POST /api/oauth/revoke`.
- **Modèle** (`OAuthClient`, `OAuthGrant`, `OAuthAuthorizationCode`,
  `OAuthToken`) : une ligne `OAuthGrant` = une application connectée d'un
  utilisateur.

## Garde-fous

- Clients publics uniquement, PKCE S256 obligatoire, aucun secret client.
- Jetons opaques, stockés hachés (SHA-256) comme les sessions : accès 1 heure,
  rafraîchissement 30 jours à usage unique. Rejouer un rafraîchissement déjà
  utilisé (hors 60 secondes de tolérance) ou un code d'autorisation révoque
  toute l'autorisation.
- Redirections : `https`, `http` en boucle locale (port libre, RFC 8252) ou
  schéma d'application ; `javascript:`, `data:`, `file:` et consorts refusés.
  Une demande dont l'adresse de retour ne correspond pas au client enregistré
  n'est jamais redirigée.
- Document de client (CIMD) : seule requête sortante déclenchée par un tiers.
  Elle exige une session OtaBill, une URL `https` sur un nom de domaine public
  (ni adresse IP, ni nom interne), des adresses résolues toutes publiques,
  aucune redirection, 5 secondes et 64 Ko au plus ; le document doit porter
  son propre `client_id`.
- L'écran de consentement affiche le compte, les droits et la destination du
  retour ; la décision est protégée par la garde d'origine (CSRF) et
  revalidée entièrement côté serveur. L'utilisateur peut accorder moins que
  demandé, jamais plus.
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

1. Appliquer la migration `20261214090000_mcp_oauth` (déploiement normal).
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
