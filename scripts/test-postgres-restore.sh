#!/bin/sh
# Restaure le dump le plus récent dans une base jetable, contrôle l'archive et
# l'historique Prisma, puis supprime la base. Refuse tout nom non explicitement
# dédié à un test pour rendre impossible un `--clean` accidentel en production.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_FILE="${BACKUP_FILE:-}"
RESTORE_DATABASE="${RESTORE_DATABASE:-otabill_restore_check}"
KEEP_RESTORE_DATABASE="${KEEP_RESTORE_DATABASE:-0}"
BACKUP_STATUS_DIR="${BACKUP_STATUS_DIR:-/status}"

case "$RESTORE_DATABASE" in
  *_restore_check|*_restore_test) ;;
  *) echo "[restore-check] nom de base refusé: $RESTORE_DATABASE" >&2; exit 2 ;;
esac

[ "$RESTORE_DATABASE" != "${PGDATABASE:-}" ] || {
  echo "[restore-check] la base de test ne peut pas être PGDATABASE" >&2
  exit 2
}

if [ -z "$BACKUP_FILE" ]; then
  BACKUP_FILE="$(ls -1t "$BACKUP_DIR"/otabill-*.dump 2>/dev/null | head -n 1)"
fi
[ -n "$BACKUP_FILE" ] && [ -f "$BACKUP_FILE" ] || {
  echo "[restore-check] aucun dump disponible" >&2
  exit 1
}
[ -f "$BACKUP_FILE.sha256" ] || {
  echo "[restore-check] checksum absent pour $BACKUP_FILE" >&2
  exit 1
}

(cd "$(dirname "$BACKUP_FILE")" && sha256sum -c "$(basename "$BACKUP_FILE").sha256")
pg_restore --list "$BACKUP_FILE" >/dev/null

cleanup() {
  if [ "$KEEP_RESTORE_DATABASE" != "1" ]; then
    dropdb --if-exists --force "$RESTORE_DATABASE" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

dropdb --if-exists --force "$RESTORE_DATABASE" >/dev/null 2>&1 || true
createdb "$RESTORE_DATABASE"
pg_restore --exit-on-error --no-owner --no-privileges -d "$RESTORE_DATABASE" "$BACKUP_FILE"

failed_migrations="$(psql -At -d "$RESTORE_DATABASE" -c \
  'SELECT count(*) FROM "_prisma_migrations" WHERE "finished_at" IS NULL OR "rolled_back_at" IS NOT NULL')"
[ "$failed_migrations" = "0" ] || {
  echo "[restore-check] historique Prisma invalide: $failed_migrations migration(s)" >&2
  exit 1
}

psql -At -d "$RESTORE_DATABASE" -c 'SELECT count(*) FROM "User"' >/dev/null
mkdir -p "$BACKUP_STATUS_DIR"
date -u +%s > "$BACKUP_STATUS_DIR/restore-last-success"
echo "[restore-check] OK dump=$(basename "$BACKUP_FILE")"
