#!/bin/sh
# Sauvegarde périodique de PostgreSQL (exécuté par le service postgres-backup
# de docker-compose). Format custom (-Fc) : compressé, restaurable table par
# table avec pg_restore. Rotation locale sur BACKUP_KEEP fichiers. Chaque dump
# est vérifié par `pg_restore --list`, accompagné d'un SHA-256 et publié par
# renommage atomique seulement après ces contrôles.
#
# IMPORTANT : ces dumps restent sur le même hôte que la base. Ils protègent
# d'une fausse manœuvre (DELETE, migration ratée), pas d'une perte du serveur.
# Une copie hors site (rclone/scp vers un stockage objet) reste indispensable —
# voir docs/backups.md.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
BACKUP_INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
BACKUP_ONCE="${BACKUP_ONCE:-0}"
BACKUP_HEALTHCHECK_URL="${BACKUP_HEALTHCHECK_URL:-}"

mkdir -p "$BACKUP_DIR"

echo "[backup] démarrage — intervalle ${BACKUP_INTERVAL_SECONDS}s, rétention ${BACKUP_KEEP} dumps"

notify_healthcheck() {
  result="$1"
  [ -z "$BACKUP_HEALTHCHECK_URL" ] && return 0
  suffix=""
  [ "$result" = "failure" ] && suffix="/fail"
  wget -q -T 10 -O /dev/null "${BACKUP_HEALTHCHECK_URL}${suffix}" || true
}

while true; do
  run_status=0
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  tmp="$BACKUP_DIR/otabill-$ts.dump.partial"
  final="$BACKUP_DIR/otabill-$ts.dump"
  checksum_tmp="$BACKUP_DIR/otabill-$ts.dump.sha256.partial"
  checksum="$BACKUP_DIR/otabill-$ts.dump.sha256"

  # Écriture atomique : le fichier n'apparaît sous son nom final qu'une fois
  # le dump complet, pour qu'une rotation ou une copie hors site ne ramasse
  # jamais un dump tronqué.
  if pg_dump -Fc -f "$tmp" && pg_restore --list "$tmp" >/dev/null; then
    chmod 600 "$tmp"
    (cd "$BACKUP_DIR" && sha256sum "$(basename "$tmp")" | sed 's/\.partial$//' > "$(basename "$checksum_tmp")")
    mv "$tmp" "$final"
    mv "$checksum_tmp" "$checksum"
    date -u +%s > "$BACKUP_DIR/.local-last-success"
    echo "[backup] OK $final ($(du -h "$final" | cut -f1))"
    notify_healthcheck success
  else
    run_status=1
    rm -f "$tmp"
    rm -f "$checksum_tmp"
    echo "[backup] ÉCHEC du pg_dump à $ts" >&2
    notify_healthcheck failure
  fi

  # Rotation : garde les BACKUP_KEEP plus récents.
  ls -1t "$BACKUP_DIR"/otabill-*.dump 2>/dev/null | tail -n +"$((BACKUP_KEEP + 1))" | while read -r old; do
    rm -f "$old"
    rm -f "$old.sha256"
    echo "[backup] rotation : $old supprimé"
  done

  [ "$BACKUP_ONCE" = "1" ] && exit "$run_status"
  sleep "$BACKUP_INTERVAL_SECONDS"
done
