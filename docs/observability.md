# Observabilité et réponse aux incidents

OtaBill expose une liveness minimale, une readiness dépendante des services et
des métriques à cardinalité bornée. Aucun label ne contient ID de document,
email, tenant, IP, URL concrète, query string ou token public.

## Endpoints

| Service | Endpoint | Rôle | Exposition prévue |
|---|---|---|---|
| Frontend Nginx | `/healthz` | processus Nginx vivant | public, pour load balancer |
| Backend | `/health` | processus Fastify vivant ; version et uptime en interne seulement | public : `{"status":"ok"}` |
| Backend | `/ready` | DB, migrations, PDF et provider email ; détail en interne seulement | public : statut et code HTTP |
| Backend | `/metrics` | HTTP RED Prometheus | port backend loopback uniquement |
| PDF | `/health` | processus, thèmes, slots | réseau Docker interne |
| PDF | `/metrics` | rendus, échecs, durée, concurrence | réseau Docker interne |

`/health` ne doit pas tester les dépendances : Docker ne redémarre pas un
processus sain lors d'une panne externe. `/ready` retourne `503` si PostgreSQL
est inaccessible, si une migration attendue manque/échoue, si le PDF ne répond
pas ou si aucun provider email n'est configuré en production.

## Métriques

Le backend publie :

- `otabill_http_active_requests` ;
- `otabill_http_requests_total{method,route,status_class}` ;
- `otabill_http_request_duration_seconds_{count,sum}`.

Le label `route` vient du template Fastify (`/api/factures/:id`) et jamais de
l'URL reçue. Le PDF publie les rendus en vol, total, échecs et somme de durée.
Sur un VPS mono-instance, Prometheus peut scraper le backend via
`127.0.0.1:3001/metrics` et le PDF via un agent placé sur `app_internal`. Ne pas
ouvrir ces ports sur Internet.

Alertes initiales recommandées, à calibrer avec une semaine de trafic pilote :

- readiness rouge pendant 2 minutes : page immédiate ;
- taux 5xx backend > 2 % pendant 5 minutes : page ;
- échecs PDF > 1 % ou slots constamment saturés 10 minutes : alerte ;
- p95 calculé à partir du système de collecte > 2 s API ou > 12 s PDF : alerte ;
- email `failed`/`unknown` non réconcilié : alerte métier ;
- sauvegarde locale > 26 h, copie hors site > 36 h ou essai de restauration
  > 8 jours : déjà couvert par l'e-mail aux administrateurs (section
  « Sauvegardes et stockage » ci-dessous) ; un dead-man switch externe
  (`*_HEALTHCHECK_URL`) reste utile pour le cas où le serveur entier est arrêté ;
- disque > 80 %, mémoire proche de la limite ou redémarrages répétés : alerte VPS.

## Plafonds d'usage par compte

Audit de décembre 2026 (SEC-03, IA-02). Avant, seule une limite par
minute bornait ce qu'un compte pouvait consommer : un compte compromis, ou un
assistant qui s'emballe, pouvait envoyer des milliers d'e-mails au nom du
domaine ou dépenser sans fin chez le fournisseur d'IA. Chaque consommation
passe désormais par un compteur en base (`UsageCounter`,
`backend/src/services/usage.ts`), par compte et par période, en heure suisse.
La base refuse elle-même l'incrément au-delà du plafond : des requêtes
simultanées ne le dépassent pas, un redémarrage ne le remet pas à zéro.

