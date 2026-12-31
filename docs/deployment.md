# Déploiement et rollback OtaBill

Ce runbook décrit le chemin réellement automatisé par `scripts/deploy.sh`. Le
déploiement est **forward-only** : sauvegarde vérifiée, migrations Prisma
explicites, démarrage ordonné, puis gate de readiness. Le backend ne lance plus
de migration à son démarrage. Si la nouvelle version ne démarre pas et n'a
apporté aucune migration, la version précédente est remise en service toute
seule ; `make rollback` fait le même retour à la demande. La base, elle, n'est
jamais ramenée en arrière.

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
La CI analyse les trois images à chaque passage (`scripts/scan-images.sh`,
rapport dans le résumé du job, sans bloquer) : des failles corrigées en amont
signalent une image de base à mettre à jour, donc une proposition Dependabot à
fusionner.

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
- `OTABILL_IMAGE_TAG` vide : chaque déploiement étiquette ses images avec le
  SHA du commit (la valeur `local` de développement est traitée comme vide) ;
- `OLLAMA_DATA_DIR` sur un disque persistant du VPS, sauf `OLLAMA_ENABLED=0`.

## Services facultatifs

Le script démarre toujours PostgreSQL, la sauvegarde locale, le service PDF, le
backend et le frontend. Le reste dépend du `.env` :

| Service | Démarré quand | Pour l'éteindre |
|---|---|---|
| Ollama (brief de secours) | par défaut | `OLLAMA_ENABLED=0`, à poser dès qu'Otarie tourne avec un fournisseur hébergé : jusqu'à 4 Go de mémoire rendus, l'écran de l'assistant dit qu'il n'est pas activé au lieu de proposer le brief |
| Essai de restauration hebdomadaire | par défaut | `RESTORE_CHECK_ENABLED=0` |
| Copie hors site chiffrée | `BACKUP_REMOTE` renseigné **et** fichier rclone présent | vider `BACKUP_REMOTE` |
| Secours PDF | `COMPOSE_PROFILES=pdf-ha` et `PDF_BACKUP_URL` | retirer le profil |
| Tunnel Cloudflare | `COMPOSE_PROFILES=cloudflare-tunnel` et son jeton | retirer le profil |

