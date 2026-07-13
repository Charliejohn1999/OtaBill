# Suivi de remédiation de l'audit technique OtaBill — 2026

> Document vivant. Les statuts ne deviennent `Corrigé` qu'après exécution des
> tests et gates exigés. Branche : `codex/remediate-tech-audit-2026`.

## État des tickets

| Ticket | Statut | Vérification effectuée | Fichiers modifiés | Migrations | Tests ajoutés | Commandes exécutées / résultat | Risques restants | Décision |
|---|---|---|---|---|---|---|---|---|
| TECH-001 | Corrigé | Migration canonique appliquée sur PostgreSQL 16 neuf ; zéro drift ; insertion réelle du journal ; copie hors chemin supprimée après gate d'atteignabilité | schéma, CI, docs migrations, nettoyage lot 10 | `20260712100000_remediation_lot1` | intégration `DocumentEvent` réelle | 45 migrations OK ; drift nul ; intégration finale 18/18 ; build après suppression vert | État exact de la base VPS à contrôler avant déploiement | Roll-forward ; l'ancienne migration égarée n'existe plus dans le dépôt |
| TECH-002 | Corrigé | Création/PUT forcent DRAFT ; endpoint `/issue` et UI explicites ; émission DB réelle et parcours navigateur verts | routes facture, App/API, FactureEditor, EditorShared | lot 1 | routes + intégration émission + Playwright étapes 2 à 5 | backend 325/325 ; DB 18/18 ; Playwright critique vert | — | autosave=DRAFT, émission et email séparés |
| TECH-003 | Corrigé | Devise stockée par document, recopiée conversion/avoir, snapshot et contrat PDF v2 | Prisma, routes, PDF TS/Python, public/email/relances | `20260712130000_document_currency_pdf_contract` | CHF/EUR et contrat | PDF Docker 33/33 ; backend vert ; backfill EUR prouvé | Documents historiques prennent la devise du profil au jour de migration | artefacts émis non régénérés |
| TECH-004 | Corrigé | Validation IBAN/QR-IBAN, QRR, devise, montant/adresses ; erreur QR bloquante | Country Pack CH, issuance, qr_section | lot 2 | QR-IBAN, IBAN, erreurs, rendu complet | PDF Docker 33/33 ; backend QR vert | SCOR non applicable sans champ référence créancier ; scan e-banking manuel reste requis | ne jamais fabriquer une SCOR |
| TECH-005 | Corrigé | Logos data URI contrôlés ; URL/fichier/SVG bloqués ; fetcher WeasyPrint fermé ; service PDF sans réseau egress | settings, pdfAssets, pdfService, render.py, Compose | — | magic bytes, réseau/file | backend et PDF Docker verts ; `app_internal` interne | — | défense API + renderer + réseau |
| TECH-006 | Corrigé | Provider obligatoire en production ; logs sans PII/corps/token ; timeout et retries bornés | config, mailer, readiness, Compose, doc email | lot 3 | config, timeout, réseau, retry, header provider | backend 282/282 ; config production testée | Délivrabilité/DNS réels à valider chez le provider | ConsoleMailer strictement développement |
| TECH-007 | Corrigé | Outbox PostgreSQL transactionnelle ; clé/payload idempotents ; états explicites ; liens et PDF partagés versionnés | sendDocument, routes, modal/API, reminders, public | `20260712160000_email_outbox_public_access`, `20260712163000_public_access_pdf_versions` | double requête, payload divergent, panne locale post-provider, unknown, anciens liens/PDF | PostgreSQL 16 intégration lot 3 verte | Réconciliation manuelle requise pour `unknown`/`sending` | outbox synchrone retenue ; pas de second worker interactif inutile |
| TECH-008 | Corrigé | Verrou original + transaction sérialisable ; cumul de toutes les réservations ; deux avoirs 70 % concurrents n'en laissent passer qu'un ; retry réutilise le même avoir | `credits.ts`, route avoir, UI/API | `20260712185000_add_issued_status`, `20260712190000_document_state_financial_commands` | intégration PostgreSQL concurrence/cumul/replay ; routes avoir | backend 283/283 ; DB réelle 7/7 ; cumul final exactement 100 % | Un brouillon d'avoir compte dans le reliquat jusqu'à suppression ou retry, volontairement pour éviter un doublon après panne PDF | réservation brouillon idempotente, émission commune, annulation originale après cumul émis |
| TECH-009 | Corrigé | Machines distinctes devis/facture/avoir ; commandes atomiques et versionnées ; paiement intégral dédié ; états financiers retirés des routes génériques | `status.ts`, `statusCommands.ts`, `payments.ts`, routes, composants paiement/statut | lot 4 | matrice unitaire ; paiement réel idempotent ; avoir non payable ; concurrence/version | backend 283/283 ; frontend 40/40 ; DB réelle 7/7 | Acompte, partiel, remboursement et rapprochement explicitement hors V1 | Pas de modèle `Payment` artificiel : l'UI et la documentation promettent uniquement un règlement total |
| TECH-010 | Corrigé | Inscription backend fermée par défaut en production ; création mot de passe et nouvelle identité Google bloquées ; compte mot de passe sans session avant vérification ; sessions legacy non vérifiées révoquées | config, auth, authenticate, login, env/Compose, seed, documentation auth | — | inscription fermée/ouverte, Google fermé, login et session non vérifiés, renvoi uniforme | backend 291/291 ; build strict ; matrice PostgreSQL réelle verte | Comptes historiques `emailVerified=false` à traiter individuellement avant déploiement ; frontend d'inscription à activer séparément si ouverture | feature flag explicite, aucune migration silencieuse d'identité |
| TECH-011 | Corrigé | Réservation récupérable, rendu unique, snapshot v2 complet ; `ISSUED`, version et événement finalisés atomiquement ; trigger étendu aux clés d'avoir | issuance, schéma, route, sérialisation, docs | lots 1/2/4 | mock + intégration concurrence et état | PostgreSQL 16 : double émission/artefact/immutabilité/événement verts | Timeout worker extrême couvert par TTL, à monitorer lot 9 | conflit contrôlé puis idempotence |
| TECH-012 | Corrigé | Compteur transactionnel par tenant/type/année ; cast PostgreSQL 16 corrigé | documentNumbers, routes, schéma, docs | lot 1 | 12 créations concurrentes réelles | PostgreSQL 16 vert | trous de séquence assumés | compteur amorcé depuis historique |
| TECH-013 | Corrigé | DTO v2 unique ; options mortes archivées sans perte puis retirées ; composant mort supprimé | Prisma, migration, settings, PDF, frontend | lot 2 | contrat v2 / personnalisation | drift nul ; fixture legacy archivée (`serif`, note, colonne) | `legacySettings` reste volontairement pour audit/rollback | aucune option visible sans rendu |
| TECH-014 | Corrigé | Base64 strict, magic bytes, concordance MIME/extension, nom borné, taille, SHA-256 ; quotas tenant/devis sous lock transactionnel ; PDF/HEIC non inline | routes devis, `attachmentStorage`, config/env, tests, docs storage | `20260712210000_attachment_storage_metadata` | spoof/base64/extension/taille/intégrité/quota + concurrence PostgreSQL | backend 300/300 ; DB réelle 9/9 ; double upload limité exactement | Pas d'antivirus : liste volontairement passive ; scan obligatoire avant formats bureautiques | backend reste source de vérité, quotas sérialisés par tenant |
| TECH-015 | Corrigé | Aperçu debounce/annulable ; cache LRU TTL borné par tenant+hash ; buckets expirés balayés ; WeasyPrint hors event loop sous sémaphore | config, `pdfService`, `pdfPreviewCache`, FastAPI, previews, Compose | — | cache taille/LRU/copie ; concurrence Python réelle | backend 324/324 ; PDF Docker 36/36 | Cache et limite restent locaux à une instance ; suffisant pour le VPS mono-instance, à remplacer par coordination distribuée avant réplication | ni queue ni Redis prématurés ; les artefacts finaux restent synchrones et immuables |
| TECH-016 | Corrigé | Curseurs stables et opaques, recherche/statut/tri, agrégats dashboard complets, chargement progressif et résolution ciblée des liens profonds | routes clients/devis/factures/dashboard, pagination, App, listes/dashboard | `20260712220000_pagination_dashboard_indexes` | unité curseur + PostgreSQL pages/dashboard | base neuve 44 migrations, drift nul ; DB 13/13 ; frontend 44/44 | Endpoints tableaux complets conservés temporairement pour compatibilité interne ; `App.jsx` reste un orchestrateur volumineux | migration progressive sans rupture, nouveaux consommateurs sur `/page` |
| TECH-017 | Corrigé | Compare-and-swap obligatoire sur `version`, transaction lignes+document, file mono-document coalescente, états dirty/saving/error/saved, retry et garde sortie | routes devis/factures, éditeurs, `saveQueue`, `useUnsavedChanges`, topbar/API | — | ordre/coalescence/retry + deux écritures PostgreSQL concurrentes | backend 304/304 ; DB 13/13 ; frontend 44/44 et build | Le garde navigateur repose sur `beforeunload` ; la synchronisation collaborative temps réel reste hors périmètre V1 | conflit 409 visible, aucun last-write-wins silencieux |
| TECH-018 | Corrigé | Seul `draft_devis` lecture seule reste enregistré ; `/api/tools` absent ; Prisma typé ; DTO entrée/sortie strict ; devise compte, PII minimisée et activation après save | routes/registre/tool actif/Ollama/Assistant/config/docs ; 10 définitions legacy et route tools supprimées | — | registre/PII/devise/injection/taille fournisseur + intégration PostgreSQL | backend 319/319 ; frontend 44/44 ; DB 15/15 | La minimisation PII par motifs n'est pas une anonymisation ; seul Ollama est implémenté et tout fournisseur distant exige une revue | aucun outil write/send/delete/pay ; cas d'usage document normal après validation humaine |
| TECH-019 | Corrigé | Inventaire automatique des variables runtime ; toutes les 48 variables backend injectées ; images/tag, ressources, logs et répertoire Ollama documentés | Compose, `.env.example`, config, `check-compose-environment.mjs` | — | config production + inventaire statique | inventaire 48/48 ; `docker compose config --quiet` | Valeurs et secrets réels à fournir sur VPS | la CI bloque toute nouvelle variable backend oubliée dans Compose |
| TECH-020 | Corrigé | Builds multi-stage ; Node/Python/Nginx et services épinglés ; UID non-root ; rootfs read-only ; capabilities retirées ; réseaux/ressources/PID/logs bornés ; migrations one-shot après backup | trois Dockerfiles, Compose, deploy, CI, docs | — | image PDF hermétique, runtime Nginx | images construites ; UID backend 1000/PDF 10001/Nginx 101 ; health/readiness réels | Limites à calibrer sur le VPS ; registre d'images et firewall externes non vérifiables localement | monolithe modulaire + sidecar PDF conservés, aucune orchestration supplémentaire |
| TECH-021 | Partiellement corrigé | Dump atomique validé/hashé ; sidecar rclone immutable ; restore hebdomadaire protégé ; marqueurs, healthchecks et dead-man switches | scripts backup/offsite/restore/freshness, Compose, docs | — | dump + restore PostgreSQL 16 réels ; copie rclone locale simulée | archive 88 Ko restaurée, historique Prisma valide, base test supprimée ; 3 marqueurs frais | Remote chiffré hors site, lifecycle, alertes et restore depuis objet distant à prouver sur VPS | aucune prétention de backup hors site actif sans signoff opérateur |
| TECH-022 | Corrigé | API privée `private, no-store` ; Nginx CSP/HSTS/Permissions/Referrer/frame/nosniff ; assets immuables et HTML non caché ; règles Cloudflare documentées | Fastify headers, Nginx, include sécurité, script de gate, docs Cloudflare | — | runtime Nginx read-only et contrôle headers | image réelle HTTP 200 avec tous headers ; gate CI dédié | `style-src 'unsafe-inline'` limité aux styles ; configuration Cloudflare à signer manuellement | pas de `unsafe-inline` script ni preload HSTS irréversible |
| TECH-023 | Corrigé | Modèle V1 solo explicitement conservé ; suppression User→devis/factures passée de cascade à restrict ; suppression explicite requise dans les fixtures | Prisma, migration, architecture, auth, runbook tenant/rétention, fixtures d'intégration | `20260713010000_restrict_document_tenant_deletion` | intégration PostgreSQL de suppression restrictive et hooks de nettoyage | 45e migration appliquée sur base neuve ; drift nul ; DB 18/18 localement et en CI | Politique publique de rétention à valider juridiquement avant lancement, sans défaut code silencieux | pas d'Organization prématurée ; suspension et traitement légal explicite avant suppression |
| TECH-024 | Partiellement corrigé | Frontière storage réellement utilisée ; métadonnées/hash/clés privées en DB ; bytes nullable pour migration ; backfill/vérification par pages et plan R2 réversible | Prisma, migration, storage service, maintenance, docs | `20260712210000_attachment_storage_metadata` | hash/clé/intégrité + backfill fixture legacy | fixture corrigée de 7→8 octets, SHA-256 vérifié, drift nul | Blobs pièces jointes et artefacts PDF restent en PostgreSQL ; aucun bucket R2 vérifiable | conserver PostgreSQL sûr maintenant, migration R2 progressive sans faux flag actif |
| TECH-025 | Corrigé | PostgreSQL 16 réel, drift, concurrence, PDF/QR, email/public/webhook, statuts, finance, tenant, stockage, pagination/dashboard, autosave, IA, infra et suite Playwright des dix parcours | tests, package/lock, CI, fixtures, image PDF test, configuration Playwright | lots 1/2/3/4/6/7/10 | intégration DB + PDF/QR + outbox/liens/webhooks + finance + isolation + quota + conflits version + frontière IA + readiness/métriques + E2E critique | GitHub Actions #29217260486 : frontend, backend, PDF, Playwright et conteneurs verts ; local : backend 325/325, DB 18/18, PDF 36/36, frontend 45/45 | Tests opérationnels externes listés dans la section 6 | la CI réelle devient la preuve autoritative du périmètre reproductible |
| TECH-026 | Corrigé | JWT legacy supprimé ; Vitest vulnérable remplacé par 4.1.7 ; audits npm/pip et SBOM par écosystème, actions CI figées par SHA et Dependabot mensuel | packages/locks, CI, Dependabot, image test PDF | — | suites sous Vitest 4 + privacy Sentry | installation npm : 0 vulnérabilité ; backend image : 0 vulnérabilité ; SBOM npm générables | Gouvernance continue : toute nouvelle alerte exige triage ; GitHub Dependency Review nécessite Advanced Security et n'est pas disponible sur ce dépôt privé | scans reproductibles conservés dans chaque job ; aucune mise à jour globale automatique ni faux check vert |
| TECH-027 | Corrigé | Liveness séparée ; readiness DB/migrations/PDF/email ; métriques HTTP/PDF bornées ; version release ; request ID ; Sentry sans PII/token ; runbook et seuils | app, readiness, runtimeMetrics, FastAPI, Sentry frontend/backend, Compose, docs | — | migrations réelles, labels template, sanitation, métriques PDF | `/ready` réel 45/45 et PDF/email verts ; endpoints Prometheus inspectés | Dashboards, DSN, canaux et URLs d'alerte externes nécessitent signoff VPS | signaux complets dans le dépôt, aucune prétention de fournisseur externe configuré |
| TECH-028 | Corrigé | Secret Postmark header-only ; signature Resend ; corrélation unique provider/id ; événements rejoués dédupliqués | webhooks, schéma, docs | lot 3 | signature, query rejetée, replay mock + PostgreSQL | webhooks unitaires verts ; intégration réelle verte | Configuration du webhook dans dashboards externes non vérifiable localement | legacy corrélé séparément sans ambiguïté |
| TECH-029 | Corrigé | Profil, IBAN/BIC/adresse, logo et réglages documents restent en mémoire ; anciennes clés sensibles purgées ; CSP script same-origin ; Sentry retire URL/token/corps/cookies | App, éditeurs, storage, Nginx, Sentry privacy | — | purge legacy + sanitation Sentry | frontend 45/45 ; CSP réelle ; aucune persistance sensible | Une dépendance same-origin exécutée dans la SPA peut lire les données affichées en mémoire : revue supply-chain continue obligatoire | préférence de thème seule persistée ; défense stockage + CSP + dependency review |
| TECH-030 | Corrigé | Graphe statique prouve 73/73 modules frontend et 80/80 backend atteignables ; imports, build et suites vérifiés après suppression | dépendances/lock, `.dockerignore`, CI, ADR, composants/data, prototypes Design System | — | gate `check:reachability` en CI | lock npm dry-run reproductible ; frontend 45/45 + build ; backend 324/324 + build ; reachability 153/153 | Le bundle principal reste volumineux (warning Vite connu), sans lien avec le legacy supprimé | 119 fichiers/~49 Mo et 86 paquets transitifs retirés ; prototype et chemins dupliqués interdits par CI |

