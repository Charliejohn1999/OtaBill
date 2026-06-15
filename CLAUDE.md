# OtaBill — Guide Claude Code

SaaS de facturation / devis pour freelances et petites entreprises, avec assistant IA (Otarie IA).

## Stack

| Couche | Techno |
|---|---|
| Frontend | React 19 SPA, Vite 6, Tailwind CSS 3.4, shadcn/ui + Radix UI, Lucide icons |
| Backend | Fastify 5, TypeScript 5.7 strict |
| DB | PostgreSQL 16 via Prisma 6.19 |
| PDF | jsPDF 4.2 + jspdf-autotable 5.0 (100 % client-side) |
| AI | Ollama (Hermes 3), custom tool registry |
| Deploy | Docker multi-container (Nginx, Fastify, Postgres, Ollama) |

## Commandes

```bash
# Frontend (racine)
npm run dev          # Vite dev server
npm run build        # Production build

# Backend (backend/)
npm run dev          # tsx watch
npm run test         # Node test runner
npm run build        # tsc
npm run prisma:migrate   # Prisma migrate dev
npm run prisma:generate  # Prisma generate
```

## Conventions — toujours respecter

1. **Sentence case partout** — boutons, titres, menus, en-têtes de tableau. Le nom produit est **OtaBill**, l'assistant est **Otarie IA**.
2. **Pas d'emoji** dans l'UI ni dans le code. La personnalite vient de la mascotte, des couleurs et du motion.
3. **Tokens semantiques** — utiliser les variables CSS du Design System (`--brand`, `--text-body`, etc.), jamais de valeurs brutes. Voir `docs/design-system.md`.
4. **PDF** — avant toute modification du generateur PDF, lire **`docs/pdf-spec.md`** (spec cible) et **`docs/design-system.md`** (tokens PDF).
5. **UI / ecrans** — avant toute modification de composant ou d'ecran, lire **`docs/ui-conventions.md`** et **`docs/design-system.md`**.
6. **Regles metier** — numerotation, TVA, echeances, statuts : voir **`docs/business-rules.md`**.
7. **Le Design System** (`OtaBill Design System/`) est la source de verite pour l'UI. Le PDF a ses propres tokens (bleu `#1A73E8`), documentes dans `docs/pdf-spec.md`.

## Documentation detaillee

| Fichier | Contenu |
|---|---|
| `docs/architecture.md` | Structure, data model, flux |
| `docs/design-system.md` | Tokens UI (source : DS teal) |
| `docs/pdf-spec.md` | Spec complete du PDF facture/devis (cible bleu) |
| `docs/ui-conventions.md` | Patterns d'ecran, etats, responsive |
| `docs/business-rules.md` | Numerotation, TVA, echeances, mentions |
| `docs/decisions/` | ADR — une decision architecturale par fichier |

## Fichiers cles

| Fichier | Role |
|---|---|
| `pdf-service/` | Microservice WeasyPrint (Python/FastAPI) — rendu PDF de reference, template fige |
| `backend/src/services/pdfService.ts` | Pont Fastify -> pdf-service (Prisma -> payload -> PDF) |
| `src/utils/generatePdf.js` | Ancien moteur PDF client (jsPDF) — supersede par pdf-service |
| `src/App.jsx` | Routeur + state global |
| `backend/prisma/schema.prisma` | Schema de donnees |
| `backend/src/utils/documentNumbers.ts` | Numerotation D-/F- |
| `OtaBill Design System/tokens/` | Tokens design UI |
