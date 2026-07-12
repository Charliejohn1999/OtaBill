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
| TECH-008 | Reporté avec justification | Audit lu, lot 4 non commencé | — | prévue lot 4 | prévus avoirs réels | — | sur-crédit possible | ordre obligatoire : lot 4 |
| TECH-009 | Reporté avec justification | Audit lu, lot 4 non commencé | — | possible lot 4 | matrice transitions prévue | — | statuts incohérents | ordre obligatoire : lot 4 |
| TECH-010 | Reporté avec justification | Audit lu, lot 5 non commencé | — | possible lot 5 | auth/tenant prévus | — | inscription contournable | ordre obligatoire : lot 5 |
| TECH-011 | Corrigé | Réservation récupérable, rendu unique, snapshot v2 complet, triggers vérifiés | issuance, schéma, route, sérialisation, docs | lot 1/2 devise | mock + intégration concurrence | PostgreSQL 16 : double émission/artefact/immutabilité verts | Timeout worker extrême couvert par TTL, à monitorer lot 9 | conflit contrôlé puis idempotence |
| TECH-012 | Corrigé | Compteur transactionnel par tenant/type/année ; cast PostgreSQL 16 corrigé | documentNumbers, routes, schéma, docs | lot 1 | 12 créations concurrentes réelles | PostgreSQL 16 vert | trous de séquence assumés | compteur amorcé depuis historique |
| TECH-013 | Corrigé | DTO v2 unique ; options mortes archivées sans perte puis retirées ; composant mort supprimé | Prisma, migration, settings, PDF, frontend | lot 2 | contrat v2 / personnalisation | drift nul ; fixture legacy archivée (`serif`, note, colonne) | `legacySettings` reste volontairement pour audit/rollback | aucune option visible sans rendu |
| TECH-014 | Reporté avec justification | Audit lu, lot 6 non commencé | — | prévue lot 6 | uploads prévus | — | quota/type réel absents | ordre obligatoire : lot 6 |
| TECH-015 | Partiellement corrigé | Pipeline unique/timeout/annulation confirmés ; tests réels ajoutés | PDF TS/Python | — | rendu Docker complet | 33/33 | cache borné et sémaphore restent lot 7 | pas de queue prématurée |
| TECH-016 | Reporté avec justification | Audit lu, lot 7 non commencé | — | — | pagination prévue | — | listes complètes | ordre obligatoire : lot 7 |
| TECH-017 | Reporté avec justification | Audit lu ; invariant d'émission corrigé seulement | FactureEditor (partie émission) | — | rendu brouillon/émission | frontend 38/38 OK | autosave encore non séquencé | traitement complet lot 7 |
| TECH-018 | Reporté avec justification | Audit lu, lot 8 non commencé | — | — | IA prévus | — | tools legacy actifs | ordre obligatoire : lot 8 |
| TECH-019 | Partiellement corrigé | Toutes les variables email/session/reminders/PDF actuelles injectées ; Compose valide | Compose, env example, config | — | config production | `docker compose config --quiet` OK (warning mot de passe absent hors fixture) | Durcissement réseaux/ressources/logs reste lot 9 | partie email/config lot 3 terminée |
| TECH-020 | Reporté avec justification | Audit lu, lot 9 non commencé | — | — | Docker prévus | — | containers non durcis | ordre obligatoire : lot 9 |
| TECH-021 | Reporté avec justification | Audit lu, lot 6 non commencé | — | — | restore prévu | — | backups même VPS | nécessite aussi action opérateur |
| TECH-022 | Reporté avec justification | Audit lu, lots 5/9 non commencés | — | — | headers prévus | — | cache/CSP/HSTS | lots 5 et 9 |
| TECH-023 | Reporté avec justification | Audit lu, décision V1 préparée | plan de remédiation | — | — | — | limite mono-utilisateur | conserver userId=tenant, documenter lot 10 |
| TECH-024 | Reporté avec justification | Audit lu, lot 6 non commencé | — | prévue lot 6 | storage prévus | — | blobs PostgreSQL | abstraction d'abord si R2 non vérifiable |
| TECH-025 | Partiellement corrigé | PostgreSQL 16 réel, drift, concurrence, PDF/QR, email/public/webhook réels | tests, package, CI, fixtures | lots 1/2/3 | intégration DB + PDF/QR + outbox/liens/webhooks | DB 5/5 ; PDF 33/33 ; backend 282/282 ; frontend 38/38 | Playwright et matrice des lots suivants | étendre à chaque lot, aucun faux succès |
| TECH-026 | Reporté avec justification | Audit lu, lots 5/9/10 non commencés | — | — | supply chain prévue | — | JWT legacy/scans | traitement progressif sans upload privé |
| TECH-027 | Partiellement corrigé | Readiness DB/PDF/provider ; statuts/tentatives email inspectables | app, EmailMessage, docs email | lot 3 | config et intégration email | `/ready` implémenté ; backend vert | métriques/alertes/dashboard opérateur restent lot 9 | ne pas annoncer observabilité complète |
| TECH-028 | Corrigé | Secret Postmark header-only ; signature Resend ; corrélation unique provider/id ; événements rejoués dédupliqués | webhooks, schéma, docs | lot 3 | signature, query rejetée, replay mock + PostgreSQL | webhooks unitaires verts ; intégration réelle verte | Configuration du webhook dans dashboards externes non vérifiable localement | legacy corrélé séparément sans ambiguïté |
| TECH-029 | Reporté avec justification | Audit lu, lot 5 non commencé | — | — | stockage local prévu | — | PII localStorage | ordre obligatoire : lot 5 |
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

## Conclusion intermédiaire

Les lots 1 à 3 sont implémentés. Le parcours navigateur de bout en bout reste
un gate final et les tickets des lots 4 à 10 restent ouverts ; aucune conclusion
de mise en production n'est encore formulée.