## Journal des commandes — lot 1

| Commande | Résultat réel |
|---|---|
| `npm ci --include=dev` (racine/backend) | OK après autorisation réseau ; installation initiale sandbox incomplète consignée |
| `npm test && npm run build` (racine, baseline) | 36/36 puis build OK |
| `npm run prisma:generate && npm run build && npm test` (backend, baseline) | 251/251, build strict OK |
| tests ciblés lot 1 | 30/30 OK |
| `npm test && npm run build` (racine après lot) | 38/38, build OK |
| `npm run build && npm test` (backend après lot) | 253/253, build strict OK |
| `prisma validate` | OK avec URL placeholder non connectée |
| `prisma migrate diff --from-empty --to-schema-datamodel ... --script` | OK, schéma SQL générable |
| PostgreSQL 16 Docker : migrations neuves, drift et intégration | Initialement indisponible ; exécuté ensuite au lot 2 et consigné ci-dessous (38 migrations, drift nul, 4/4) |

## Journal des commandes — lot 2 et validation PostgreSQL

| Commande | Résultat réel |
|---|---|
| `prisma migrate deploy` sur PostgreSQL 16 éphémère | 38/38 migrations appliquées |
| `npm run prisma:drift` | aucune différence |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 4/4, dont 12 numéros concurrents et double émission |
| fixture d'upgrade pré-lot 2 + SQL lot 2 | devis/facture EUR backfillés ; options legacy archivées ; anciennes colonnes absentes |
| `npm test` backend | 264/264 |
| `npm test && npm run build` frontend | 38/38 et build OK |
| `pytest -q` dans l'image PDF Python 3.12 | 33/33, rendu WeasyPrint + QR complet |

