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
- backup local > 25 h, offsite > 25 h ou restore > 8 jours : page/dead-man switch ;
- disque > 80 %, mémoire proche de la limite ou redémarrages répétés : alerte VPS.

## Logs et erreurs

Chaque réponse porte `X-Request-Id`; les erreurs 5xx retournent ce même ID sans
stack interne. Pino retire cookies, Authorization et mots de passe. Sentry est
inactif sans DSN, `sendDefaultPii=false`, tracing désactivé, et son sanitizer
supprime URL/query, corps, cookies et headers d'authentification. C'est crucial
car une URL `/p/:token` est une capability d'accès à un document.

Le frontend reçoit `VITE_SENTRY_DSN` et la version immuable au **build**. Le DSN
n'est pas un secret, mais le projet Sentry doit restreindre les membres et sa
rétention. Aucun replay de session ni enregistrement de corps n'est activé.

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
