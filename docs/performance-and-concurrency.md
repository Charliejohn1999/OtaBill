# Performance API, PDF et concurrence d'édition

## Contrats de pagination

La SPA utilise `GET /api/clients/page`, `GET /api/devis/page` et
`GET /api/factures/page`. Les paramètres acceptés sont `limit` (1–100),
`cursor`, `search`, `status` pour les documents, `uninvoiced` pour les devis,
et `sort` (`created_desc` ou `created_asc`). Le curseur opaque encode la paire stable `(createdAt, id)` et
le sens du tri ; il doit être renvoyé sans modification.

Les réponses ont la forme `{ items, nextCursor }`. Les pages sont toujours
filtrées par le `userId` authentifié. Les index PostgreSQL tenant+date+id de la
migration `20260712220000_pagination_dashboard_indexes` servent ce parcours.
Les anciens endpoints retournant un tableau restent transitoirement présents,
mais aucun nouveau consommateur ne doit les utiliser.

`GET /api/dashboard/summary` calcule en base les compteurs, montants payés et
impayés, retards, six mois de chiffre d'affaires, mouvements récents et meilleurs
clients. Les chiffres ne dépendent donc jamais de la page actuellement chargée.
Il fournit aussi le bloc « À faire » (`todo` : factures en retard, devis qui
expirent sous 7 jours, devis acceptés sans facture) et le total des retards
(`overdue`). Le retard a une seule définition (`backend/src/domain/followUp.ts`),
partagée avec le filtre `status=en retard` de `GET /api/factures/page` ; pour
les factures, `status` filtre le statut affiché (« émise » et « envoyée »
excluent les factures dont l'échéance est passée).

## Liens profonds

Après connexion, seules 50 ressources de chaque type sont chargées. Une URL
directe vers un client, devis ou facture plus ancien appelle son endpoint `/:id`
et charge aussi son client si nécessaire. Il ne faut pas réintroduire un
chargement exhaustif pour résoudre une route.

## Écrans au-delà des documents chargés

Un écran ne déduit jamais une règle des seuls documents chargés (audit de
décembre 2026, FE-01) : il demande au serveur ce dont il a besoin.

- Chaque devis porte `invoice` (`{ id, number, status }` ou `null`), la facture
  qui en est née. « Déjà facturé » se lit avec `src/utils/quoteInvoice.js`
  (facture chargée d'abord, sinon ce lien), jamais avec `factures.find` seul.
- `GET /api/devis/page?status=accepté&uninvoiced=true` renvoie les devis
  acceptés sans facture, quel que soit leur âge : c'est la liste « Devis
  source » de l'éditeur de facture.
- Chaque devis et chaque facture porte `clientName` : une ligne ou une carte
  nomme son client même si la fiche n'est pas chargée. L'éditeur de facture
  charge la fiche du client par son identifiant quand il en a besoin.
- Le suivi financier affiche les totaux du serveur et charge la suite d'une
  colonne page par page (`status` de la colonne), fusionnée dans l'état global.

Test de référence : un compte de 200 devis dans
`backend/src/integration/audit2026.integration.ts` (FE-01).

Un rechargement (F5) d'une page interne attend la vérification de session
(`/auth/me`) au lieu de rediriger vers la connexion : l'utilisateur reste sur la
page rechargée.

## Limites d'authentification

`/api/auth/*` est limité à 10 requêtes par minute et par IP pour les routes
anonymes sensibles (connexion, inscription, mots de passe, e-mails). `/auth/me`
et `/auth/logout` exigent déjà une session et ne sont pas comptés : un
utilisateur qui recharge plusieurs pages ou enregistre ses réglages ne doit
jamais être déconnecté par la limite.

## Fluidité du rendu

Aucune animation infinie au repos dans l'application connectée. Une animation
en boucle sur un élément flouté ou sur du SVG force un redessin à chaque image :
l'orbe Otarie animée en permanence occupait ~85 % du CPU d'un portable moyen
(mesure CPU x4 : 2,6 s de rendu toutes les 3 s au repos, défilement à 38 img/s ;
après correction, 0 ms et 61 img/s). L'orbe s'anime seulement quand Otarie
travaille ou au survol, et jamais avec `prefers-reduced-motion`.

## Chargement du frontend

Le bundle initial ne contient que le socle (React, routeur, tableau de bord) :
les autres pages sont chargées à la demande (`React.lazy` dans `App.jsx`) et
préchargées en tâche de fond une fois l'utilisateur connecté, avec pdf.js et son
worker. JSZip n'est chargé qu'à l'export groupé. Mesure : bundle initial
933 Ko → 360 Ko (270 → 110 Ko compressés).

Les listes devis / factures ne construisent qu'une variante, bureau ou mobile
(`useMediaQuery`, mêmes seuils que `p1-lists.css`), au lieu des deux dont une
masquée en CSS.

## Édition et autosave

Chaque devis et facture porte une `version`. Un `PUT` de brouillon sans version
retourne `428 VERSION_REQUIRED`; une version dépassée retourne
`409 VERSION_CONFLICT`. Le backend compare et incrémente la version dans la
même transaction que le remplacement des lignes.

Chaque éditeur possède une file de sauvegarde séquentielle. Les autosaves en
attente sont coalescées vers la saisie la plus récente ; une sauvegarde manuelle
n'est jamais remplacée par un timer. L'interface expose `dirty`, `saving`,
`saved` et `error`, permet de réessayer et avertit avant fermeture/rechargement
d'une page sale. Un conflit n'est jamais transformé en succès local.

Émission d'une facture depuis l'éditeur : elle s'exécute dans une section
exclusive de la file (`queue.exclusive`). L'enregistrement déjà parti se
termine d'abord, l'éditeur enregistre l'état courant, puis émet en donnant la
version que cet enregistrement vient de rendre (`POST /factures/:id/issue` avec
`expectedVersion`). Aucun enregistrement automatique ne part pendant ce temps :
il arrivait sur une facture verrouillée et affichait une erreur alors que rien
n'était perdu. Si la version a changé entre-temps, le serveur répond
`409 VERSION_CONFLICT` sans rien émettre ; sans `expectedVersion`, la commande
se comporte comme avant.

## Délai des appels au serveur

Tout appel du frontend passe par `src/utils/fetchWithTimeout.js` : API
(`request`), rendu et aperçu PDF, page publique. Sans réponse complète (corps
compris) dans le délai, la requête est annulée (`AbortController`) et l'écran
reçoit une erreur `code: "TIMEOUT"` avec un message qui dit quoi faire.

| Appel | Délai |
|---|---|
| Par défaut | 30 s |
| Émission, envoi d'e-mail, paiement, avoir, conversion groupée | 60 s |
| Brouillon de devis rédigé par l'assistant | 130 s |

Ces délais restent au-dessus de ceux que le serveur applique lui-même (rendu
PDF 15 s, fournisseur d'e-mail 10 s, modèle 120 s au plus), pour que son
message d'erreur arrive en premier. Après un délai dépassé sur un `POST`, le
message invite à vérifier que l'action n'a pas déjà été prise en compte avant
de recommencer ; pour une lecture ou un enregistrement, à réessayer. Une
coupure réseau donne « Connexion au serveur impossible » (`code: "NETWORK"`).
L'annulation demandée par un écran (saisie plus récente) reste une
`AbortError`. Le flux de conversation d'Otarie n'a pas de délai global : il
se lit au fil de l'eau et s'arrête avec son bouton.

## Capacité PDF

Les éditeurs attendent 0,7 seconde après la dernière saisie avant un aperçu (la page Apparence 1,2 s) et annulent la requête précédente.
Fastify limite les appels par utilisateur (`src/utils/pdfRateLimit.ts`) avec
deux compteurs : `PDF_RATE_LIMIT_MAX` (30 par minute par défaut) pour les PDF de
documents, et 4 fois cette valeur pour les aperçus de l'éditeur, qui suivent la
saisie et sortent souvent du cache. Fastify balaie les buckets expirés et met en cache uniquement
les previews selon `userId + SHA-256(payload)`. Le cache LRU est borné par :

- `PDF_PREVIEW_CACHE_MAX_ENTRIES` (16 par défaut) ;
- `PDF_PREVIEW_CACHE_MAX_BYTES` (32 Mio) ;
- `PDF_PREVIEW_CACHE_TTL_MS` (30 secondes).

FastAPI exécute WeasyPrint hors de l'event loop et le sémaphore
`PDF_MAX_CONCURRENCY` vaut 2 par défaut. Ces limites sont par instance. Elles
correspondent au déploiement VPS mono-instance actuel ; avant toute réplication,
il faudra une admission globale et des métriques inter-instances.