## Journal des commandes — lot 3

| Commande | Résultat réel |
|---|---|
| `npx prisma generate && npm run build && npm test` (backend) | client généré ; TypeScript strict OK ; 282/282 |
| `npm test && npm run build` (frontend) | 38/38 ; build Vite OK (warning chunks connu) |
| `prisma migrate deploy` sur base PostgreSQL 16 déjà au lot 2 | migration lot 3 appliquée ; drift nul |
| `prisma migrate deploy` sur base neuve dédiée | 40/40 migrations appliquées ; drift nul |
| fixtures d'upgrade pré-lot 3 + SQL | email conservé/backfillé ; 2/2 liens historiques migrés ; PDF/hash/taille exacts backfillés |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 5/5, dont outbox idempotente, deux liens valides et webhook rejoué |
| `docker compose config --quiet` | OK ; warning attendu car `POSTGRES_PASSWORD` non fourni dans ce shell de validation |
| `docker compose build backend frontend pdf-service` | 3/3 images construites ; incompatibilité moteur pg-boss/Node 20 et audit frontend consignés pour lots 9/10 |
| `pytest -q` dans l'image PDF reconstruite | 33/33 ; aucune régression PDF/QR |

Le choix d'architecture est une outbox PostgreSQL synchrone pour l'envoi initié
par l'utilisateur. Ajouter un second worker pg-boss n'apporterait pas de sûreté
supplémentaire au résultat ambigu : `sending` et `unknown` doivent au contraire
être réconciliés avant reprise. Les relances planifiées conservent le worker
pg-boss existant et réutilisent la même outbox.

