# Architecture OtaBill

## Vue d'ensemble

```mermaid
flowchart LR
  Browser["Navigateur / React SPA"] -->|HTTPS, cookie httpOnly| Edge["Cloudflare → Nginx non-root"]
  Edge -->|/api/*| API["Fastify TypeScript non-root"]
  API -->|Prisma| DB[("PostgreSQL 16")]
  API -->|Contrat PDF v2 interne| PDF["FastAPI / WeasyPrint non-root"]
  API -->|Brouillons IA bornés| LLM["Ollama / Hermes"]
  API -->|HTTPS| Email["Resend ou Postmark"]
  Backup["Dump + rclone + restore check"] --> DB
  Backup --> Offsite["Stockage hors site chiffré"]
```

Le frontend est une SPA React servie par Nginx. Le backend est un serveur Fastify TypeScript. L'authentification navigateur utilise le cookie httpOnly `otabill_session`. Les donnees applicatives sont dans PostgreSQL via Prisma. Les PDF sont rendus par le microservice Python `pdf-service/` avec WeasyPrint ; le frontend ne contient plus de moteur PDF jsPDF actif. Ollama et le service PDF sont deux dépendances indépendantes du backend : le PDF n'appelle jamais le LLM.

## Arborescence

```text
/
├── src/                         # Frontend React (JSX, Vite)
│   ├── components/              # Composants partages, editeurs, preview PDF canvas
│   ├── pages/                   # Ecrans (Dashboard, Clients, DevisEditor, FactureEditor, Apparence...)
│   ├── modals/                  # ClientModal, ConfirmModal, PaymentModal, PdfPreviewModal...
│   ├── utils/                   # api.js, documentSettings.js, pdfRender.js, serverPdf.js, units.js...
│   ├── data/                    # theme.js (tokens light/dark legacy), mock.js
│   ├── design-system/           # Point d'entree du DS
│   ├── hooks/                   # garde de modifications non enregistrées
│   └── App.jsx                  # Routeur SPA + state global
├── backend/
│   ├── src/
│   │   ├── routes/              # auth, clients, devis, factures, services, documentSettings, ai, search, vat
│   │   ├── domain/              # money, units, validity, vat
│   │   ├── countries/           # country packs, dont CH pour QR-facture
│   │   ├── services/            # pdfService, Ollama integration
│   │   ├── tools/               # Contrat et unique outil IA draft_devis
│   │   ├── utils/               # documentNumbers, serialization, http
│   │   └── plugins/             # Prisma plugin Fastify
│   └── prisma/schema.prisma     # Schema de donnees
├── pdf-service/                 # FastAPI + WeasyPrint + template Jinja PDF
├── scripts/                     # Déploiement, sauvegarde, restore et gates infra
├── docker-compose.yml           # Réseaux internes, limites, healthchecks, migration one-shot
├── OtaBill Design System/       # DS actif (tokens, composants, logos), sans prototypes landing dupliqués
└── docs/                        # Documentation interne
```

## Data model

Defini dans `backend/prisma/schema.prisma`. PostgreSQL.

### Entites principales

| Modele | Role | Relations cles |
|---|---|---|
| **User** | Emetteur / compte. Infos societe, bancaires, TVA, pays, devise | Possede tout |
| **Client** | Destinataire | Lie a User. Adresse, contact, SIRET, TVA |
| **Devis** | Devis / estimation versionné | Client, User, DevisLine[], Facture?, pdfSettings JSON |
| **DevisLine** | Ligne de devis | label, description, quantityMilli, unitPriceCts, unit, vatRateCode |
| **DevisAttachment** | Métadonnées et blob privé d'une pièce jointe | Ownership par devis/user, MIME réel, taille, SHA-256, clé immuable ; backend PostgreSQL actif |
| **Facture** | Facture ou avoir, état et commandes financières versionnés | Client, User, FactureLine[], Devis? source, dueDate, status, kind, pdfSettings JSON |
| **FactureLine** | Ligne de facture | label, description, quantityMilli, unitPriceCts, unit, vatRateCode |
| **LineSuggestion** | Memoire de prestations | label, description, unit, prix, historique JSON |
| **DocumentSettings** | Config PDF globale par user | Theme actif, couleur, logo, footer, RIB, mentions, toggles d'affichage |
| **AiDraft** | Brouillon IA | intent, prompt, result JSON. Staging avant conversion en Devis |
| **EmailMessage** | Outbox et historique d'envoi | tenant, clé idempotence, hash payload, provider/id, état et tentatives |
| **PublicDocumentAccess** | Accès public versionné | hash token, tenant, document, PDF exact/hash/taille, expiration/révocation |
| **DocumentEvent** | Journal métier append-only | tenant, document, type, source, clé de déduplication, métadonnées |

### Contraintes notables

- `(userId, number)` unique sur Devis et Facture. `Facture.number` est vide tant
  que la facture est un brouillon : il est attribué à l'émission
  (`Facture_number_issued_check`).
- `devisId` unique sur Facture : un devis ne produit qu'une facture source.
- `version` sur devis et facture protège les commandes concurrentes.
- `(userId, paymentIdempotencyKey)` et `(userId, creditRequestKey)` rendent les
  commandes financières rejouables sans doublon.
