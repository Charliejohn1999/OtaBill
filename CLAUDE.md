# OtaBill — Guide Claude Code

SaaS de facturation / devis pour freelances et petites entreprises, avec assistant IA (Otarie IA).

## Stack

| Couche | Techno |
|---|---|
| Frontend | React 19 SPA, Vite 6, Tailwind CSS 3.4, shadcn/ui + Radix UI, Lucide icons |
| Backend | Fastify 5, TypeScript 5.7 strict |
| DB | PostgreSQL 16 via Prisma 6.19 |
| PDF | Fastify -> pdf-service FastAPI -> WeasyPrint/Jinja |
| AI | Ollama (Hermes 3), custom tool registry |
| Deploy | Docker multi-container (Nginx, Fastify, Postgres, pdf-service, Ollama) |

## Commandes

```bash
# Frontend (racine)
npm run dev          # Vite dev server
npm run build        # Production build
npm run test         # Vitest

# Backend (backend/)
npm run dev              # tsx watch
npm run test             # Node test runner
npm run build            # tsc
npm run prisma:migrate   # Prisma migrate dev
npm run prisma:generate  # Prisma generate

# PDF service (pdf-service/)
pytest                   # Mapper + rendu si WeasyPrint disponible
pytest tests/test_context.py
```

## Conventions — toujours respecter

1. **Sentence case partout** — boutons, titres, menus, en-têtes de tableau. Le nom produit est **OtaBill**, l'assistant est **Otarie IA**.
2. **Pas d'emoji** dans l'UI ni dans le code. La personnalite vient de la mascotte, des couleurs et du motion.
3. **Tokens semantiques** — utiliser les variables CSS du Design System (`--brand`, `--text-body`, etc.), jamais de valeurs brutes. Voir `docs/design-system.md`.
4. **PDF** — avant toute modification du generateur PDF, lire **`docs/pdf-spec.md`** et **`docs/decisions/002-pdf-rendering-strategy.md`**. Le rendu actif est serveur, pas navigateur.
5. **UI / ecrans** — avant toute modification de composant ou d'ecran, lire **`docs/ui-conventions.md`** et **`docs/design-system.md`**.
6. **Regles metier** — numerotation, TVA, echeances, statuts : voir **`docs/business-rules.md`**.
7. **Le Design System** (`OtaBill Design System/`) est la source de verite pour l'UI. Le PDF a ses propres tokens, documentes dans `docs/pdf-spec.md`.

## Documentation detaillee

| Fichier | Contenu |
|---|---|
| `docs/architecture.md` | Structure, data model, flux |
| `docs/design-system.md` | Tokens UI (source : DS teal) |
| `docs/pdf-spec.md` | Spec du PDF facture/devis actif |
| `docs/ui-conventions.md` | Patterns d'ecran, etats, responsive |
| `docs/business-rules.md` | Numerotation, TVA, echeances, mentions |
| `docs/decisions/` | ADR — une decision architecturale par fichier |

## Fichiers cles

| Fichier | Role |
|---|---|
| `src/utils/pdfRender.js` | Routage frontend vers le rendu serveur |
| `src/utils/serverPdf.js` | Appels PDF final et preview + construction du body preview |
| `backend/src/services/pdfService.ts` | Pont Fastify -> pdf-service (Prisma/preview -> payload -> PDF) |
| `pdf-service/` | Microservice WeasyPrint (Python/FastAPI), template Jinja actif |
| `src/App.jsx` | Routeur + state global |
| `backend/prisma/schema.prisma` | Schema de donnees |
| `backend/src/domain/units.ts` | Domaine unites |
| `backend/src/domain/validity.ts` | Domaine validite devis |
| `backend/src/utils/documentNumbers.ts` | Numerotation D-/F- |
| `OtaBill Design System/tokens/` | Tokens design UI |
