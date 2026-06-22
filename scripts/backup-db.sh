#!/usr/bin/env bash
#
# Sauvegarde PostgreSQL d'OtaBill.
#
# Produit un dump compressé au format custom (-Fc), horodaté, et purge les
# sauvegardes plus vieilles que la rétention configurée. Conçu pour être planifié
# en cron (idéalement quotidien) sur l'hôte qui fait tourner docker compose.
#
#   Exemple cron (tous les jours à 3h, log dans /var/log) :
#     0 3 * * * cd /opt/otabill && ./scripts/backup-db.sh >> /var/log/otabill-backup.log 2>&1
#
# Deux modes, auto-détectés :
#   1. DATABASE_URL défini  -> appelle pg_dump directement (utile pour une base
#      managée type Neon/Supabase/RDS, ou si le client psql est installé).
#   2. Sinon                -> dump via le conteneur Docker $PG_CONTAINER
#      (déploiement docker compose par défaut).
#
# Variables d'environnement (un .env à la racine est chargé s'il existe) :
#   DATABASE_URL            connexion directe (prioritaire si présente)
#   POSTGRES_USER           défaut: otabill   (mode conteneur)
#   POSTGRES_DB             défaut: otabill   (mode conteneur)
#   PG_CONTAINER            défaut: otabill-postgres
#   BACKUP_DIR              défaut: ./backups
#   BACKUP_RETENTION_DAYS   défaut: 30
#
# IMPORTANT : ce script écrit en local. Pour être réellement à l'abri d'une perte
# de serveur, copie ensuite $BACKUP_DIR vers un stockage offsite (bucket S3/
# Backblaze, autre hôte...). Voir docs/backups.md.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Charge les variables depuis .env à la racine, sans écraser celles déjà définies.
if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-otabill}"
POSTGRES_DB="${POSTGRES_DB:-otabill}"
PG_CONTAINER="${PG_CONTAINER:-otabill-postgres}"
BACKUP_DIR="${BACKUP_DIR:-${ROOT_DIR}/backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

timestamp="$(date +%Y%m%d-%H%M%S)"
outfile="${BACKUP_DIR}/otabill-${timestamp}.dump"
tmpfile="${outfile}.partial"

mkdir -p "${BACKUP_DIR}"

cleanup_partial() {
  [[ -f "${tmpfile}" ]] && rm -f "${tmpfile}"
}
trap cleanup_partial EXIT

echo "[$(date -Is)] Démarrage de la sauvegarde -> ${outfile}"

if [[ -n "${DATABASE_URL:-}" ]]; then
  if ! command -v pg_dump >/dev/null 2>&1; then
    echo "ERREUR: DATABASE_URL est défini mais pg_dump est introuvable sur le PATH." >&2
    exit 1
  fi
  echo "Mode: pg_dump direct (DATABASE_URL)"
  pg_dump --format=custom --no-owner --no-privileges --dbname="${DATABASE_URL}" --file="${tmpfile}"
else
  if ! command -v docker >/dev/null 2>&1; then
    echo "ERREUR: ni DATABASE_URL ni docker disponibles pour réaliser le dump." >&2
    exit 1
  fi
  if ! docker ps --format '{{.Names}}' | grep -qx "${PG_CONTAINER}"; then
    echo "ERREUR: le conteneur PostgreSQL '${PG_CONTAINER}' n'est pas en cours d'exécution." >&2
    exit 1
  fi
  echo "Mode: docker exec sur '${PG_CONTAINER}'"
  docker exec -t "${PG_CONTAINER}" \
    pg_dump --format=custom --no-owner --no-privileges \
            --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" \
    > "${tmpfile}"
fi

# Un dump valide n'est jamais vide. On refuse de garder un fichier de 0 octet.
if [[ ! -s "${tmpfile}" ]]; then
  echo "ERREUR: le dump produit est vide. Sauvegarde abandonnée." >&2
  exit 1
fi

mv "${tmpfile}" "${outfile}"
size="$(du -h "${outfile}" | cut -f1)"
echo "[$(date -Is)] Sauvegarde OK (${size}) : ${outfile}"

# Purge des sauvegardes au-delà de la rétention.
deleted="$(find "${BACKUP_DIR}" -maxdepth 1 -name 'otabill-*.dump' -type f \
  -mtime "+${BACKUP_RETENTION_DAYS}" -print -delete | wc -l | tr -d ' ')"
echo "Purge: ${deleted} sauvegarde(s) de plus de ${BACKUP_RETENTION_DAYS} jours supprimée(s)."

echo "[$(date -Is)] Terminé."
