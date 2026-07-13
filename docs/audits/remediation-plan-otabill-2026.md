# Plan de remédiation technique OtaBill — 2026

> Source de vérité : `docs/audits/audit-technique-otabill-2026.md`, commit de départ `ffb0489b13285ce39c2a7268d5f2b26b3c36ab06`.
>
> Branche de travail : `codex/remediate-tech-audit-2026`.

## Principes d'exécution

- Conserver la SPA React, le monolithe Fastify, PostgreSQL et le service PDF FastAPI/WeasyPrint.
- Traiter les tickets dans l'ordre des dépendances ; un commit distinct par lot logique.
- Ne modifier aucune migration déjà dans le chemin canonique. Toute évolution de base reçoit une nouvelle migration roll-forward sûre.
- Ne supprimer aucune donnée et ne lancer aucun seed contre une base existante.
- Le backend impose les invariants documentaires, financiers, d'autorisation et de statut.
- Un ticket est `Corrigé` uniquement après tests réellement exécutés et documentation mise à jour.
- Les actions nécessitant le VPS, Cloudflare, un provider email ou une base de production restent `Non vérifiable` ou `Reporté avec justification`, avec procédure opératoire précise.

## Gates communs

Après chaque lot, selon les modules touchés :

1. tests ciblés ;
2. suite frontend/backend/Python concernée ;
3. build frontend et TypeScript backend ;
4. migration sur PostgreSQL neuf et test d'upgrade représentatif lorsque le schéma change ;
5. `docker compose config` et build image lorsque l'infrastructure change ;
6. `git diff --check`, revue des fichiers modifiés et recherche de régression sur tickets précédents ;
7. mise à jour du rapport `remediation-audit-technique-otabill-2026.md` ;
8. commit explicite du lot.

Les commandes impossibles sont consignées avec raison, prérequis et risque restant.

## Lot 1 — Migrations et cycle légal des factures

**Tickets :** TECH-001, TECH-002, TECH-011, TECH-012, TECH-025 lié.

**Fichiers prévus :** schéma et nouvelles migrations Prisma, `domain/issuance.ts`, `utils/documentNumbers.ts`, routes facture/devis, contrat API frontend, `FactureEditor.jsx`, tests backend/frontend/intégration, CI et documentation migrations/émission.

**Risques :** présence éventuelle manuelle de `DocumentEvent` en production ; concurrence pendant rendu PDF ; numéros historiques non conformes au format courant ; compatibilité des clients API envoyant un statut à la création.

**Décisions :**

- Nouvelle migration canonique idempotente pour `DocumentEvent`, sans modifier la migration égarée.
- `POST /factures` crée toujours `DRAFT`; `PUT` ne peut pas émettre par statut.
- Nouvelle commande `POST /factures/:id/issue` ; envoi distinct et autorisé seulement après émission.
- Réservation d'émission atomique/idempotente et snapshot complet versionné.
- Compteur documentaire par tenant/type/année, incrémenté transactionnellement, avec amorçage sûr depuis l'existant.

**Tests :** migration neuve/upgrade, création d'événement, autosave brouillon, endpoint d'émission, double émission, immutabilité, numérotation concurrente, conversion.

## Lot 2 — Devise, contrat PDF et QR-facture suisse

**Tickets :** TECH-003, TECH-004, TECH-005, TECH-013, TECH-015 PDF, TECH-025 PDF.

**Fichiers prévus :** Prisma/migration devise document, Country Pack CH, `pdfService.ts`, DTO/version PDF, context/render/QR Python, template, settings frontend/backend, documentation QR/PDF.

**Risques :** documents historiques sans devise figée ; artefacts déjà émis immuables ; logo historique sous forme URL ; exigences SCOR dépendantes du type d'IBAN.

**Décisions :** devise stockée sur le document et figée à l'émission ; contrat PDF versionné partagé ; erreur QR structurée et émission suisse bloquée lorsque QR requis mais invalide ; fetcher WeasyPrint local strict et logo data-image contrôlé ; suppression/migration uniquement des options réellement mortes.

**Tests :** CHF/EUR, cohérence corps/QR, QR-IBAN/QRR, IBAN classique, SCOR si applicable, pays/adresses, erreurs explicites, logo sûr, blocage réseau/file, preview/final.

## Lot 3 — Emails, liens publics et webhooks

**Tickets :** TECH-006, TECH-007, TECH-019, TECH-028, TECH-027 email, TECH-025 email/public.

**Fichiers prévus :** Prisma/migrations EmailMessage/outbox/tokens, mailer, send/reminder domains, routes, pg-boss worker, config/Compose, webhooks, docs email.

**Risques :** état inconnu après timeout provider ; compatibilité des liens déjà distribués ; jobs en vol ; providerId historiques nuls/dupliqués.

**Décisions :** configuration provider obligatoire en production ; aucune PII/body dans logs ; timeout ; réservation idempotente avant provider ; statuts explicites ; lien stable/versionné ; secret webhook uniquement en header ; corrélation `(provider, providerId)` indexée.

**Tests :** double requête même clé, panne DB après provider simulée, timeout `unknown`, retries, replay webhook, ancien lien valide, config production.

## Lot 4 — Statuts, paiements, avoirs et transactions

**Tickets :** TECH-008, TECH-009, TECH-011 métier, TECH-025 finance.

**Fichiers prévus :** politiques de transitions, routes/commands, Prisma/migrations d'idempotence/version, UI paiements/avoirs, journal d'événements.