| Usage | Plafond par défaut | Variable | Ce que voit l'utilisateur |
|---|---|---|---|
| E-mails de documents (envois, relances automatiques) | 100 par jour | `EMAIL_DAILY_LIMIT` | « La limite de 100 e-mails par jour est atteinte pour ce compte. Les envois reprennent demain. » (HTTP 429, `EMAIL_DAILY_LIMIT`) |
| Messages à Otarie IA | 150 par jour, 2 000 par mois | `AI_CHAT_DAILY_LIMIT`, `AI_CHAT_MONTHLY_LIMIT` | Une phrase qui dit quand la limite repart (429, `AI_DAILY_LIMIT` ou `AI_MONTHLY_LIMIT`) |
| Coût estimé d'Otarie IA | 50 dollars par mois | `AI_CHAT_MONTHLY_BUDGET_USD` | « Le budget mensuel d'Otarie est atteint pour ce compte. » (429, `AI_MONTHLY_BUDGET`) |
| Recherches web payantes (Brave Search) | 60 par jour, 600 par mois | `WEB_SEARCH_DAILY_LIMIT`, `WEB_SEARCH_MONTHLY_LIMIT` | Rien : la recherche du site continue sans le moteur |
| Recherches de site ou de logo | 300 par jour | `SITE_LOOKUP_DAILY_LIMIT` | Rien : aucune proposition de site, le logo sera cherché le lendemain |
| Écritures d'une connexion MCP (brouillons, corrections) | 30 par 10 minutes, 300 par jour, par connexion | `MCP_WRITE_DAILY_LIMIT` (la fenêtre courte est fixe) | L'outil répond « Plafond atteint » à l'assistant, qui prévient l'utilisateur |
| Émissions et envois confirmés depuis un aperçu MCP | 50 par jour, par connexion | `MCP_ACT_DAILY_LIMIT` | « Plafond atteint : 50 émissions et envois par jour depuis cette connexion. La suite se fait dans OtaBill » |

Zéro retire un plafond ; le compteur continue de compter.

- **Un rejeu ne compte pas.** L'unité d'un e-mail est prise dans la
  transaction qui réserve l'envoi : la même intention rejouée (même clé
  d'idempotence) l'annule.
- **Coût d'Otarie.** Estimé à partir des jetons renvoyés par le fournisseur
  et du tarif public du modèle (`KNOWN_PRICES`). Pour un autre modèle ou un
  autre fournisseur, renseigner `AI_CHAT_PRICE_INPUT_USD_PER_MTOK` et
  `AI_CHAT_PRICE_OUTPUT_USD_PER_MTOK` (dollars par million de jetons) ; sans
  prix, le coût vaut zéro et seuls les nombres de messages bornent le compte.
  C'est une estimation pour borner un compte, pas une facture : le plafond de
  dépense posé chez le fournisseur reste la dernière barrière.
- **Alerte.** Le premier refus d'une période écrit `Usage quota reached` dans
  les journaux (compte, type, période, plafond) et part dans Sentry, une seule
  fois. Les refus suivants ne font qu'avancer
  `otabill_usage_quota_denied_total{kind="…"}` dans `/metrics`.
- **Suivi.** L'administration affiche, par compte, les e-mails du jour et les
  messages d'Otarie du mois avec leur coût estimé.

## Sauvegardes et stockage

Chaque service de sauvegarde écrit un marqueur de réussite dans le volume
`backup_status`, que le backend lit en lecture seule (il n'a jamais accès aux
dumps). `backend/src/services/backupStatus.ts` en tire trois contrôles :

| Contrôle | En retard après | Éteint par |
|---|---|---|
| Sauvegarde locale | 26 h | jamais |
| Copie hors site | 36 h | `BACKUP_OFFSITE_EXPECTED=0` |
| Essai de restauration | 8 jours | `RESTORE_CHECK_ENABLED=0` |

- **Administration** : la carte « Sauvegardes et stockage »
  (`GET /api/admin/system`, derrière le second facteur) donne l'état de chaque
  contrôle en une ligne, dit si la copie hors site est chiffrée, et affiche le
  volume de la base et des fichiers qu'elle garde.
- **E-mail aux administrateurs** (`backend/src/services/backupWatch.ts`,
  appelé par le ménage périodique) : un problème doit durer deux heures avant
  le premier message, pour ne rien écrire pendant un déploiement. Le message
  repart dès qu'un problème s'ajoute, sinon chaque jour pour une panne et
  chaque semaine pour une copie hors site jamais configurée ou non chiffrée.
  Un message de fin part quand tout est rentré dans l'ordre. L'état vit en
  base (`OpsAlertState`) : un redémarrage ne renvoie rien.
- **Fichiers dans la base** : pièces jointes, PDF émis ou partagés et logos
  vivent dans PostgreSQL et grossissent chaque sauvegarde. La carte signale le
  moment de lancer la migration vers un stockage objet quand ces tables
  dépassent `FILE_STORAGE_ALERT_MB` (2 048 Mo par défaut, `0` retire le
  repère). Voir [storage.md](storage.md).

