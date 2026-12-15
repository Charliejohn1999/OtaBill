#!/bin/sh
# Déploiement forward-only : aucun `down -v`, reset, db push ou seed.
set -eu

HERE="$(dirname "$0")"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
# La version déployée porte le SHA du commit. `local` est la valeur de
# développement de .env.example : gardée telle quelle, chaque déploiement
# écraserait l'image du précédent et aucun retour arrière ne serait possible.
if [ -z "${OTABILL_IMAGE_TAG:-}" ] || [ "$OTABILL_IMAGE_TAG" = "local" ]; then
  OTABILL_IMAGE_TAG="$(git rev-parse --short=12 HEAD)"
fi
export OTABILL_IMAGE_TAG
DEPLOY_STATE_DIR="${DEPLOY_STATE_DIR:-.deploy}"
IMAGE_REPOSITORY="${OTABILL_IMAGE_REPOSITORY:-otabill}"

: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD est requis}"
: "${PUBLIC_LINK_SECRET:?PUBLIC_LINK_SECRET est requis}"
# Avant toute construction : sans expéditeur valide, le backend ne démarrerait pas.
sh "$HERE/check-email-sender.sh"
# Otarie IA : DeepSeek n'entre pas en production sans accord écrit dans .env.
sh "$HERE/check-ai-provider.sh"

docker compose -f "$COMPOSE_FILE" config --quiet
set -- postgres-backup pdf-service backend frontend

# Ollama ne sert qu'au brief de secours, quand aucun fournisseur d'IA hébergé
# n'est configuré. OLLAMA_ENABLED=0 ne le démarre pas (jusqu'à 4 Go rendus).
if [ "${OLLAMA_ENABLED:-1}" != "0" ]; then
  set -- "$@" ollama
fi
# Essai de restauration hebdomadaire du dernier dump (docs/backups.md).
if [ "${RESTORE_CHECK_ENABLED:-1}" != "0" ]; then
  set -- "$@" postgres-restore-check
fi
# Copie hors site : démarrée dès qu'un remote et son fichier rclone existent.
# Un réglage incomplet n'arrête pas le déploiement (un correctif urgent doit
# pouvoir partir) : il est rappelé à la fin, et par e-mail chaque semaine.
offsite_missing="BACKUP_REMOTE vide"
if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone_config="${RCLONE_CONFIG_FILE:-/etc/otabill/rclone.conf}"
  if [ -f "$rclone_config" ]; then
    offsite_missing=""
    set -- "$@" postgres-backup-offsite
  else
    offsite_missing="BACKUP_REMOTE est réglé mais le fichier $rclone_config n'existe pas"
  fi
fi

if docker compose -f "$COMPOSE_FILE" config --services | grep -qx pdf-backup; then
  if ! docker compose -f "$COMPOSE_FILE" config --environment | grep -E '^PDF_BACKUP_URL=http://pdf-backup:8000/?$' >/dev/null; then
    echo "Le profil pdf-ha requiert PDF_BACKUP_URL=http://pdf-backup:8000" >&2
    exit 1
  fi
  set -- "$@" pdf-backup
elif docker compose -f "$COMPOSE_FILE" config --environment | grep -E '^PDF_BACKUP_URL=http://pdf-backup:8000/?$' >/dev/null; then
  echo "Le secours PDF local requiert COMPOSE_PROFILES=pdf-ha" >&2
  exit 1
fi
if docker compose -f "$COMPOSE_FILE" config --services | grep -qx cloudflared; then
  : "${CLOUDFLARE_TUNNEL_TOKEN:?Le profil cloudflare-tunnel requiert CLOUDFLARE_TUNNEL_TOKEN}"
  set -- "$@" cloudflared
fi

# Premier passage avec ce script : la version en service n'est écrite nulle
# part. Elle est relevée sur le conteneur du backend, pour que le retour
# arrière existe dès ce déploiement.
if [ ! -s "$DEPLOY_STATE_DIR/current" ]; then
  running_id="$(docker compose -f "$COMPOSE_FILE" ps -q backend 2>/dev/null | head -n 1)"
  running_tag=""
  if [ -n "$running_id" ]; then
    running_tag="$(docker inspect --format '{{.Config.Image}}' "$running_id" 2>/dev/null | sed -n "s#^$IMAGE_REPOSITORY/backend:##p")"
  fi
  if [ -n "$running_tag" ] && [ "$running_tag" != "local" ] && [ "$running_tag" != "$OTABILL_IMAGE_TAG" ]; then
    mkdir -p "$DEPLOY_STATE_DIR"
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$running_tag" >> "$DEPLOY_STATE_DIR/history"
    printf '%s\n' "$running_tag" > "$DEPLOY_STATE_DIR/current"
  fi
fi

# Images : construites sur place, ou tirées d'un registre quand la CI les
# publie (OTABILL_DEPLOY_PULL=1 avec OTABILL_IMAGE_REPOSITORY, docs/deployment.md).
if [ "${OTABILL_DEPLOY_PULL:-0}" = "1" ]; then
  # Rien n'a encore été touché : un échec ici laisse la version en service.
  docker compose -f "$COMPOSE_FILE" pull backend pdf-service frontend || {
    echo "Les images $IMAGE_REPOSITORY/*:$OTABILL_IMAGE_TAG ne sont pas dans le registre, ou ce serveur n'y est pas connecté (docker login). La CI de ce commit a-t-elle fini de les publier ? La version en service n'a pas bougé. Pour construire sur place, remettre OTABILL_DEPLOY_PULL=0 dans .env." >&2
    exit 1
  }