Un service éteint depuis le déploiement précédent est arrêté et son conteneur
retiré ; ses données restent (modèles d'Ollama, dumps). Un `BACKUP_REMOTE`
renseigné sans fichier rclone n'arrête pas le déploiement, pour qu'un correctif
urgent puisse partir : l'absence de copie hors site est écrite à la fin du
déploiement, affichée dans l'administration et rappelée par e-mail chaque
semaine ([backups.md](backups.md)).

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

1. contrôles avant toute construction (expéditeur des e-mails, fournisseur
   d'IA), validation Compose, puis build des trois images depuis le même
   commit, étiquetées avec son SHA (ou tirage depuis le registre, voir
   « Images publiées par la CI ») ;
2. démarrage et healthcheck PostgreSQL ;
3. dump `pg_dump` immédiat, archive relue, checksum SHA-256 et renommage atomique ;
4. job one-shot `prisma migrate deploy` ;
5. démarrage backup, PDF, backend, frontend et services facultatifs ;
6. attente de `/ready` : base joignable, 100 % des migrations appliquées,
   service PDF joignable et provider email configuré en production ;
7. version notée dans `.deploy/history`, images des versions plus anciennes
   retirées sauf les trois dernières (`DEPLOY_KEEP_IMAGES`).

### Quand `/ready` reste rouge

- **Sans nouvelle migration** : les images de la version précédente sont
  remises en service toutes seules, `/ready` est attendu de nouveau, et le
  script sort en erreur en disant que le déploiement est annulé. Le dépôt reste
  sur le commit fautif : lire `make logs S=backend`, corriger, redéployer.
  `DEPLOY_AUTO_ROLLBACK=0` coupe ce retour automatique.
- **Avec une nouvelle migration** : rien n'est défait. L'ancien code tournerait
  sur un schéma plus récent que lui ; le script nomme les migrations en cause
  et laisse conteneurs et journaux en place pour le diagnostic. La suite est
  une décision humaine (voir « Retour arrière »).

Aucun de ces deux cas ne touche à la base : pas de restauration, pas de
`migrate reset`.

### État du déploiement

Le dossier `.deploy/` (ignoré par Git) porte quatre fichiers texte :
`history` (versions dont le déploiement a réussi, dans l'ordre), `current`
(version dont les conteneurs tournent), `schema` (dernière version dont les
migrations ont été appliquées) et `rolled-back` (versions quittées par un
retour arrière, que le choix automatique ne propose plus). Le tag `local` des
images suit la version en service, pour qu'une commande Compose lancée à la
main ne reparte pas sur une image ancienne.

Après le script, exécuter la [checklist production](production-validation.md),
notamment login, isolation de deux comptes, devis, émission, QR-facture, email
et lien public.

## Commandes courantes

Le `Makefile` regroupe les opérations du VPS ; `make` seul affiche la liste.

| Commande | Usage |
|---|---|
| `make update` | `git pull --ff-only` sur la branche courante puis `make deploy` ; refuse si des modifications locales existent |
| `make deploy` | Rebuild complet et sûr via `scripts/deploy.sh` |
| `make rollback` | Revient à la version précédente sans reconstruire ; `TO=<sha>` pour une version précise de `.deploy/history`, `FORCE=1` pour passer outre le contrôle des migrations |
| `make rebuild S=frontend` | Rebuild rapide d'un seul service, **sans** sauvegarde ni migration : uniquement si aucune migration Prisma n'a changé |
| `make logs S=backend` | Suit les logs (tous les services si `S` est absent) |
| `make ps` / `make status` | État des conteneurs / readiness du backend |
| `make backup` | Sauvegarde PostgreSQL immédiate |
| `make restart S=backend` | Redémarre un service sans rebuild |
| `make down` | Arrête tous les conteneurs, services facultatifs compris, en conservant les volumes |

Aucune cible n'exécute `down -v`, `migrate reset`, `db push` ou un seed.

## Retour arrière

```bash
make rollback            # version en service avant la version actuelle
make rollback TO=<sha>   # version précise, parmi celles de .deploy/history
```

Seuls le service PDF, le backend et le frontend repartent sur les images de la
version visée, sans reconstruction et sans toucher aux volumes ; `/ready` est
attendu avant de déclarer le retour réussi. Les images des trois dernières
versions déployées restent sur le serveur pour cela.

Le script refuse le retour quand la base porte des migrations que la version
visée ne connaît pas, et les nomme. Deux issues :

- corriger par une nouvelle version (roll-forward), c'est la voie normale ;
- `make rollback FORCE=1`, seulement après avoir vérifié que ces migrations ne
  font qu'ajouter (table, colonne facultative, index) : l'ancien code ignore
  alors ce qu'il ne connaît pas. Une migration qui renomme, supprime ou rend
  une colonne obligatoire casse l'ancien code.

Après un retour, le dépôt reste sur son commit : corriger puis `make update`.
Le premier déploiement fait avec ce script n'a pas encore de version
précédente enregistrée si les images en service portaient le tag `local`.

`scripts/test-deploy-rollback.sh` rejoue tout cela en CI avec Docker sur une
pile de doublures : déploiements réussis, version qui ne démarre pas (retour
automatique), version qui ne démarre pas après une migration (pas de retour),
retours à la main, purge des images, services facultatifs, registre.

## Images publiées par la CI

Par défaut le serveur construit lui-même les images, ce qui prend plusieurs
minutes et de la mémoire. La CI peut les construire à sa place :

1. dans GitHub, créer la variable de dépôt `PUBLISH_IMAGES` avec la valeur
   `true` (Settings, Secrets and variables, Actions, Variables). Chaque commit
   de `main` dont la CI est verte publie alors
   `ghcr.io/<compte>/otabill/{backend,pdf-service,frontend}:<sha>` (job
   `publish-images`) ;
2. sur le serveur, se connecter une fois au registre avec un jeton en lecture
   seule (`read:packages`) : `docker login ghcr.io -u <compte>` ;
3. dans `.env` : `OTABILL_IMAGE_REPOSITORY=ghcr.io/<compte>/otabill` (en
   minuscules) et `OTABILL_DEPLOY_PULL=1`.

`make update` tire alors les images du commit au lieu de les construire. Si
elles n'y sont pas (CI encore en cours ou rouge), le déploiement s'arrête avant
d'avoir touché à quoi que ce soit et la version en service reste en place.
`make rollback` reprend au registre une image qui a quitté le serveur. Les
commandes de publication et le tirage sont essayés en CI contre un registre
local ; la publication vers `ghcr.io` elle-même ne peut être essayée qu'une
fois la variable posée.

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