Ces alertes partent du backend : si le serveur entier est arrêté, rien ne
part. C'est le rôle d'une surveillance externe de `/ready`.

## Ménage périodique

Le backend lance un passage de ménage une minute après son démarrage, puis un
par heure (`backend/src/services/maintenance.ts`) : conversations Otarie
supprimées depuis plus de 30 jours, compteurs d'usage périmés, sessions et
liens à usage unique morts depuis sept jours, applications connectées arrivées
à leur âge maximal et leurs jetons. Le même passage contrôle la fraîcheur des
sauvegardes (section précédente). Un passage qui
a retiré quelque chose écrit `Maintenance done` avec le nombre de lignes par
catégorie ; un échec écrit `Maintenance failed` au niveau erreur et le passage
suivant reprend le travail. Aucune alerte n'est nécessaire pour un échec
isolé ; une série d'échecs signale une base en difficulté.

## Logs et erreurs

Chaque réponse porte `X-Request-Id`; les erreurs 5xx retournent ce même ID sans
stack interne. Pino retire cookies, Authorization et mots de passe. Sentry est
inactif sans DSN, `sendDefaultPii=false`, tracing désactivé, et son sanitizer
supprime URL/query, corps, cookies et headers d'authentification. C'est crucial
car une URL `/p/:token` est une capability d'accès à un document.

Le frontend reçoit `VITE_SENTRY_DSN` et la version immuable au **build**. Le DSN
n'est pas un secret, mais le projet Sentry doit restreindre les membres et sa
rétention. Aucun replay de session ni enregistrement de corps n'est activé.

Le journal de l'administration (qui a consulté ou suspendu quel compte, codes
faux sur le second facteur) se lit dans l'administration elle-même ; il est
décrit dans [authentication-and-tenancy.md](authentication-and-tenancy.md).
Une ligne « Saisie fermée après cinq codes erronés » que l'administrateur ne
reconnaît pas signifie qu'un tiers connaît son mot de passe : le changer.

## Triage

1. relever version, heure, route-template, status class et `X-Request-Id` ;
2. lire `/ready` sans copier de secret dans le ticket ;
3. corréler logs frontend/Nginx/backend/PDF avec l'ID ;
4. vérifier health Docker, limites et redémarrages ;
5. pour email ambigu, ne jamais renvoyer : suivre l'outbox et le dashboard provider ;
6. pour PDF, conserver le document ID en canal restreint, pas dans métriques/Sentry ;
7. documenter cause, portée tenant, remédiation et preuve de non-récurrence.

Les dashboards, canaux d'alerte, DSN et dead-man switches externes nécessitent
un signoff manuel sur le VPS : le dépôt fournit les signaux, pas la preuve que
les fournisseurs sont configurés.

## Rendu PDF et reprise

Le compteur `otabill_pdf_render_duration_seconds_count` et la somme
`otabill_pdf_render_duration_seconds_sum` mesurent chaque tentative jusqu'à la
lecture du corps. Surveiller les résultats `error` et `timeout` ainsi que toute
utilisation de `target="backup"` ou `target="retry"`, même si l'API répond 200.

Par défaut, une erreur réseau, un PDF invalide ou un HTTP 502/503/504 autorise
une seconde tentative sur le même service dans le délai global
`PDF_SERVICE_TIMEOUT_MS`. Pour un second conteneur, définir
`PDF_BACKUP_URL=http://pdf-backup:8000` et activer le profil Compose `pdf-ha`
à chaque déploiement (par exemple via `COMPOSE_PROFILES=pdf-ha`). Le premier
rendu dispose du délai entier. Le secours utilise uniquement le temps restant
après un échec rapide. Un délai épuisé ne déclenche aucun nouvel appel.
La route `/ready` expose `checks.pdf` et, si configuré, `checks.pdfBackup`.
Une seule cible saine suffit pour le contrôle PDF.
Dimensionner la mémoire pour deux instances et ajuster ce délai selon la
latence observée. Les deux conteneurs restent sur le même hôte. Seul le rendu
est rejoué. Aucune émission en attente n'est exécutée en arrière-plan.
