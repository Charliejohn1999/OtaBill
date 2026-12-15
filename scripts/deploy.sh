#!/bin/sh
# Déploiement forward-only : aucun `down -v`, reset, db push ou seed.
set -eu

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
export OTABILL_IMAGE_TAG="${OTABILL_IMAGE_TAG:-$(git rev-parse --short=12 HEAD)}"

: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD est requis}"
: "${PUBLIC_LINK_SECRET:?PUBLIC_LINK_SECRET est requis}"
# Avant toute construction : sans expéditeur valide, le backend ne démarrerait pas.
sh "$(dirname "$0")/check-email-sender.sh"
# Otarie IA : DeepSeek n'entre pas en production sans accord écrit dans .env.
sh "$(dirname "$0")/check-ai-provider.sh"

docker compose -f "$COMPOSE_FILE" config --quiet
set -- postgres-backup ollama pdf-service backend frontend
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
docker compose -f "$COMPOSE_FILE" build backend pdf-service frontend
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
docker compose -f "$COMPOSE_FILE" up -d "$@"

attempt=0
until wget -q -O /dev/null "http://127.0.0.1:${BACKEND_PORT:-3001}/ready"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 45 ] || {
    echo "Readiness rouge : conserver les conteneurs et journaux pour diagnostic ; aucun rollback DB automatique." >&2
    exit 1
  }
  sleep 2
done

echo "Déploiement ${OTABILL_IMAGE_TAG} prêt. Exécuter la checklist navigateur avant signoff."
