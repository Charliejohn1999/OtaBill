# Architecture OtaBill

## Vue d'ensemble

```
┌─────────────┐       REST /api/*       ┌──────────────┐       Prisma       ┌────────────┐
│  React SPA  │ ◄──────────────────────► │  Fastify API │ ◄────────────────► │ PostgreSQL │
│  (Vite)     │       JWT auth          │  (TypeScript) │                    └────────────┘
└──────┬──────┘                         └──────┬───────┘
       │                                       │
       │ jsPDF (navigateur)              HTTP   │
       │ → PDF 100 % client-side         ┌─────▼──────┐
       │                                 │   Ollama    │
       │                                 │ (Hermes 3)  │
       │                                 └────────────┘
```

Le frontend est une SPA React servie par Nginx. Le backend est un serveur Fastify. Le PDF est genere entierement dans le navigateur via jsPDF — aucun rendu serveur.

## Arborescence

```
/
├── src/                         # Frontend React (JSX, pas de TypeScript)
│   ├── components/   (18)       # Composants partages (Sidebar, Topbar, PdfLivePreview…)
│   ├── pages/        (11)       # Ecrans (Dashboard, Clients, DevisEditor, FactureEditor…)
│   ├── modals/       (5)        # ClientModal, ConfirmModal, PaymentModal, PdfPreviewModal, BulkConfirmModal
│   ├── utils/                   # generatePdf.js, api.js, documentSettings.js, bulkPdf.js
│   ├── data/                    # theme.js (tokens light/dark legacy), mock.js
│   ├── design-system/           # Point d'entree du DS (index.js + styles.css)
│   ├── hooks/                   # usePersistedState.js
│   ├── styles/                  # p0-foundations.css, p1-lists.css
│   └── App.jsx                  # Routeur SPA + state global (useState)
├── backend/
│   ├── src/
│   │   ├── routes/              # auth, clients, devis, factures, services, documentSettings, ai, search
│   │   ├── tools/               # Registre d'outils AI (definitions/, registry, types)
│   │   ├── services/            # Ollama integration
│   │   ├── utils/               # documentNumbers.ts, serialization, http
│   │   └── plugins/             # Prisma plugin Fastify
│   └── prisma/schema.prisma     # Schema de donnees
├── OtaBill Design System/       # DS autonome (tokens, composants, ui_kits, mascotte)
│   ├── tokens/                  # colors.css, typography.css, spacing.css, radii.css, shadows.css, motion.css
│   ├── components/              # forms/, display/, feedback/, navigation/, otarie/
│   ├── ui_kits/                 # dashboard/, assistant/, invoicing/
│   └── assets/                  # Logos, mascotte Otarie
└── docs/                        # Documentation interne
```

## Data model

Defini dans `backend/prisma/schema.prisma`. PostgreSQL.

### Entites principales

| Modele | Role | Relations cles |
|---|---|---|
| **User** | Emetteur / compte. Infos societe, bancaires, SIRET, TVA | Possede tout |
| **Client** | Destinataire | Lie a User. Champs : name, type, contact, email, phone, city, color |
| **Devis** | Devis / estimation | → Client, → User, → DevisLine[], → Facture? (1:1), pdfSettings JSON |
| **DevisLine** | Ligne de devis | label, description, quantity, unitPrice |
| **Facture** | Facture | → Client, → User, → FactureLine[], → Devis? (source), dueDate, paidAt, pdfSettings JSON |
| **FactureLine** | Ligne de facture | label, description, quantity, unitPrice |
| **LineSuggestion** | Memoire de prestations | label, description, unit, prix (last/min/max/avg), historique (JSON, 20 derniers) |
| **DocumentSettings** | Config PDF par user | 40+ champs : theme, couleurs, typo, marges, toggles visibilite |
| **AiDraft** | Brouillon IA | intent, prompt, result JSON. Staging avant conversion en Devis |

### Contraintes notables

- `(userId, number)` unique sur Devis et Facture — numerotation sans doublon par user
- `devisId` unique sur Facture — un devis ne produit qu'une facture
- Cascade delete sur les lignes ; Restrict sur Client (ne pas supprimer un client avec des documents)

## Flux principaux

### Authentification
1. POST `/api/auth/register` ou `/api/auth/login` → JWT (7j)
2. Token stocke en localStorage, envoye en header Authorization
3. GET `/api/auth/profile` pour charger le profil

### Creation d'un devis
1. Frontend : DevisEditor avec lignes editables
2. POST `/api/devis` → generation du numero `D-{YYYY}-{NNNN}` (retry ×3 si collision)
3. Lignes envoyees dans le body, creees en nested create Prisma
4. Les lignes utilisees sont memorisees dans LineSuggestion (`/api/services/memorize`)

### Conversion devis → facture
1. Le devis doit etre en statut `accepte`
2. POST `/api/devis/bulk/convert` avec les IDs
3. Le backend cree une Facture en `brouillon`, copie les lignes, lie via `devisId`

### Generation PDF
1. Le frontend appelle `previewDevisPdf()` ou `previewFacturePdf()` (dans `src/utils/generatePdf.js`)
2. Les settings globaux (`DocumentSettings`) sont merges avec les overrides par document (`pdfSettings` JSON)
3. jsPDF construit le document page par page (header, infos, tableau, totaux, pied de page, decorations)
4. Resultat : Blob URL affiche dans un iframe (`PdfLivePreview`) ou telecharge

### AI — draft de devis
1. POST `/api/ai/draft-devis` avec un prompt en langage naturel
2. Le backend appelle Ollama (Hermes 3) via HTTP avec le tool `draft_devis`
3. Reponse validee par Zod, stockee dans `AiDraft`
4. L'utilisateur review et peut convertir en vrai Devis via `/api/ai/drafts/:id/use`

## API routes

| Route | Methodes | Role |
|---|---|---|
| `/api/auth/*` | POST login/register, GET/PUT profile | Auth + profil |
| `/api/clients` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD clients |
| `/api/devis` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD devis |
| `/api/devis/bulk/status` | PATCH | Maj statut en masse |
| `/api/devis/bulk/convert` | POST | Conversion devis → factures |
| `/api/factures` | GET, POST, GET/:id, PUT/:id, DELETE/:id | CRUD factures |
| `/api/factures/:id/status` | PATCH | Maj statut + paiement |
| `/api/factures/bulk/status` | PATCH | Maj statut en masse |
| `/api/services` | GET, GET/:id, DELETE/:id | Suggestions de lignes |
| `/api/services/:id/favorite` | PATCH | Toggle favori |
| `/api/services/:id/hide` | PATCH | Toggle masque |
| `/api/services/memorize` | POST | Enregistrer lignes utilisees |
| `/api/settings/documents` | GET, PUT | Config PDF globale |
| `/api/ai/drafts` | GET, GET/:id | Brouillons IA |
| `/api/ai/draft-devis` | POST | Generer un brouillon |
| `/api/ai/line-suggestion` | POST | Suggestion de lignes IA |
| `/api/ai/drafts/:id/use` | POST | Convertir brouillon en devis |
| `/api/search` | GET | Recherche documents |

## Migration du Design System

La migration du DS (`OtaBill Design System/`) vers les ecrans se fait par phases :
- **P0 (fait)** : fondations transverses (Topbar, Toast, Loader, Dialog, Modales). Voir `docs/design-system-p0-components.md`.
- **P1+** : pages metier (Clients, Devis, Factures, Editeurs) — pas encore migrees, utilisent encore les anciens tokens de `src/data/theme.js`.
