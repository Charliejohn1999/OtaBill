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
| TECH-006 | Reporté avec justification | Audit lu, lot 3 non commencé | — | prévue lot 3 | prévus mailer | — | fallback production toujours ouvert | ordre obligatoire : lot 3 |
| TECH-007 | Reporté avec justification | Audit lu, lot 3 non commencé | — | prévue lot 3 | prévus idempotence | — | doublons/liens rotatifs | ordre obligatoire : lot 3 |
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
| TECH-019 | Reporté avec justification | Audit lu, lots 3/9 non commencés | — | — | config prévue | — | variables non injectées | lots 3 et 9 |
| TECH-020 | Reporté avec justification | Audit lu, lot 9 non commencé | — | — | Docker prévus | — | containers non durcis | ordre obligatoire : lot 9 |
| TECH-021 | Reporté avec justification | Audit lu, lot 6 non commencé | — | — | restore prévu | — | backups même VPS | nécessite aussi action opérateur |
| TECH-022 | Reporté avec justification | Audit lu, lots 5/9 non commencés | — | — | headers prévus | — | cache/CSP/HSTS | lots 5 et 9 |
| TECH-023 | Reporté avec justification | Audit lu, décision V1 préparée | plan de remédiation | — | — | — | limite mono-utilisateur | conserver userId=tenant, documenter lot 10 |
| TECH-024 | Reporté avec justification | Audit lu, lot 6 non commencé | — | prévue lot 6 | storage prévus | — | blobs PostgreSQL | abstraction d'abord si R2 non vérifiable |
| TECH-025 | Partiellement corrigé | PostgreSQL 16 réel, drift, concurrence et PDF/QR Docker ajoutés | tests, package, CI, fixtures | lots 1/2 | intégration DB + PDF/QR | DB 4/4 ; PDF 33/33 ; backend 264/264 ; frontend 38/38 | Playwright et matrice des lots suivants | étendre à chaque lot, aucun faux succès |
| TECH-026 | Reporté avec justification | Audit lu, lots 5/9/10 non commencés | — | — | supply chain prévue | — | JWT legacy/scans | traitement progressif sans upload privé |
| TECH-027 | Reporté avec justification | Audit lu, lots 3/9 non commencés | — | — | health/métriques prévus | — | observabilité faible | lots 3 et 9 |
| TECH-028 | Reporté avec justification | Audit lu, lot 3 non commencé | — | prévue lot 3 | webhook prévus | — | secret query/corrélation | ordre obligatoire : lot 3 |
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

## Conclusion intermédiaire

Les lots 1 et 2 sont implémentés. Le parcours navigateur de bout en bout reste
un gate final et les tickets des lots 3 à 10 restent ouverts ; aucune conclusion
de mise en production n'est encore formulée.