## Journal des commandes — lot 4

| Commande | Résultat réel |
|---|---|
| `npm test` backend | 283/283 |
| `npm run build` backend | TypeScript strict OK |
| `npm test` frontend | 40/40, dont contrat de commande financière |
| `npm run build` frontend | build Vite OK ; warning chunks connu |
| `prisma migrate deploy` sur base PostgreSQL 16 neuve | 42/42 migrations appliquées |
| `npm run prisma:drift` sur base neuve et fixture mise à niveau | aucune différence sur les deux bases |
| fixture pré-lot-4 de cinq factures incohérentes + migration | 1 user, 1 client, 5 factures conservés ; états, paiements et avoir normalisés ; 5 événements de migration |
| tests négatifs SQL | statut émis sans `issuedAt` refusé ; identité d'un avoir émis immuable |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 7/7 : émission, paiement/replay, matrice d'avoir, deux avoirs concurrents et cumul exact |
| `docker compose config --quiet` | OK ; warning attendu pour `PUBLIC_LINK_SECRET` absent du shell de validation |
| `docker compose build backend frontend pdf-service` | 3/3 images reconstruites |
| `pytest -q` dans l'image PDF avec tests montés en lecture seule | 33/33 ; aucune régression PDF/QR |

Le périmètre produit constaté ne comporte ni montant encaissé par opération, ni
acompte, ni remboursement, ni rapprochement. Le lot n'ajoute donc pas de faux
grand livre `Payment` : il ferme explicitement la V1 au règlement intégral et
rend cette commande atomique, versionnée, idempotente et auditée. Les avoirs ont
une politique d'état séparée et ne peuvent être marqués payés ou impayés.