- Un `CHECK` PostgreSQL impose `DRAFT` tant que `issuedAt` est nul et interdit
  `PAID` sans date, moyen de paiement et identité de commande.
- Cascade delete sur les lignes ; Restrict sur Client.
- Les factures emises gardent leurs invariants d'immutabilite metier ; les avoirs reutilisent le rendu facture mais ne portent pas de section paiement QR.

## Flux principaux

### Authentification
1. `REGISTRATION_MODE=closed` bloque par défaut toute création de compte en
   production, y compris une nouvelle identité Google.
2. Quand l'inscription est ouverte, `POST /api/auth/register` crée un compte
   non vérifié sans session ; le lien email doit être consommé avant login.
3. POST `/api/auth/login` ou une identité Google existante crée un jeton de
   session opaque ; seul son hash est conservé en base.
4. Le backend pose `otabill_session` en cookie httpOnly et GET `/api/auth/me`
   recharge le profil sans utiliser de JWT ni de stockage navigateur sensible.
5. Les routes privées filtrent les ressources par `request.user.userId`. En V1,
   un utilisateur correspond à un tenant ; voir
   [Authentification et isolation](authentication-and-tenancy.md).

### Creation d'un devis
1. Frontend : `DevisEditor` gere client, lignes, validite, options PDF et preview.
2. Une file d'autosave séquentielle envoie la `version`; les `PUT` concurrents
   sont refusés par compare-and-swap au lieu d'écraser silencieusement.
3. POST `/api/devis` valide les lignes, unites, TVA, validite et genere `D-{YYYY}-{NNNN}`.
4. Prisma cree le devis et ses lignes.
5. Les lignes utilisees peuvent etre memorisees dans `LineSuggestion` via `/api/services/memorize`.
6. Le preview non enregistre passe par `POST /api/devis/preview-pdf`.

### Conversion devis → facture
1. Le devis doit etre accepte.
2. POST `/api/devis/bulk/convert` cree une facture brouillon, copie les lignes/unites/TVA et lie `devisId`.
3. La facture suit ensuite les regles de facturation, paiement et PDF.

### États et commandes financières

1. `backend/src/domain/status.ts` est la politique centrale des transitions.
2. `statusCommands.ts` applique une transition avec compare-and-swap sur
   `version` et écrit `STATUS_CHANGED` dans la même transaction.
3. L'émission est la seule commande `DRAFT → ISSUED`; l'envoi email effectue
   ensuite `ISSUED → SENT` sans modifier le document figé.
4. `payments.ts` implémente uniquement le règlement intégral idempotent via
   `POST /api/factures/:id/pay`.
5. `credits.ts` verrouille l'original, réserve cumulativement l'avoir, utilise
   le même pipeline d'émission, puis annule l'original seulement lorsque les
   avoirs émis couvrent son total.

Les routes génériques ne contournent pas ces cas d'usage : émission, paiement
et annulation financière exigent leur commande dédiée.

### Generation PDF
1. PDF final : `GET /api/devis/:id/pdf` ou `GET /api/factures/:id/pdf`.
2. Live preview : `POST /api/devis/preview-pdf` ou `POST /api/factures/preview-pdf`.
3. `backend/src/services/pdfService.ts` charge les settings, applique les overrides document, construit TVA, bank/footer/logo/style/mentions et `paymentSection` CH si applicable.
4. Les previews identiques utilisent un cache LRU court, borné par tenant,
   hash, nombre et octets ; les PDF émis ne passent jamais par ce cache.
5. `pdf-service/app.py` valide `RenderRequest`, borne la concurrence WeasyPrint,
   `context.py` mappe et formate, puis `render.py` rend `templates/devis.html.j2`.
6. Le frontend affiche le Blob via `PdfCanvasPreview` ou `PdfPreviewModal`.

### Listes et dashboard

1. La SPA charge une première page de 50 clients, devis et factures.
2. `/api/{clients|devis|factures}/page` applique tenant, recherche, statut,
   tri et curseur `(createdAt,id)` côté PostgreSQL.
3. `/api/dashboard/summary` agrège tout le tenant indépendamment des pages.
4. Une route directe hors première page charge seulement la ressource ciblée.

Voir [performance et concurrence](performance-and-concurrency.md).

### Pièces jointes

1. Le frontend envoie le fichier encodé à la route authentifiée du devis.
2. Fastify vérifie base64, taille, signature binaire, MIME, extension et nom.
3. `PostgresAttachmentStorage` réserve transactionnellement les quotas du
   tenant et du devis, puis stocke bytes, SHA-256 et clé privée immuable.
4. Le téléchargement recontrôle taille/hash et ownership. Seules les images
   passives sont inline ; PDF et HEIC sont forcés en téléchargement.
5. R2 est une cible de migration documentée, pas un backend actif. Voir
   [politique de stockage](storage.md).

### Envoi email et accès public

1. La modale frontend crée une clé par intention et appelle
   `POST /api/{devis|factures}/:id/send` avec `Idempotency-Key`.
