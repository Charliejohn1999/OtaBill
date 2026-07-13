#!/bin/sh
# Réplique uniquement les dumps finalisés et leurs checksums vers un remote
# rclone privé. Le remote doit idéalement être de type `crypt` au-dessus d'un
# bucket appartenant à un autre compte/fournisseur que le VPS.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_REMOTE="${BACKUP_REMOTE:?BACKUP_REMOTE est requis (ex: encrypted:otabill)}"
BACKUP_STATUS_DIR="${BACKUP_STATUS_DIR:-/status}"
OFFSITE_SYNC_INTERVAL_SECONDS="${OFFSITE_SYNC_INTERVAL_SECONDS:-3600}"
OFFSITE_SYNC_ONCE="${OFFSITE_SYNC_ONCE:-0}"
OFFSITE_HEALTHCHECK_URL="${OFFSITE_HEALTHCHECK_URL:-}"

mkdir -p "$BACKUP_STATUS_DIR"

notify_healthcheck() {
  result="$1"
  [ -z "$OFFSITE_HEALTHCHECK_URL" ] && return 0
  suffix=""
  [ "$result" = "failure" ] && suffix="/fail"
  wget -q -T 10 -O /dev/null "${OFFSITE_HEALTHCHECK_URL}${suffix}" || true
}

while true; do
  run_status=0
  if find "$BACKUP_DIR" -maxdepth 1 -name 'otabill-*.dump' -type f | grep -q .; then
    if (
      cd "$BACKUP_DIR"
      sha256sum -c otabill-*.dump.sha256
    ) && rclone copy "$BACKUP_DIR" "$BACKUP_REMOTE" \
      --include 'otabill-*.dump' \
      --include 'otabill-*.dump.sha256' \
      --immutable \
      --checksum \
      --transfers 1 \
      --checkers 2 \
      --log-level NOTICE; then
      date -u +%s > "$BACKUP_STATUS_DIR/offsite-last-success"
      echo "[backup-offsite] synchronisation et contrôle local OK"
      notify_healthcheck success
    else
      run_status=1
      echo "[backup-offsite] échec de synchronisation" >&2
      notify_healthcheck failure
    fi
  else
    run_status=1
    echo "[backup-offsite] aucun dump finalisé à synchroniser" >&2
  fi

  [ "$OFFSITE_SYNC_ONCE" = "1" ] && exit "$run_status"
  sleep "$OFFSITE_SYNC_INTERVAL_SECONDS"
done