else
  docker compose -f "$COMPOSE_FILE" build backend pdf-service frontend
fi
docker compose -f "$COMPOSE_FILE" up -d postgres

attempt=0
until docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_isready -U "${POSTGRES_USER:-otabill}" -d "${POSTGRES_DB:-otabill}" >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || { echo "PostgreSQL indisponible après 60 secondes" >&2; exit 1; }
  sleep 2
done

# Le backup est obligatoire avant la migration, y compris lors d'un premier
# déploiement (le dump vide prouve au moins la chaîne opératoire).
docker compose -f "$COMPOSE_FILE" run --rm -e BACKUP_ONCE=1 postgres-backup
docker compose -f "$COMPOSE_FILE" up --abort-on-container-exit --exit-code-from migrate migrate
# La base porte désormais les migrations de cette version, même si la suite
# échoue : le retour arrière compare toujours avec elle.
mkdir -p "$DEPLOY_STATE_DIR"
printf '%s\n' "$OTABILL_IMAGE_TAG" > "$DEPLOY_STATE_DIR/schema"
# À partir d'ici, ce sont les conteneurs de cette version qui tournent.
printf '%s\n' "$OTABILL_IMAGE_TAG" > "$DEPLOY_STATE_DIR/current"
docker compose -f "$COMPOSE_FILE" up -d "$@"

# Un service facultatif éteint depuis le dernier déploiement ne doit pas
# rester en marche : son conteneur est retiré. Les données restent (modèles
# d'Ollama dans OLLAMA_DATA_DIR, dumps dans leur volume).
retire() {
  docker compose -f "$COMPOSE_FILE" stop "$1" >/dev/null 2>&1 || true
  docker compose -f "$COMPOSE_FILE" rm -f "$1" >/dev/null 2>&1 || true
}
[ "${OLLAMA_ENABLED:-1}" != "0" ] || retire ollama
[ "${RESTORE_CHECK_ENABLED:-1}" != "0" ] || retire postgres-restore-check
[ -z "$offsite_missing" ] || retire postgres-backup-offsite

attempt=0
until wget -q -O /dev/null "http://127.0.0.1:${BACKEND_PORT:-3001}/ready"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt "${DEPLOY_READY_ATTEMPTS:-45}" ] || {
    echo "Readiness rouge pour ${OTABILL_IMAGE_TAG}." >&2
    # Retour automatique à la version en service avant ce déploiement, quand
    # il est sûr : mêmes migrations, images encore présentes. Jamais de
    # retour arrière de la base.
    if [ "${DEPLOY_AUTO_ROLLBACK:-1}" = "1" ] && FORCE=0 TO="" sh "$HERE/rollback.sh"; then
      echo "Déploiement ${OTABILL_IMAGE_TAG} annulé : la version précédente est de nouveau en service. Lire les journaux avant de recommencer (make logs S=backend)." >&2
    else
      echo "Les conteneurs et les journaux sont conservés pour le diagnostic (make logs S=backend). Aucun retour arrière de la base." >&2
    fi
    exit 1
  }
  sleep 2
done

# Trace des versions dont le déploiement a réussi : `make rollback` s'en sert.
printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$OTABILL_IMAGE_TAG" >> "$DEPLOY_STATE_DIR/history"
# `local` suit la version en service : une commande Compose lancée à la main
# (tag par défaut) retrouve ces images, pas celles d'un ancien déploiement.
for service in backend pdf-service frontend; do
  docker tag "$IMAGE_REPOSITORY/$service:$OTABILL_IMAGE_TAG" "$IMAGE_REPOSITORY/$service:local" >/dev/null 2>&1 || true
done

# Les images des versions plus anciennes sont retirées, sauf les dernières
# (DEPLOY_KEEP_IMAGES, 3 par défaut), gardées pour le retour arrière.
keep_tags="$(awk '{ print $2 }' "$DEPLOY_STATE_DIR/history" | awk '{ last[$0] = NR } END { for (tag in last) print last[tag], tag }' \
  | sort -rn | head -n "${DEPLOY_KEEP_IMAGES:-3}" | awk '{ print $2 }')"
for service in backend pdf-service frontend; do
  docker image ls --format '{{.Tag}}' "$IMAGE_REPOSITORY/$service" 2>/dev/null | while read -r tag; do
    case "$tag" in ''|'<none>'|local) continue ;; esac
    echo "$keep_tags" | grep -qxF "$tag" && continue
    docker image rm "$IMAGE_REPOSITORY/$service:$tag" >/dev/null 2>&1 || true
  done
done

if [ -n "$offsite_missing" ]; then
  echo "ATTENTION : aucune copie hors site des sauvegardes ($offsite_missing). Une panne du serveur emporterait la base et ses dumps. Voir docs/backups.md, section « Copie hors site chiffrée »." >&2
fi
echo "Déploiement ${OTABILL_IMAGE_TAG} prêt. Exécuter la checklist navigateur avant signoff."