2. Le backend crée transactionnellement l'accès public versionné et la ligne
   d'outbox `EmailMessage(queued)`.
3. La ligne est réservée en `sending`, puis le mailer HTTP appelle Resend ou
   Postmark avec timeout borné.
4. L'outbox devient `sent`, `failed` ou `unknown`; un replay ne peut pas doubler
   un envoi accepté ou ambigu.
5. Le destinataire ouvre `/p/:token`; Fastify résout le hash dans
   `PublicDocumentAccess` en contrôlant tenant, expiration et révocation.
6. Les webhooks provider, authentifiés et dédupliqués, alimentent la timeline
   `DELIVERED` / `OPENED` / `BOUNCED`.

### AI — draft de devis
1. POST `/api/ai/draft-devis` avec un prompt en langage naturel.
2. Le backend retire les identifiants personnels détectables, impose la devise
   du compte et refuse toute devise étrangère sans conversion explicite.
3. Le registre interne lecture seule appelle Ollama/Hermes 3 ; aucune route
   générique `/api/tools` et aucun outil d'écriture ne sont exposés.
4. La réponse est reconstruite et validée par Zod, puis stockée dans `AiDraft`.
5. L'utilisateur ouvre l'éditeur, choisit le client et sauvegarde via le cas
   d'usage `POST /api/devis` normal. Alors seulement le brouillon est associé.

Voir [périmètre et garde-fous IA](ai-safety.md).

### Déploiement et signaux opérateurs

1. `scripts/deploy.sh` construit un tag issu du commit, vérifie un dump puis
   exécute le service one-shot `migrate`.
2. Les conteneurs applicatifs sont non-root, read-only avec `/tmp` borné, sans
   capabilities Linux et sous limites CPU/RAM/PID.
3. `edge`, `app_internal`, `data_internal` et `egress` séparent exposition,
   service PDF, base et sorties nécessaires. PostgreSQL, backend et Ollama sont
   liés uniquement à loopback côté hôte ; Nginx est l'entrée publique.
4. `/health` est une liveness ; `/ready` contrôle DB, historique complet des
   migrations, PDF et email. `/metrics` publie des routes-template sans PII.
5. Nginx porte CSP/HSTS/cache et Cloudflare termine TLS selon le
   [runbook dédié](security-headers-cloudflare.md).

Voir [déploiement](deployment.md) et [observabilité](observability.md).

### Tenant et rétention

La V1 est strictement solo : `User = tenant`. Les clés étrangères empêchent
une suppression utilisateur de cascader vers devis/factures ; une clôture passe
par suspension puis traitement explicite des obligations de conservation. Voir
[Tenant V1 et rétention](tenant-v1-and-retention.md). `Organization` ne sera
introduit qu'avant une offre équipe, pas comme abstraction anticipée.

## API routes

| Route | Methodes | Role |
|---|---|---|
| `/api/auth/*` | POST login/register/logout, GET me | Auth + session |
| `/api/clients` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD clients |
| `/api/devis` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD devis |
| `/api/devis/:id/pdf` | GET | PDF final devis |
| `/api/devis/preview-pdf` | POST | Preview PDF devis non enregistre |
| `/api/devis/bulk/status` | PATCH | Maj statut en masse |
| `/api/devis/bulk/convert` | POST | Conversion devis → factures |
| `/api/factures` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD factures |
| `/api/factures/:id/pdf` | GET | PDF final facture/avoir |
| `/api/factures/preview-pdf` | POST | Preview PDF facture non enregistree |
| `/api/factures/:id/status` | PATCH | Transition non financière autorisée + version optimiste |
| `/api/factures/:id/pay` | POST | Règlement intégral idempotent |
| `/api/factures/:id/avoir` | POST | Réservation et émission d'un avoir idempotent |
| `/api/factures/bulk/status` | PATCH | Transitions non financières atomiques en masse |
| `/api/services` | GET, GET/:id, DELETE/:id | Suggestions de lignes |
| `/api/services/:id/favorite` | PATCH | Toggle favori |
| `/api/services/:id/hide` | PATCH | Toggle masque |
| `/api/services/memorize` | POST | Enregistrer lignes utilisees |
| `/api/settings/documents` | GET, PUT | Config PDF globale |
| `/api/vat/rates` | GET | Taux TVA disponibles |
| `/api/ai/drafts` | GET, GET/:id | Brouillons IA |
| `/api/ai/draft-devis` | POST | Generer un brouillon |
| `/api/ai/line` | POST | Suggestion de lignes IA strictement validée |
| `/api/ai/drafts/:id/use` | PATCH | Associer après création réelle du devis |
| `/api/search` | GET | Recherche documents |

## Migration du Design System

La migration du DS (`OtaBill Design System/`) vers les ecrans se fait par phases :

- **P0 (fait)** : fondations transverses (Topbar, Toast, Loader, Dialog, Modales). Voir `docs/design-system-p0-components.md`.
- **P1+** : pages metier (Clients, Devis, Factures, Editeurs) — encore partiellement sur les tokens legacy de `src/data/theme.js`.
