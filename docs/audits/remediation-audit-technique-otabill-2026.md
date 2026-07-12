# Suivi de remédiation de l'audit technique OtaBill — 2026

> Document vivant. Les statuts ne deviennent `Corrigé` qu'après exécution des
> tests et gates exigés. Branche : `codex/remediate-tech-audit-2026`.

## État des tickets

| Ticket | Statut | Vérification effectuée | Fichiers modifiés | Migrations | Tests ajoutés | Commandes exécutées / résultat | Risques restants | Décision |
|---|---|---|---|---|---|---|---|---|
| TECH-001 | Corrigé | Migration canonique appliquée sur PostgreSQL 16 neuf ; zéro drift ; insertion réelle du journal | schéma, CI, docs migrations | `20260712100000_remediation_lot1` | intégration `DocumentEvent` réelle | 38 migrations OK ; drift nul ; intégration 4/4 | État exact de la base VPS à contrôler avant déploiement | Roll-forward, ne pas appliquer l'ancienne migration égarée |
| TECH-002 | Partiellement corrigé | Création/PUT forcent DRAFT ; endpoint `/issue` et UI explicites ; émission DB réelle verte | routes facture, App/API, FactureEditor, EditorShared | lot 1 | routes + intégration émission | frontend 38/38 ; backend 264/264 ; DB 4/4 | E2E navigateur complet prévu lot 10 | autosave=DRAFT, émission et email séparés |
| TECH-003 | Corrigé | Devise stockée par document, recopiée conversion/avoir, snapshot et contrat PDF v2 | Prisma, routes, PDF TS/Python, public/email/relances | `20260712130000_document_currency_pdf_contract` | CHF/EUR et contrat | PDF Docker 33/33 ; backend vert ; backfill EUR prouvé | Documents historiques prennent la devise du profil au jour de migration | artefacts émis non régénérés |
| TECH-004 | Corrigé | Validation IBAN/QR-IBAN, QRR, devise, montant/adresses ; erreur QR bloquante | Country Pack CH, issuance, qr_section | lot 2 | QR-IBAN, IBAN, erreurs, rendu complet | PDF Docker 33/33 ; backend QR vert | SCOR non applicable sans champ référence créancier ; scan e-banking manuel reste requis | ne jamais fabriquer une SCOR |
| TECH-005 | Corrigé | Logos data URI contrôlés ; URL/fichier/SVG bloqués ; fetcher WeasyPrint fermé | settings, pdfAssets, pdfService, render.py | — | magic bytes, réseau/file | backend et PDF Docker verts | Egress Docker à durcir au lot 9 | défense API + renderer |
| TECH-006 | Corrigé | Provider obligatoire en production ; logs sans PII/corps/token ; timeout et retries bornés | config, mailer, readiness, Compose, doc email | lot 3 | config, timeout, réseau, retry, header provider | backend 282/282 ; config production testée | Délivrabilité/DNS réels à valider chez le provider | ConsoleMailer strictement développement |
| TECH-007 | Corrigé | Outbox PostgreSQL transactionnelle ; clé/payload idempotents ; états explicites ; liens et PDF partagés versionnés | sendDocument, routes, modal/API, reminders, public | `20260712160000_email_outbox_public_access`, `20260712163000_public_access_pdf_versions` | double requête, payload divergent, panne locale post-provider, unknown, anciens liens/PDF | PostgreSQL 16 intégration lot 3 verte | Réconciliation manuelle requise pour `unknown`/`sending` | outbox synchrone retenue ; pas de second worker interactif inutile |
| TECH-008 | Corrigé | Verrou original + transaction sérialisable ; cumul de toutes les réservations ; deux avoirs 70 % concurrents n'en laissent passer qu'un ; retry réutilise le même avoir | `credits.ts`, route avoir, UI/API | `20260712185000_add_issued_status`, `20260712190000_document_state_financial_commands` | intégration PostgreSQL concurrence/cumul/replay ; routes avoir | backend 283/283 ; DB réelle 7/7 ; cumul final exactement 100 % | Un brouillon d'avoir compte dans le reliquat jusqu'à suppression ou retry, volontairement pour éviter un doublon après panne PDF | réservation brouillon idempotente, émission commune, annulation originale après cumul émis |
| TECH-009 | Corrigé | Machines distinctes devis/facture/avoir ; commandes atomiques et versionnées ; paiement intégral dédié ; états financiers retirés des routes génériques | `status.ts`, `statusCommands.ts`, `payments.ts`, routes, composants paiement/statut | lot 4 | matrice unitaire ; paiement réel idempotent ; avoir non payable ; concurrence/version | backend 283/283 ; frontend 40/40 ; DB réelle 7/7 | Acompte, partiel, remboursement et rapprochement explicitement hors V1 | Pas de modèle `Payment` artificiel : l'UI et la documentation promettent uniquement un règlement total |
| TECH-010 | Corrigé | Inscription backend fermée par défaut en production ; création mot de passe et nouvelle identité Google bloquées ; compte mot de passe sans session avant vérification ; sessions legacy non vérifiées révoquées | config, auth, authenticate, login, env/Compose, seed, documentation auth | — | inscription fermée/ouverte, Google fermé, login et session non vérifiés, renvoi uniforme | backend 291/291 ; build strict ; matrice PostgreSQL réelle verte | Comptes historiques `emailVerified=false` à traiter individuellement avant déploiement ; frontend d'inscription à activer séparément si ouverture | feature flag explicite, aucune migration silencieuse d'identité |
| TECH-011 | Corrigé | Réservation récupérable, rendu unique, snapshot v2 complet ; `ISSUED`, version et événement finalisés atomiquement ; trigger étendu aux clés d'avoir | issuance, schéma, route, sérialisation, docs | lots 1/2/4 | mock + intégration concurrence et état | PostgreSQL 16 : double émission/artefact/immutabilité/événement verts | Timeout worker extrême couvert par TTL, à monitorer lot 9 | conflit contrôlé puis idempotence |
| TECH-012 | Corrigé | Compteur transactionnel par tenant/type/année ; cast PostgreSQL 16 corrigé | documentNumbers, routes, schéma, docs | lot 1 | 12 créations concurrentes réelles | PostgreSQL 16 vert | trous de séquence assumés | compteur amorcé depuis historique |
| TECH-013 | Corrigé | DTO v2 unique ; options mortes archivées sans perte puis retirées ; composant mort supprimé | Prisma, migration, settings, PDF, frontend | lot 2 | contrat v2 / personnalisation | drift nul ; fixture legacy archivée (`serif`, note, colonne) | `legacySettings` reste volontairement pour audit/rollback | aucune option visible sans rendu |
| TECH-014 | Corrigé | Base64 strict, magic bytes, concordance MIME/extension, nom borné, taille, SHA-256 ; quotas tenant/devis sous lock transactionnel ; PDF/HEIC non inline | routes devis, `attachmentStorage`, config/env, tests, docs storage | `20260712210000_attachment_storage_metadata` | spoof/base64/extension/taille/intégrité/quota + concurrence PostgreSQL | backend 300/300 ; DB réelle 9/9 ; double upload limité exactement | Pas d'antivirus : liste volontairement passive ; scan obligatoire avant formats bureautiques | backend reste source de vérité, quotas sérialisés par tenant |
| TECH-015 | Corrigé | Aperçu debounce/annulable ; cache LRU TTL borné par tenant+hash ; buckets expirés balayés ; WeasyPrint hors event loop sous sémaphore | config, `pdfService`, `pdfPreviewCache`, FastAPI, previews, Compose | — | cache taille/LRU/copie ; concurrence Python réelle | backend 304/304 ; PDF Docker 35/35 | Cache et limite restent locaux à une instance ; suffisant pour le VPS mono-instance, à remplacer par coordination distribuée avant réplication | ni queue ni Redis prématurés ; les artefacts finaux restent synchrones et immuables |
| TECH-016 | Corrigé | Curseurs stables et opaques, recherche/statut/tri, agrégats dashboard complets, chargement progressif et résolution ciblée des liens profonds | routes clients/devis/factures/dashboard, pagination, App, listes/dashboard | `20260712220000_pagination_dashboard_indexes` | unité curseur + PostgreSQL pages/dashboard | base neuve 44 migrations, drift nul ; DB 13/13 ; frontend 44/44 | Endpoints tableaux complets conservés temporairement pour compatibilité interne ; `App.jsx` reste un orchestrateur volumineux | migration progressive sans rupture, nouveaux consommateurs sur `/page` |
| TECH-017 | Corrigé | Compare-and-swap obligatoire sur `version`, transaction lignes+document, file mono-document coalescente, états dirty/saving/error/saved, retry et garde sortie | routes devis/factures, éditeurs, `saveQueue`, `useUnsavedChanges`, topbar/API | — | ordre/coalescence/retry + deux écritures PostgreSQL concurrentes | backend 304/304 ; DB 13/13 ; frontend 44/44 et build | Le garde navigateur repose sur `beforeunload` ; la synchronisation collaborative temps réel reste hors périmètre V1 | conflit 409 visible, aucun last-write-wins silencieux |
| TECH-018 | Corrigé | Seul `draft_devis` lecture seule reste enregistré ; `/api/tools` absent ; Prisma typé ; DTO entrée/sortie strict ; devise compte, PII minimisée et activation après save | routes/registre/tool actif/Ollama/Assistant/config/docs ; 10 définitions legacy et route tools supprimées | — | registre/PII/devise/injection/taille fournisseur + intégration PostgreSQL | backend 319/319 ; frontend 44/44 ; DB 15/15 | La minimisation PII par motifs n'est pas une anonymisation ; seul Ollama est implémenté et tout fournisseur distant exige une revue | aucun outil write/send/delete/pay ; cas d'usage document normal après validation humaine |
| TECH-019 | Partiellement corrigé | Toutes les variables email/session/reminders/PDF/inscription actuelles injectées ; valeur d'inscription production fermée | Compose, env example, config | — | config production et mode d'inscription | build/config backend verts ; validation Compose lot 5 ci-dessous | Durcissement réseaux/ressources/logs reste lot 9 | configuration fonctionnelle complète, infrastructure au lot 9 |
| TECH-020 | Reporté avec justification | Audit lu, lot 9 non commencé | — | — | Docker prévus | — | containers non durcis | ordre obligatoire : lot 9 |
| TECH-021 | Partiellement corrigé | Dump atomique validé/hashé ; sidecar rclone immutable ; restore hebdomadaire protégé ; marqueurs, healthchecks et dead-man switches | scripts backup/offsite/restore/freshness, Compose, docs | — | dump + restore PostgreSQL 16 réels ; copie rclone locale simulée | archive 88 Ko restaurée, historique Prisma valide, base test supprimée ; 3 marqueurs frais | Remote chiffré hors site, lifecycle, alertes et restore depuis objet distant à prouver sur VPS | aucune prétention de backup hors site actif sans signoff opérateur |
| TECH-022 | Partiellement corrigé | Toutes les réponses API privées/publiques sont `private, no-store` avec compatibilité HTTP/1 et `nosniff` | hook Fastify `sensitiveHeaders`, app, validation production | — | injection réelle des headers API | test unitaire Fastify + intégration PostgreSQL verts | CSP, HSTS, Permissions-Policy et headers Nginx restent à traiter au lot 9 | politique cache centralisée maintenant ; politique navigateur au proxy ensuite |
| TECH-023 | Reporté avec justification | Audit lu, décision V1 préparée | plan de remédiation | — | — | — | limite mono-utilisateur | conserver userId=tenant, documenter lot 10 |
| TECH-024 | Partiellement corrigé | Frontière storage réellement utilisée ; métadonnées/hash/clés privées en DB ; bytes nullable pour migration ; backfill/vérification par pages et plan R2 réversible | Prisma, migration, storage service, maintenance, docs | `20260712210000_attachment_storage_metadata` | hash/clé/intégrité + backfill fixture legacy | fixture corrigée de 7→8 octets, SHA-256 vérifié, drift nul | Blobs pièces jointes et artefacts PDF restent en PostgreSQL ; aucun bucket R2 vérifiable | conserver PostgreSQL sûr maintenant, migration R2 progressive sans faux flag actif |
| TECH-025 | Partiellement corrigé | PostgreSQL 16 réel, drift, concurrence, PDF/QR, email/public/webhook, statuts, finance, tenant, stockage, pagination/dashboard, autosave et IA | tests, package, CI, fixtures | lots 1/2/3/4/6/7 | intégration DB + PDF/QR + outbox/liens/webhooks + finance + isolation + quota + conflits version + frontière IA | DB 15/15 ; PDF 35/35 ; backend 319/319 ; frontend 44/44 | Playwright et matrices des lots 9 à 10 restent à ajouter | étendre à chaque lot, aucun faux succès |
| TECH-026 | Partiellement corrigé | Dépendance, types, secret d'exemple et setups de tests JWT supprimés ; runtime/session documenté comme opaque | package/lock backend, types Fastify, tests auth/sécurité, env/docs | — | sessions opaques et rejet bearer | `npm ls @fastify/jwt` vide ; backend 291/291 ; build strict | Scans supply-chain et maintenance des dépendances restent au lot 9/10 | supprimer le legacy prouvé maintenant, auditer sans mise à jour majeure ensuite |
| TECH-027 | Partiellement corrigé | Readiness DB/PDF/provider ; statuts email ; fraîcheur locale/offsite/restore exposée en healthchecks et hooks d'alerte | app, EmailMessage, scripts/Compose, docs | lots 3/6 | config, email, fraîcheur backup réelle | `/ready` + 3 marqueurs frais testés | métriques RED et dashboard opérateur restent lot 9 ; URLs d'alerte externes non vérifiables | ne pas annoncer observabilité complète |
| TECH-028 | Corrigé | Secret Postmark header-only ; signature Resend ; corrélation unique provider/id ; événements rejoués dédupliqués | webhooks, schéma, docs | lot 3 | signature, query rejetée, replay mock + PostgreSQL | webhooks unitaires verts ; intégration réelle verte | Configuration du webhook dans dashboards externes non vérifiable localement | legacy corrélé séparément sans ambiguïté |
| TECH-029 | Corrigé | Profil, IBAN/BIC/adresse, logo et réglages documents restent en mémoire ; anciennes clés sensibles purgées ; éditeurs reçoivent les données depuis App/API | App, éditeurs, dashboard, documentSettings, privacyStorage | — | purge legacy + rendu éditeurs | frontend 41/41 ; build Vite OK ; recherche runtime sans lecture/écriture sensible | Une dépendance exécutée dans la SPA peut toujours lire les données affichées en mémoire ; CSP reste lot 9 | seule la préférence de thème non sensible reste persistée |
| TECH-030 | Reporté avec justification | Imports identifiés, suppression interdite avant lot 10 | — | — | builds prévus | — | bloat/legacy | nettoyage en dernier uniquement |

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

## Conclusion intermédiaire

Les lots 1 à 8 sont implémentés. Le parcours navigateur de bout en bout reste
un gate final et les tickets des lots 9 à 10 restent ouverts ; aucune conclusion
de mise en production n'est encore formulée.