## Journal des commandes — lot 5

| Commande | Résultat réel |
|---|---|
| `npm test && npm run build` backend | 291/291 ; TypeScript strict OK |
| `npm test && npm run build` frontend | 41/41 ; build Vite OK (warning chunks connu) |
| `npm ls @fastify/jwt --all` et recherche runtime | arbre vide ; aucun secret/plugin/appel JWT restant, hors test négatif bearer |
| `prisma migrate deploy` sur base PostgreSQL 16 neuve | 42/42 migrations appliquées |
| `npm run prisma:drift` | aucune différence |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 8/8 ; matrice de deux tenants couvrant listes, CRUD, bulk, PDF, envoi/historique, timeline, pièces jointes, émission, statut, paiement, avoir, settings, services, recherche et IA |
| contrôle storage frontend | profil et réglages non persistés ; purge des trois clés sensibles historiques ; thème seul conservé |
| `docker compose config --quiet` avec secrets de validation | OK |
| `docker compose build backend frontend pdf-service` | 3/3 images reconstruites ; incompatibilité déclarée pg-boss/Node 20 toujours ouverte pour le lot 9 |
| `pytest -q` dans un conteneur PDF éphémère | 33/33 ; aucune régression PDF/QR |

Le modèle V1 reste volontairement `User = tenant`. Le lot ne prétend pas avoir
ajouté des organisations ou des membres : il ferme et teste exhaustivement la
frontière réellement déployée. Les liens publics restent des capabilities
versionnées et révocables, pas un contournement de session. Les headers cache
sont corrigés côté API ; CSP/HSTS et la défense navigateur du proxy restent
explicitement au lot 9.

## Journal des commandes — lot 6

| Commande | Résultat réel |
|---|---|
| `npm test && npm run build` backend | 300/300 ; TypeScript strict OK |
| tests ciblés storage/routes | 18/18 : magic bytes, spoof MIME, extension, base64, taille, SHA-256, intégrité, PDF non inline, quotas et ownership |
| `npm test && npm run build` frontend | 41/41 ; build Vite OK (warning chunks connu) |
| migration de la base lot 5 | 43e migration appliquée ; fixture legacy ajoutée, taille corrigée 7→8, SHA-256 backfillé et vérifié ; drift nul |
| `prisma migrate deploy` sur base PostgreSQL 16 neuve | 43/43 migrations appliquées ; drift nul |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 9/9 ; deux réservations concurrentes avec quota 1 n'en laissent passer qu'une, tenant B indépendant |
| syntaxe scripts et Compose avec/sans profils | cinq scripts `sh -n` OK ; config Compose standard, offsite et restore OK |
| backup PostgreSQL réel | dump custom 88 Ko, `pg_restore --list`, permissions/rename atomique et SHA-256 OK ; faux mot de passe retourne bien un code non nul |
| restore PostgreSQL réel | checksum OK, restauration/base Prisma/User lisibles, base `*_restore_test` supprimée (0 restante) |
| rclone `1.70.3` vers remote local éphémère | dump + checksum copiés avec `--immutable --checksum` ; marqueur offsite frais |
| contrôles de fraîcheur | local, offsite et restore verts |
| `docker compose build backend frontend pdf-service` | 3/3 images reconstruites ; warning pg-boss/Node 20 conservé pour lot 9 |
| `pytest -q` dans le conteneur PDF | 33/33 ; aucune régression PDF/QR |

R2 pour les pièces jointes n'est volontairement pas activé : aucun bucket réel,
credential limité ou comportement de panne distante n'est vérifiable ici. Le
lot fournit l'abstraction, les clés/hashes, les outils de backfill et un plan de
copie/rollback précis. De même, les scripts de backup hors site sont exécutables
et testés contre un remote rclone local, mais TECH-021 reste partiel jusqu'à la
preuve d'un objet chiffré hors VPS et d'une restauration depuis cet objet.

## Journal des commandes — lot 7

| Commande | Résultat réel |
|---|---|
| `npm test && npm run build` backend | 304/304 ; TypeScript strict OK |
| `npm test && npm run build` frontend | 44/44 ; build Vite OK (warning chunks connu) |
| `pytest -q` dans l'image PDF reconstruite, tests montés en lecture seule | 35/35 ; limite de concurrence réellement saturée sans dépassement |
| migration de la base lot 6 | 44e migration appliquée sans perte |
| `prisma migrate deploy` sur base PostgreSQL 16 neuve | 44/44 migrations appliquées |
| `npm run prisma:drift` | aucune différence |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 13/13 : pages sans doublon, filtres, dashboard tenant complet et conflits de version devis/facture |

La compatibilité conserve pour l'instant les anciens `GET` non paginés, mais
la SPA ne les utilise plus au démarrage. Un lien profond vers un document hors
première page charge uniquement la ressource et son client. Le cache PDF ne
stocke aucun identifiant ou payload dans sa clé observable : il est indexé par
tenant et SHA-256, borné en nombre, octets et durée, et ne sert que les previews.

## Journal des commandes — lot 8

| Commande | Résultat réel |
|---|---|
| `npm test && npm run build` backend | 319/319 ; TypeScript strict OK |
| `npm test && npm run build` frontend | 44/44 ; build Vite OK (warning chunks connu) |
| recherche du registre et des routes | un seul tool `draft_devis` lecture seule ; `/api/tools` non enregistré ; aucun `pendingAction` runtime |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 15/15 ; `/api/tools` 404, devise étrangère et propriétés supplémentaires refusées, association seulement à un devis tenant réel |
| schéma/migrations | aucune modification de données nécessaire ; 44 migrations inchangées |

