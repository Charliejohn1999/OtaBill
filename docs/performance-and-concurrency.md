# Performance API, PDF et concurrence d'édition

## Contrats de pagination

La SPA utilise `GET /api/clients/page`, `GET /api/devis/page` et
`GET /api/factures/page`. Les paramètres acceptés sont `limit` (1–100),
`cursor`, `search`, `status` pour les documents, et `sort` (`created_desc` ou
`created_asc`). Le curseur opaque encode la paire stable `(createdAt, id)` et
le sens du tri ; il doit être renvoyé sans modification.

Les réponses ont la forme `{ items, nextCursor }`. Les pages sont toujours
filtrées par le `userId` authentifié. Les index PostgreSQL tenant+date+id de la
migration `20260712220000_pagination_dashboard_indexes` servent ce parcours.
Les anciens endpoints retournant un tableau restent transitoirement présents,
mais aucun nouveau consommateur ne doit les utiliser.

`GET /api/dashboard/summary` calcule en base les compteurs, montants payés et
impayés, retards, six mois de chiffre d'affaires, mouvements récents et meilleurs
clients. Les chiffres ne dépendent donc jamais de la page actuellement chargée.

## Liens profonds

Après connexion, seules 50 ressources de chaque type sont chargées. Une URL
directe vers un client, devis ou facture plus ancien appelle son endpoint `/:id`
et charge aussi son client si nécessaire. Il ne faut pas réintroduire un
chargement exhaustif pour résoudre une route.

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

## Capacité PDF

Le frontend attend 1,2 seconde avant un aperçu et annule la requête précédente.
Fastify limite les appels, balaie les buckets expirés et met en cache uniquement
les previews selon `userId + SHA-256(payload)`. Le cache LRU est borné par :

- `PDF_PREVIEW_CACHE_MAX_ENTRIES` (16 par défaut) ;
- `PDF_PREVIEW_CACHE_MAX_BYTES` (32 Mio) ;
- `PDF_PREVIEW_CACHE_TTL_MS` (30 secondes).

FastAPI exécute WeasyPrint hors de l'event loop et le sémaphore
`PDF_MAX_CONCURRENCY` vaut 2 par défaut. Ces limites sont par instance. Elles
correspondent au déploiement VPS mono-instance actuel ; avant toute réplication,
il faudra une admission globale et des métriques inter-instances.
