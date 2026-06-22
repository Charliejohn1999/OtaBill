#!/usr/bin/env bash
#
# Restauration PostgreSQL d'OtaBill à partir d'un dump produit par backup-db.sh.
#
#   ./scripts/restore-db.sh backups/otabill-20260622-030000.dump
#
# Le chemin du dump est obligatoire. Le script demande une confirmation explicite
# car la restauration ÉCRASE les données de la base cible (--clean).
#
# Deux modes, auto-détectés (identiques à backup-db.sh) :
#   1. DATABASE_URL défini  -> pg_restore direct.
#   2. Sinon                -> pg_restore via le conteneur $PG_CONTAINER.
#
# À tester régulièrement sur une base jetable : une sauvegarde non testée n'est
# pas une sauvegarde. Voir docs/backups.md.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-otabill}"
POSTGRES_DB="${POSTGRES_DB:-otabill}"
PG_CONTAINER="${PG_CONTAINER:-otabill-postgres}"

dumpfile="${1:-}"
if [[ -z "${dumpfile}" ]]; then
  echo "Usage: $0 <fichier.dump>" >&2
  exit 1
fi
if [[ ! -s "${dumpfile}" ]]; then
  echo "ERREUR: dump introuvable ou vide : ${dumpfile}" >&2
  exit 1
fi

target="${DATABASE_URL:-conteneur ${PG_CONTAINER} (${POSTGRES_DB})}"
echo "ATTENTION : la restauration va ÉCRASER les données de : ${target}"
read -r -p "Taper 'restore' pour confirmer : " confirm
if [[ "${confirm}" != "restore" ]]; then
  echo "Restauration annulée."
  exit 1
fi

if [[ -n "${DATABASE_URL:-}" ]]; then
  command -v pg_restore >/dev/null 2>&1 || { echo "ERREUR: pg_restore introuvable." >&2; exit 1; }
  echo "Mode: pg_restore direct (DATABASE_URL)"
  pg_restore --clean --if-exists --no-owner --no-privileges \
             --dbname="${DATABASE_URL}" "${dumpfile}"
else
  command -v docker >/dev/null 2>&1 || { echo "ERREUR: docker introuvable." >&2; exit 1; }
  echo "Mode: docker exec sur '${PG_CONTAINER}'"
  docker exec -i "${PG_CONTAINER}" \
    pg_restore --clean --if-exists --no-owner --no-privileges \
               --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" \
    < "${dumpfile}"
fi

echo "[$(date -Is)] Restauration terminée depuis ${dumpfile}."