Le dépôt ne contient pas d'adaptateur LLM distant : le chemin réel reste Ollama.
La documentation ne prétend donc pas qu'Hermes distant est actif. Les brouillons
historiques valides sans devise sont lus comme EUR, conformément à l'ancien
contrat exclusivement euro ; un JSON historique incompatible est signalé « à
régénérer » sans exposer ses champs comme un document utilisable.

## Journal des commandes — lot 9

| Commande | Résultat réel |
|---|---|
| mise à jour ciblée `vitest@4.1.7` | 0 vulnérabilité npm après installation ; 45/45 tests et build Vite verts |
| `npm run build && npm test` backend | TypeScript strict ; 324/324 |
| image hermétique `pdf-service:test` | 36/36 PDF/QR/concurrence/métriques |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 17/17 sur PostgreSQL 16, dont readiness 44/44 migrations et métriques sans token |
| `npm run prisma:drift` | aucune différence |
| `npm sbom --sbom-format=cyclonedx` | JSON CycloneDX valide : frontend 276 composants, backend 152 |
| inventaire environnement + Compose | 48/48 variables backend ; `docker compose config --quiet` vert ; scripts shell valides |
| `docker compose build backend pdf-service frontend` | trois images construites avec versions épinglées |
| contrôle utilisateurs images | backend UID 1000, PDF UID 10001, Nginx UID 101 ; aucun root |
| smoke runtime read-only | Nginx sert la SPA/health ; PDF health/métriques ; backend health/readiness/métriques |
| readiness image backend réelle | DB `ok`, migrations 44/44, PDF `ok`, email `configured`, HTTP 200 |
| headers image Nginx réelle | cache, CSP, HSTS, Permissions, frame, nosniff et Referrer-Policy présents |

Le test DB a révélé puis permis de fermer une fuite d'URL brute dans le logger :
les logs Fastify ne sérialisent désormais que la méthode et Sentry reçoit le
template de route, jamais URL/query/token. Les métriques gardent également le
template Fastify. Les dashboards, règles Cloudflare et canaux d'alerte restent
des preuves opérateur à fournir au déploiement, pas des états simulés dans le
dépôt.

## Journal des commandes — lot 10

| Commande | Résultat réel |
|---|---|
| `npm run check:reachability` | frontend 73/73 et backend 80/80 fichiers runtime atteignables ; aucun chemin prototype interdit |
| `npm ci --ignore-scripts --offline --dry-run` | lock cohérent ; résolution exacte de Playwright 1.60.0, playwright-core et fsevents |
| `node --check` sur config/setup/spec Playwright et wait helper | quatre fichiers valides |
| `npm test && npm run build` frontend | 45/45 ; build Vite vert ; CSS 70,76 Ko, warning chunk principal connu |
| `npm run build && npm test` backend | TypeScript strict ; 324/324 |
| `prisma validate` | schéma valide avec la 45e migration |
| `prisma migrate diff --from-empty --to-schema-datamodel ... --script` | SQL générable ; deux FK User→Devis/Facture en `ON DELETE RESTRICT` |
| parsing Ruby de `.github/workflows/ci.yml`, `git diff --check`, parsing JSON du lock | trois gates statiques verts |
| installation locale `@playwright/test@1.60.0` | **non aboutie** : `ENOTFOUND registry.npmjs.org` dans la sandbox ; l'escalade a été refusée car la limite d'usage Codex est atteinte jusqu'au 19/07/2026 |
| migration PostgreSQL neuve + `RUN_DB_INTEGRATION=1 npm run test:integration` | **non exécuté au lot 10** : l'accès Docker/PostgreSQL local exige la même escalade indisponible ; dernier état réel avant migration : 44 migrations et 17/17 |
| `npm run test:e2e` | **non exécuté localement** : paquet/navigateur Playwright non installables sans réseau et base `_e2e` réelle inaccessible ; job GitHub Actions ajouté comme gate obligatoire |
| build Docker après réduction des contextes | **non exécuté au lot 10** pour la même limite d'escalade ; dernier build réel des trois images vert au lot 9 |

La suite E2E n'emploie aucun mot de passe versionné. Son setup génère le secret
en mémoire et la fixture refuse toute base distante ou dont le nom ne termine
pas par `_e2e`. Elle couvre dans un scénario séquentiel les dix exigences :
client, devis/autosave, conversion, émission/QR CHF, idempotence email, page
publique Chromium, accès croisé, avoir et erreur QR. GitHub conserve rapport,
trace, capture, vidéo d'échec et logs pendant 30 jours.

Le nettoyage a retiré les implémentations dont l'inaccessibilité avait été
prouvée : prototype racine, pages/composants/hooks/data morts, migration
dupliquée et le sous-répertoire de refonte de landing non importé (119 fichiers,
environ 49 Mo). Les sept paquets Radix directs, `class-variance-authority` et
`recharts` ont été retirés, soit 86 paquets installés transitifs. Le gate CI
empêche le retour des trois chemins legacy et échoue sur tout nouveau module
runtime inaccessible.

## Journal de validation PR #155 — première exécution et corrections CI

