# OtaBill — Guide Claude Code

SaaS de facturation / devis pour freelances et petites entreprises, avec assistant IA (Otarie IA).

## Stack

| Couche | Techno |
|---|---|
| Frontend | React 19 SPA, Vite 6, Tailwind CSS 3.4, shadcn/ui + Radix UI, Lucide icons |
| Backend | Fastify 5, TypeScript 5.7 strict |
| DB | PostgreSQL 16 via Prisma 6.19 |
| PDF | Fastify -> pdf-service FastAPI -> WeasyPrint/Jinja |
| AI | Otarie conversationnelle : fournisseur hebergé configurable (API Anthropic `@anthropic-ai/sdk` ou DeepSeek compatible OpenAI), outils de lecture + propositions ; Ollama (Hermes 3) en secours pour le brief |
| Deploy | Docker multi-container (Nginx, Fastify, Postgres, pdf-service, Ollama) |

## Commandes

```bash
# Frontend (racine)
npm run dev                  # Vite dev server
npm run build                # Production build
npm run test                 # Vitest
npm run test:coverage        # Vitest + couverture V8 (mesure, sans seuil)
npm run test:e2e             # Playwright (base PostgreSQL dediee *_e2e requise)
npm run check:reachability   # Gate CI : aucun module runtime inaccessible

# Backend (backend/)
npm run dev              # tsx watch
npm run test             # Node test runner (unitaires + API)
npm run test:coverage    # Idem + couverture (mesure, sans seuil)
npx prisma db seed       # Jeu de demonstration (compte seul en production)
npm run test:integration # Integration PostgreSQL reelle (RUN_DB_INTEGRATION=1)
npm run build            # tsc strict
npm run prisma:migrate   # Prisma migrate dev
npm run prisma:generate  # Prisma generate
npm run prisma:deploy    # Prisma migrate deploy (production, forward-only)
npm run prisma:drift     # Controle de drift schema vs base
npm run check:country    # Gate isolation Country Pack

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
8. **Invariants backend** — l'emission d'un document est explicite et atomique (`/issue`, jamais via autosave) ; les transitions d'etat passent par des commandes versionnees (compare-and-swap sur `version`, conflit = 409) ; les migrations sont forward-only, jamais de `migrate reset`/`db push` en production.
9. **Inscription fermee** par defaut en production (feature flag) ; le modele V1 est `User = tenant`. Voir `docs/authentication-and-tenancy.md`.
10. **IA bornee** — Otarie n'a que des outils de lecture (filtres par tenant) et de proposition (l'utilisateur confirme). La connexion MCP (`docs/mcp.md`, fermee par defaut en production via `MCP_ENABLED`) expose ces outils, un bilan du compte et, sous l'autorisation `otabill:write` que l'utilisateur active lui-meme, la creation de brouillons (client, devis, facture). Corriger un brouillon, emettre et envoyer ne sont pas des outils de l'assistant : ce sont deux outils reserves a l'apercu MCP Apps (`update_draft`, `confirm_document`, ce dernier sous `otabill:act` et avec un ticket signe), declenches par l'utilisateur. Aucun outil update/issue/send/delete/pay ne doit etre ouvert au modele, ni aucun autre ajoute, sans lire `docs/ai-safety.md`.

## Documentation detaillee

| Fichier | Contenu |
|---|---|
| `docs/architecture.md` | Structure, data model, flux |
| `docs/design-system.md` | Tokens UI (direction File : encre, vert sapin, statuts discrets) |
| `docs/pdf-spec.md` | Spec du PDF facture/devis actif |
| `docs/ui-conventions.md` | Patterns d'ecran, etats, responsive |
| `docs/business-rules.md` | Numerotation, TVA, echeances, mentions |
| `docs/authentication-and-tenancy.md` | Auth, inscription fermee, frontiere tenant V1 |
| `docs/ai-safety.md` | Perimetre, frontiere de donnees et garde-fous d'Otarie IA |
| `docs/privacy-subprocessors.md` | Donnees envoyees a des tiers (registre), clients particuliers, texte pour la politique de confidentialite |
| `docs/mcp.md` | Connexion MCP : serveur, OAuth, outils exposés, activation |
| `docs/storage.md` | Pieces jointes : validation, quotas, plan R2 |
| `docs/email-provider-setup.md` | Provider email, webhooks signes, identite d'envoi |
| `docs/performance-and-concurrency.md` | Pagination curseur, cache preview PDF, concurrence |
| `docs/deployment.md` | Procedure de deploiement VPS (ordre obligatoire), services facultatifs, retour arriere (`make rollback`), images publiees par la CI |
| `docs/production-validation.md` | Checklist de signoff post-deploiement |
| `docs/production-prisma-migrations.md` | Strategie migrations production (roll-forward) |
| `docs/backups.md` | Dump/restore, copie hors site chiffree et sa retention, essai de restauration, alertes de fraicheur |
| `docs/observability.md` | Readiness, metriques, Sentry, runbook |
| `docs/security-headers-cloudflare.md` | CSP/HSTS Nginx + regles Cloudflare |
| `docs/tenant-v1-and-retention.md` | Retention et suppression de tenant |
| `docs/testing-e2e.md` | Suite Playwright des parcours critiques, passage par ecran, autres controles de la CI |
| `docs/decisions/` | ADR — une decision architecturale par fichier |
| `docs/audits/` | Audit technique 2026 + plan et suivi de remediation |

## Fichiers cles

| Fichier | Role |
|---|---|
| `src/utils/pdfRender.js` | Routage frontend vers le rendu serveur |
| `src/utils/serverPdf.js` | Appels PDF final et preview + construction du body preview |
| `backend/src/services/pdfService.ts` | Pont Fastify -> pdf-service (Prisma/preview -> payload -> PDF) |
| `pdf-service/` | Microservice WeasyPrint (Python/FastAPI), template Jinja actif |
| `src/App.jsx` | Routeur + state global |
| `src/utils/saveQueue.js` | File d'autosave mono-document (coalescence, retry) |
| `backend/prisma/schema.prisma` | Schema de donnees |
| `backend/src/domain/issuance.ts` | Emission atomique (numero, snapshot, artefact PDF) |
| `backend/src/domain/status.ts` + `statusCommands.ts` | Machines d'etats devis/facture/avoir |
| `backend/src/domain/credits.ts` | Avoirs : reservation, cumul borne a 100 % |
| `backend/src/domain/sendDocument.ts` | Outbox email idempotente |
| `backend/src/domain/units.ts` | Domaine unites |
| `backend/src/services/otarie/` | Otarie IA : boucle de conversation et outils |
| `backend/src/services/mcp/server.ts` + `backend/src/services/oauth.ts` | Serveur MCP (outils d'Otarie, bilan, création de brouillons, aperçus MCP Apps) et serveur d'autorisation OAuth |
| `backend/src/domain/validity.ts` | Domaine validite devis |
| `backend/src/utils/documentNumbers.ts` | Numerotation D-/F- transactionnelle |
| `backend/src/integration/` | Tests d'integration PostgreSQL reelle |
| `e2e/` | Suite Playwright : dix parcours critiques, un passage par ecran (`screens-smoke.spec.js`, a completer pour tout nouvel ecran) |
| `scripts/deploy.sh` + `scripts/rollback.sh` | Deploiement forward-only, retour automatique sans migration, etat dans `.deploy/` |
| `OtaBill Design System/tokens/` | Tokens design UI |
