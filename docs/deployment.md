# Déploiement et rollback OtaBill

Ce runbook décrit le chemin réellement automatisé par `scripts/deploy.sh`. Le
déploiement est **forward-only** : sauvegarde vérifiée, migrations Prisma
explicites, démarrage ordonné, puis gate de readiness. Le backend ne lance plus
de migration à son démarrage.

## Pré-requis VPS

- Docker Engine et Docker Compose v2 à jour ;
- dépôt positionné sur un commit revu, sans modification locale ;
- `.env` hors Git, permissions `0600`, construit depuis `.env.example` ;
- DNS Cloudflare configuré et origine fermée (tunnel Cloudflare, ou certificat
  d'origine et pare-feu) selon
  [la politique proxy et headers](security-headers-cloudflare.md) ;
- espace disque contrôlé pour PostgreSQL, dumps, images et logs ;
- remote de sauvegarde hors VPS et restore récent selon [backups.md](backups.md).

Les images applicatives utilisent Node `22.14.0-alpine3.21`, Python
`3.12.8-slim-bookworm` et Nginx unprivileged `1.27.5-alpine`. PostgreSQL,
rclone et Ollama sont également épinglés dans Compose. Les mises à jour sont
proposées par Dependabot et doivent passer CI ; aucun tag `latest` n'est admis.

## Variables bloquantes

Avant toute production, définir au minimum :

- `POSTGRES_PASSWORD`, `PUBLIC_LINK_SECRET` aléatoire (32 caractères minimum) ;
- `CORS_ORIGIN`, `FRONTEND_URL`, `COMMERCIAL_EMAIL_ADDRESS` ;
- `EMAIL_FROM`, sur le domaine vérifié chez le fournisseur d'e-mail (jamais
  vide, jamais `onboarding@resend.dev`) : le déploiement s'arrête avant toute
  construction s'il manque, et le backend refuse de démarrer sans lui
  ([email-provider-setup.md](email-provider-setup.md)) ;
- `RESEND_API_KEY` ou `POSTMARK_SERVER_TOKEN` ;
- Otarie IA : `ANTHROPIC_API_KEY` pour l'activer. Si le fournisseur effectif
  est DeepSeek (`AI_CHAT_PROVIDER=deepseek`, ou seule `DEEPSEEK_API_KEY`
  renseignée), le déploiement s'arrête avant toute construction tant que
  `AI_CHAT_DEEPSEEK_PRODUCTION=1` n'est pas écrit : ce fournisseur traite les
  données en Chine et reste réservé aux essais
  ([ai-safety.md](ai-safety.md), « Frontière de données ») ;
- `REGISTRATION_MODE=closed`, sauf lancement produit explicitement validé ;
- `MCP_ENABLED=false` par défaut ; `true` seulement après la procédure
  d'activation de [mcp.md](mcp.md) ;
- `OTABILL_IMAGE_REPOSITORY` et un `OTABILL_IMAGE_TAG` immuable en cas de
  déploiement d'images préconstruites ;
- `OLLAMA_DATA_DIR` sur un disque persistant du VPS.

Avec le tunnel Cloudflare : `COMPOSE_PROFILES=cloudflare-tunnel`,
`CLOUDFLARE_TUNNEL_TOKEN` et `FRONTEND_BIND_ADDRESS=127.0.0.1`. Le script de
déploiement refuse de démarrer le profil sans jeton.

`node scripts/check-compose-environment.mjs` compare automatiquement toutes les
variables lues par le backend avec celles transmises par Compose.

## Déploiement normal

```bash
make deploy
```

`make deploy` équivaut exactement à :

```bash
set -a
. ./.env
set +a
sh scripts/deploy.sh
```

Le `.env` est chargé par le shell : toute valeur contenant des espaces ou des
`*` doit être entre guillemets (par exemple `REMINDERS_CRON="0 * * * *"`).

Le script exécute dans cet ordre :

1. validation Compose et build des trois images depuis le même commit ;
2. démarrage et healthcheck PostgreSQL ;
3. dump `pg_dump` immédiat, archive relue, checksum SHA-256 et renommage atomique ;
4. job one-shot `prisma migrate deploy` ;
5. démarrage backup, Ollama, PDF, backend puis frontend ;
6. attente de `/ready` : base joignable, 100 % des migrations appliquées,
   service PDF joignable et provider email configuré en production.

Un échec de readiness laisse les conteneurs et journaux disponibles pour le
diagnostic. Il ne déclenche jamais un rollback de base automatique.

Après le script, exécuter la [checklist production](production-validation.md),
notamment login, isolation de deux comptes, devis, émission, QR-facture, email
et lien public.

## Commandes courantes

Le `Makefile` regroupe les opérations du VPS ; `make` seul affiche la liste.

| Commande | Usage |
|---|---|
| `make update` | `git pull --ff-only` sur la branche courante puis `make deploy` ; refuse si des modifications locales existent |
| `make deploy` | Rebuild complet et sûr via `scripts/deploy.sh` |
| `make rebuild S=frontend` | Rebuild rapide d'un seul service, **sans** sauvegarde ni migration : uniquement si aucune migration Prisma n'a changé |
| `make logs S=backend` | Suit les logs (tous les services si `S` est absent) |
| `make ps` / `make status` | État des conteneurs / readiness du backend |
| `make backup` | Sauvegarde PostgreSQL immédiate |
| `make restart S=backend` | Redémarre un service sans rebuild |
| `make down` | Arrête les conteneurs en conservant les volumes |

Aucune cible n'exécute `down -v`, `migrate reset`, `db push` ou un seed.

## Rollback applicatif

Si aucune migration incompatible n'a été appliquée, revenir à une image revue
sans reconstruire ni toucher aux volumes :

```bash
export OTABILL_IMAGE_TAG=<tag-immuable-précédent>
docker compose up -d --no-build pdf-service backend frontend
curl --fail http://127.0.0.1:${BACKEND_PORT:-3001}/ready
```

Vérifier d'abord que l'ancienne image comprend le schéma désormais déployé. Si
ce n'est pas garanti, corriger par une migration roll-forward et une nouvelle
image.

## Incident de migration ou corruption

Ne jamais exécuter `prisma migrate reset`, `prisma db push`, un seed, `docker
compose down -v`, ni restaurer au-dessus de la base active. Geler les écritures,
conserver la base fautive, restaurer le dump vérifié dans une nouvelle base,
valider Prisma et les parcours critiques, puis basculer `DATABASE_URL` selon la
procédure de [restauration](backups.md#restauration-de-production).

## Arrêt et ordre de reprise

Pour une maintenance planifiée, couper d'abord le frontend ou le trafic
Cloudflare, puis backend/PDF, et PostgreSQL en dernier. À la reprise : PostgreSQL,
migration one-shot, PDF, backend après readiness interne, frontend, puis trafic.
Les réseaux `app_internal` et `data_internal` sont internes ; seuls Nginx est
public et les ports backend/PostgreSQL/Ollama sont liés à `127.0.0.1`.

## Ressources et journaux

Compose borne mémoire, CPU et PID par service. Les logs Docker utilisent
`json-file` avec `LOG_MAX_SIZE=10m` et `LOG_MAX_FILES=5` par défaut. Ajuster les
limites après mesure, jamais en supprimant les protections. Une saturation PDF
doit d'abord être traitée avec `PDF_MAX_CONCURRENCY`, la RAM et la limite de
requêtes, pas en multipliant aveuglément les workers.