| Check / commande | Résultat réel |
|---|---|
| `Frontend build` GitHub Actions | vert en 33 s |
| `Dependency diff review` GitHub Actions | échec de capacité : dépôt privé sans GitHub Advanced Security, aucune analyse de dépendance exécutée |
| `Backend build and tests` GitHub Actions | arrêt au gate pays : comparaison `countryCode === "FR"` détectée dans le tool IA avant migrations/tests |
| `PDF service tests` GitHub Actions | `pip-audit` a détecté 11 avis sur Jinja2 3.1.4 et Starlette 0.41.3 ; les tests n'ont pas été masqués |
| correctif Country Pack local | fallback devise déplacé vers `packFor(...).currency` ; `check:country` vert, TypeScript strict vert, test FR ajouté |
| `npm test` backend après correctif | 325/325 |
| image `otabill/pdf-service:ci-fix` | FastAPI 0.139.0 sélectionne Starlette 1.3.1 ; Jinja2 3.1.6 ; build hermétique vert |
| tests image PDF corrigée | 36/36 en 1,98 s |
| audit Python local après correctif | non relancé : l'environnement a refusé l'envoi des métadonnées de dépendances ; le même `pip-audit` GitHub reste le gate autoritatif à la prochaine CI |
| CI YAML et diff | parsing YAML vert ; `git diff --check` vert |

Le job `dependency-review-action` est retiré plutôt que rendu silencieusement
non bloquant : il est impossible sans une option GitHub payante/non activée sur
ce dépôt. Les audits npm frontend/backend, `pip-audit`, SBOM CycloneDX et
Dependabot restent bloquants et couvrent les trois écosystèmes réellement
utilisés. Si GitHub Advanced Security est activé plus tard, Dependency Review
pourra être réintroduit comme défense différentielle supplémentaire.

## Journal de validation PR #155 — deuxième exécution et correction des fixtures

| Check / commande | Résultat réel |
|---|---|
| `Frontend build` GitHub Actions | vert |
| `PDF service tests` GitHub Actions | vert ; `pip-audit` confirme les versions corrigées |
| `Backend build, tests & migrations` GitHub Actions | 18 assertions d'intégration vertes, puis échec de trois hooks de teardown : suppression directe du tenant désormais refusée par les FK de rétention |
| correction ciblée des fixtures lots 6, 7 et 8 | helper transactionnel de test : suppression explicite factures → devis → utilisateur ; aucune modification de la contrainte de production |
| `npm run build && npm test` backend | TypeScript strict vert ; 325/325 |
| `prisma migrate deploy` sur PostgreSQL 16 neuf | 45/45 migrations appliquées |
| `npm run prisma:drift` | aucune différence |
| `RUN_DB_INTEGRATION=1 npm run test:integration` | 18/18, hooks inclus ; garde de rétention et nettoyages explicites verts |

Cette panne CI était une preuve positive du nouveau comportement légal : une
suppression de tenant ne cascade plus vers ses documents. Le correctif reste
strictement dans les fixtures d'intégration et ne crée aucun contournement dans
le runtime applicatif.

## Résultat GitHub Actions autoritatif

L'exécution [GitHub Actions #29217260486](https://github.com/Charliejohn1999/OtaBill/actions/runs/29217260486)
est entièrement verte : frontend (34 s), backend et PostgreSQL (1 min 47 s),
service PDF et audit Python (1 min 29 s), parcours Playwright critique (2 min
13 s), puis images et Compose (1 min 32 s). Le test Playwright unique contient
dix étapes nommées correspondant exactement aux dix parcours payants exigés.

# Rapport final

## 1. Résumé exécutif

### État initial

L'audit décrivait un produit fonctionnel mais non sûr pour des clients payants :
émission implicite possible, migrations divergentes, QR-facture silencieuse,
montants/devises incohérents, envoi email non idempotent, transitions métier
dispersées, isolation insuffisamment prouvée, stockage non borné et exploitation
VPS sans gates fiables.

### État final

Les dix lots ont été livrés sans réécriture : React/Vite, Fastify/TypeScript,
PostgreSQL/Prisma et le service PDF Python restent l'architecture active. Les
invariants financiers et documentaires sont désormais côté backend, les 45
migrations sont reproductibles et sans drift, et la CI exécute les parcours
réels de bout en bout. Aucun constat critique ou élevé confirmé n'est laissé
silencieusement ouvert dans le code.

Les risques critiques supprimés sont notamment : émission via autosave,
numérotation concurrente, QR suisse absent sans erreur, chargement réseau par
WeasyPrint, double envoi après résultat fournisseur ambigu, accès inter-tenant,
modification d'une facture émise, dépassement concurrent du montant d'origine
par des avoirs et suppression en cascade de documents légaux.

Deux tickets restent volontairement partiels et explicités : TECH-021 dépend
d'une preuve de sauvegarde chiffrée réellement hors VPS ; TECH-024 conserve les
blobs en PostgreSQL derrière une abstraction vérifiée tant qu'aucun bucket R2
privé n'a été provisionné. Aucun de ces états n'est présenté comme actif sans
preuve.

## 2. Fichiers et migrations

Les changements majeurs se concentrent dans :

- `backend/src/domain/` pour émission, états, paiements, avoirs, email, accès
  public et sécurité PDF ;
- `backend/src/routes/` pour les commandes métier, l'isolation tenant, la
  pagination, les webhooks et la validation stricte ;
- `backend/src/services/` pour PDF, stockage, email, IA, readiness et métriques ;
- `backend/src/integration/` et `e2e/` pour PostgreSQL réel et Playwright ;
- `src/` pour le brouillon/autosave, les commandes explicites, la pagination et
  la suppression du stockage navigateur sensible ;
- `pdf-service/` pour le contrat v2, le QR suisse, le fetcher fermé, la
  concurrence et les métriques ;