**Risques :** statuts historiques incohérents ; factures déjà marquées payées sans événement ; course sur reliquat d'avoir.

**Décisions :** machine d'état centrale ; paiement V1 limité au règlement total (pas de faux support partiel) sauf preuve produit contraire ; création d'avoir verrouillée, cumulative et idempotente ; version optimiste.

**Tests :** matrice transitions, paidAt cohérent, double commande, deux avoirs concurrents, reliquat, piste d'audit.

## Lot 5 — Authentification, inscription et isolation

**Tickets :** TECH-010, TECH-022 sécurité, TECH-029, TECH-025 tenant, TECH-026 JWT.

**Fichiers prévus :** config/auth/middleware, tests tenant, frontend cache profil, Nginx/headers, dépendances/types/tests JWT, documentation auth.

**Risques :** blocage d'utilisateurs historiques non vérifiés ; flux Google ; tests construits autour du plugin JWT legacy.

**Décisions :** inscription backend fermée par défaut avec feature flag/invitation ; accès restreint avant vérification avec exceptions verify/logout ; sessions opaques conservées ; données sensibles retirées du localStorage ; réponses sensibles `no-store`.

**Tests :** flag fermé/ouvert, email non vérifié, Google, matrice inter-tenant exhaustive, cache local sans PII, headers.

## Lot 6 — Uploads, stockage et sauvegardes

**Tickets :** TECH-014, TECH-021, TECH-024.

**Fichiers prévus :** abstraction storage, validation attachments, quotas/métadonnées/hash, config R2 optionnelle, scripts et docs backup/restore.

**Risques :** migration des blobs volumineuse et non testable sans R2 ; détection de type ; indisponibilité réseau objet.

**Décisions :** abstraction et backend PostgreSQL sûrs dans cette passe si R2 réel non vérifiable ; aucun faux statut « R2 actif » ; quotas/type réel/hash dès maintenant ; scripts hors site/restauration paramétrables sans secret.

**Tests :** MIME spoof, magic bytes, quota/nombre, ownership, hash, backend storage, backup freshness/restore dry-run.

## Lot 7 — Performance, API et frontend

**Tickets :** TECH-015, TECH-016, TECH-017.

**Fichiers prévus :** limite/cache PDF, routes paginées/dashboard, couche query frontend, éditeurs/autosave, tests UI/API.

**Risques :** compatibilité des consommateurs attendant un tableau brut ; cache PDF de données sensibles ; changement UX listes.

**Décisions :** pagination cursor versionnée avec compatibilité transitoire si nécessaire ; agrégats serveur ; cache borné par hash et tenant ; autosave séquentiel/versionné avec états et garde navigation ; erreurs visibles.

**Tests :** curseurs/filtres/tri, dashboard, limite concurrence, cache tenant, réponses inversées, offline/retry, dirty/navigation.

## Lot 8 — IA

**Ticket :** TECH-018.

**Fichiers prévus :** registry/routes/tools, définitions actives, Prisma typings, prompts, Assistant, docs IA.

**Risques :** surfaces API non utilisées mais publiques ; changement des brouillons historiques ; différence Ollama local/distant.

**Décisions :** conserver uniquement la génération de brouillons/lignes active ; désenregistrer les tools cassés ; contexte Prisma typé ; devise compte/document ; données minimisées ; aucune commande irréversible.

**Tests :** validation entrée/sortie, devise, prompt injection structurelle, absence de tool write/send/delete/pay.

## Lot 9 — Docker, déploiement et observabilité

**Tickets :** TECH-020, TECH-022, TECH-027, TECH-019/026 restants.

**Fichiers prévus :** Dockerfiles/Compose/Nginx, health/readiness, métriques, CI/SBOM/scans locaux, docs déploiement/rollback.

**Risques :** UID/GID volumes, versions d'images disponibles, HSTS derrière Cloudflare, limites Compose selon moteur.

**Décisions :** images multi-stage/non-root, versions fixées, réseaux et logs bornés, health liveness distinct de readiness, métriques sans PII, scanners exécutés dans CI approuvée sans upload privé.

**Tests :** compose config, builds, health/readiness avec panne DB/PDF, headers, SBOM local, smoke tests documentés.

## Lot 10 — Modèle V1 et nettoyage contrôlé

**Tickets :** TECH-023, TECH-030 et legacy restant.

**Fichiers prévus :** fichiers morts confirmés, dépendances, `.dockerignore`, ADR/architecture, politique tenant/rétention.

**Risques :** imports dynamiques/prototypes utilisés hors build ; documentation historique utile.

**Décisions :** conserver `userId = tenant` pour V1 ; ne pas créer Organization ; supprimer seulement après recherche, build et tests ; archiver/documenter les ADR historiques ; conserver une trajectoire future.

**Tests :** recherche d'import, builds complets, suites globales, taille/contexte Docker.

## Rapport de suivi et critère de sortie

Le fichier `docs/audits/remediation-audit-technique-otabill-2026.md` sera tenu à jour avec TECH-001 à TECH-030, preuves, migrations, commandes et risques restants.

La sortie finale exige : tous les tickets examinés ; aucun critique/haut silencieux ; tests principaux avec PostgreSQL réel ; procédures migration, déploiement, backup et rollback ; conclusion explicite `prêt production payante`, `prêt pilote limité` ou `production encore bloquée`.
