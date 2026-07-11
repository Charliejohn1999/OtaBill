# Suivi de remédiation de l'audit technique OtaBill — 2026

> Document vivant. Les statuts ne deviennent `Corrigé` qu'après exécution des
> tests et gates exigés. Branche : `codex/remediate-tech-audit-2026`.

## État des tickets

| Ticket | Statut | Vérification effectuée | Fichiers modifiés | Migrations | Tests ajoutés | Commandes exécutées / résultat | Risques restants | Décision |
|---|---|---|---|---|---|---|---|---|
| TECH-001 | Partiellement corrigé | Chemin fautif reconfirmé ; migration canonique idempotente ajoutée | schéma, CI, docs migrations | `20260712100000_remediation_lot1` | intégration `DocumentEvent` réelle | Prisma validate OK ; backend 253/253 OK ; PostgreSQL réel non exécuté (accès Docker refusé par limite d'usage) | État base de production et migration neuve/upgrade à prouver | Roll-forward, ne pas modifier/appliquer l'ancienne migration égarée |
| TECH-002 | Partiellement corrigé | Création/PUT forcent DRAFT ; status ne peut plus émettre ; endpoint `/issue` et UI explicites | routes facture, App/API, FactureEditor, EditorShared | lot 1 | routes + rendu frontend | frontend 38/38 OK, build OK ; backend 253/253 OK | E2E navigateur et DB réelle à exécuter | autosave=DRAFT, émission et email séparés |
| TECH-003 | Reporté avec justification | Audit lu, lot 2 non commencé | — | prévue lot 2 | prévus CHF/EUR | — | incohérence devise toujours ouverte | ordre obligatoire : après lot 1 |
| TECH-004 | Reporté avec justification | Audit lu, lot 2 non commencé | — | possible lot 2 | prévus QR | — | QR silencieux toujours ouvert | ordre obligatoire : après lot 1 |
| TECH-005 | Reporté avec justification | Audit lu, lot 2 non commencé | — | — | prévus fetcher/logo | — | SSRF toujours ouverte | ordre obligatoire : lot 2 |
| TECH-006 | Reporté avec justification | Audit lu, lot 3 non commencé | — | prévue lot 3 | prévus mailer | — | fallback production toujours ouvert | ordre obligatoire : lot 3 |
| TECH-007 | Reporté avec justification | Audit lu, lot 3 non commencé | — | prévue lot 3 | prévus idempotence | — | doublons/liens rotatifs | ordre obligatoire : lot 3 |
| TECH-008 | Reporté avec justification | Audit lu, lot 4 non commencé | — | prévue lot 4 | prévus avoirs réels | — | sur-crédit possible | ordre obligatoire : lot 4 |
| TECH-009 | Reporté avec justification | Audit lu, lot 4 non commencé | — | possible lot 4 | matrice transitions prévue | — | statuts incohérents | ordre obligatoire : lot 4 |
| TECH-010 | Reporté avec justification | Audit lu, lot 5 non commencé | — | possible lot 5 | auth/tenant prévus | — | inscription contournable | ordre obligatoire : lot 5 |
| TECH-011 | Partiellement corrigé | Réservation récupérable, rendu unique, snapshot v2, trigger étendu | issuance, schéma, route, sérialisation, docs | lot 1 | mock concurrence + intégration réelle écrite | ciblés 30/30 OK ; backend 253/253 OK | concurrence/trigger sur PostgreSQL réel non exécutés | conflit contrôlé pendant émission, idempotence après succès |
| TECH-012 | Partiellement corrigé | Compteur transactionnel par tenant/type/année | documentNumbers, routes, schéma, docs | lot 1 | unitaires + intégration concurrence écrite | unitaires OK ; PostgreSQL réel non exécuté | allocation concurrente réelle à prouver | compteur amorcé depuis historique, pas de renumérotation |
| TECH-013 | Reporté avec justification | Audit lu, lot 2 non commencé | — | possible lot 2 | contrats PDF prévus | — | options fantômes | ordre obligatoire : lot 2 |
| TECH-014 | Reporté avec justification | Audit lu, lot 6 non commencé | — | prévue lot 6 | uploads prévus | — | quota/type réel absents | ordre obligatoire : lot 6 |
| TECH-015 | Reporté avec justification | Audit lu, lots 2/7 non commencés | — | — | charge/cache prévus | — | saturation PDF possible | traité par parties aux lots 2 et 7 |
| TECH-016 | Reporté avec justification | Audit lu, lot 7 non commencé | — | — | pagination prévue | — | listes complètes | ordre obligatoire : lot 7 |
| TECH-017 | Reporté avec justification | Audit lu ; invariant d'émission corrigé seulement | FactureEditor (partie émission) | — | rendu brouillon/émission | frontend 38/38 OK | autosave encore non séquencé | traitement complet lot 7 |
| TECH-018 | Reporté avec justification | Audit lu, lot 8 non commencé | — | — | IA prévus | — | tools legacy actifs | ordre obligatoire : lot 8 |
| TECH-019 | Reporté avec justification | Audit lu, lots 3/9 non commencés | — | — | config prévue | — | variables non injectées | lots 3 et 9 |
| TECH-020 | Reporté avec justification | Audit lu, lot 9 non commencé | — | — | Docker prévus | — | containers non durcis | ordre obligatoire : lot 9 |
| TECH-021 | Reporté avec justification | Audit lu, lot 6 non commencé | — | — | restore prévu | — | backups même VPS | nécessite aussi action opérateur |
| TECH-022 | Reporté avec justification | Audit lu, lots 5/9 non commencés | — | — | headers prévus | — | cache/CSP/HSTS | lots 5 et 9 |
| TECH-023 | Reporté avec justification | Audit lu, décision V1 préparée | plan de remédiation | — | — | — | limite mono-utilisateur | conserver userId=tenant, documenter lot 10 |
| TECH-024 | Reporté avec justification | Audit lu, lot 6 non commencé | — | prévue lot 6 | storage prévus | — | blobs PostgreSQL | abstraction d'abord si R2 non vérifiable |
| TECH-025 | Partiellement corrigé | Gates unitaires renforcés ; suite PostgreSQL écrite et CI branchée | tests, package, CI | lot 1 | `lot1.integration.ts`, frontend/routes | frontend 38/38, backend 253/253, builds OK ; DB réel bloqué | Playwright, PDF et lots suivants | étendre à chaque lot, aucun faux succès |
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
| PostgreSQL 16 Docker : migrations neuves, drift et intégration | **Non exécuté** : accès Docker local refusé par le gestionnaire d'autorisation après limite d'usage. Prérequis : autorisation Docker ; risque : migration/concurrence réelles non prouvées |

## Conclusion intermédiaire

Le lot 1 n'est pas clôturé ni commité tant que les migrations et tests
d'intégration n'ont pas tourné sur PostgreSQL 16 réel. Les tests sont présents
et branchés dans CI, mais leur existence n'est pas présentée comme une réussite.