- `docker-compose.yml`, les trois Dockerfiles, `.github/workflows/ci.yml` et
  `scripts/` pour l'exploitation reproductible ;
- `docs/` et `.env.example` pour les procédures et invariants réellement actifs.

Neuf migrations additives et forward-only ont été ajoutées :

1. `20260712100000_remediation_lot1` ;
2. `20260712130000_document_currency_pdf_contract` ;
3. `20260712160000_email_outbox_public_access` ;
4. `20260712163000_public_access_pdf_versions` ;
5. `20260712185000_add_issued_status` ;
6. `20260712190000_document_state_financial_commands` ;
7. `20260712210000_attachment_storage_metadata` ;
8. `20260712220000_pagination_dashboard_indexes` ;
9. `20260713010000_restrict_document_tenant_deletion`.

Pour une base existante, la stratégie est exclusivement roll-forward : backup
vérifié avant migration, `prisma migrate deploy`, contrôle de drift/readiness,
puis smoke tests. Aucune migration appliquée n'a été modifiée, aucun seed ni
`db push` n'entre dans le déploiement.

## 3. Tests et résultats exacts

| Preuve | Résultat final |
|---|---|
| backend TypeScript strict | build vert |
| backend unitaire/API | 325/325 |
| PostgreSQL 16 local, base neuve | 45 migrations, drift nul, 18/18 |
| frontend Vitest | 45/45 et build Vite vert |
| service PDF dans l'image Python | 36/36, rendu WeasyPrint/QR réel |
| audits dépendances | npm frontend/backend verts ; `pip-audit` vert en CI |
| Playwright | 1 scénario, 10 étapes critiques, vert contre PostgreSQL/API/PDF/frontend réels |
| conteneurs/Compose | trois images et gates de configuration/sécurité verts |
| CI autoritative | 5/5 jobs verts sur l'exécution #29217260486 |

Aucun test reproductible du dépôt n'est resté impossible. Restent hors de cet
environnement : envoi via le compte fournisseur réel, scan QR avec plusieurs
apps bancaires, restauration depuis le remote hors site, règles Cloudflare/TLS
et validation de la base de production. Ces contrôles opérateur sont des gates
de lancement, pas des tests marqués à tort comme réussis.

## 4. Statut final des tickets

Le tableau en tête de rapport constitue le registre détaillé TECH-001 à
TECH-030. Bilan : 28 tickets `Corrigé`, 2 `Partiellement corrigé` avec
justification (TECH-021 et TECH-024), aucun ticket critique/élevé reporté ou non
vérifiable. Les statuts partiels ne cachent pas un défaut d'intégrité applicatif :
ils exigent respectivement une preuve d'exploitation hors VPS et le
provisionnement externe de R2 avant activation.

## 5. Déploiement exact

Ordre obligatoire, détaillé dans `docs/deployment.md` :

```bash
git fetch --all --prune
git checkout <commit-ou-tag-revu>
set -a
. ./.env
set +a
node scripts/check-compose-environment.mjs
sh scripts/deploy.sh
```

`scripts/deploy.sh` valide Compose et construit les images, démarre PostgreSQL,
attend sa santé, produit et vérifie le dump SHA-256, exécute le conteneur one-shot
`migrate`, démarre backup/PDF/backend/frontend, puis attend `/ready`. Après ce
succès, la checklist `docs/production-validation.md` doit être signée : login,
deux tenants, devis/autosave, conversion, émission, PDF CHF/QR, email
idempotent, lien public, avoir, métriques et fraîcheur backup.

En cas d'échec applicatif sans incompatibilité de schéma, remettre le tag image
immuable précédent et redémarrer PDF/backend/frontend sans toucher aux volumes.
En cas de migration incompatible, geler les écritures et restaurer le dump dans
une nouvelle base ; ne jamais utiliser `migrate reset`, `db push`, un seed ou
`docker compose down -v`.

## 6. Risques et signoffs restants

Avant toute production payante, l'opérateur doit encore fournir :

- VPS : ressources, espace disque, firewall, permissions `.env`, tag immuable,
  état réel des migrations et exercice de rollback ;
- sauvegarde : remote rclone chiffré réellement hors VPS, lifecycle/immutabilité,
  alerte de fraîcheur et restauration depuis cet objet ;
- Cloudflare/TLS : origine protégée, mode Full (strict), HSTS et headers validés
  sur le domaine public ;
- email : clés du provider, domaine expéditeur, SPF/DKIM/DMARC, webhook signé,
  délivrabilité et identité commerciale vérifiées ;
- QR suisse : comptes IBAN/QR-IBAN réels et scan manuel de CHF/EUR/QRR dans les
  applications bancaires ciblées ;
- données : revue légale de la rétention/suppression et vérification de la base
  de production avant la migration ;
- observabilité : DSN, dashboards, seuils et canal d'astreinte réellement
  configurés ;
- R2 : aucun prérequis de lancement immédiat tant que PostgreSQL respecte les
  quotas, mais bucket privé, signatures courtes et migration vérifiée sont requis
  avant d'annoncer R2 comme actif.

## 7. Recommandation finale

**Production encore bloquée.** Le code est suffisamment stabilisé et testé pour
un déploiement de staging puis un pilote limité, mais une production payante ne
doit pas ouvrir avant les signoffs VPS, sauvegarde hors site/restauration,
Cloudflare, email et QR bancaire ci-dessus. Après preuve de ces gates sans
nouvelle anomalie critique ou élevée, la recommandation peut passer à « prêt
pour pilote limité », puis à « prêt pour production payante » après observation
du pilote et validation des alertes.
