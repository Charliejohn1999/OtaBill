#!/bin/sh
# Sauvegarde périodique de PostgreSQL (exécuté par le service postgres-backup
# de docker-compose). Format custom (-Fc) : compressé, restaurable table par
# table avec pg_restore. Chaque dump est vérifié par `pg_restore --list`,
# accompagné d'un SHA-256 et publié par renommage atomique seulement après ces
# contrôles.
#
# Rotation locale : les BACKUP_KEEP derniers dumps, plus le dernier dump de
# chacun des BACKUP_KEEP_DAYS derniers jours. Chaque déploiement ajoute un
# dump : sans la seconde règle, quatorze déploiements rapprochés ne laissaient
# plus aucun dump de la veille.
#
# IMPORTANT : ces dumps restent sur le même hôte que la base. Ils protègent
# d'une fausse manœuvre (DELETE, migration ratée), pas d'une perte du serveur.
# La copie hors site chiffrée (profil offsite-backup) reste indispensable :
# voir docs/backups.md.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_STATUS_DIR="${BACKUP_STATUS_DIR:-}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
SELECT_EXPIRED="${SELECT_EXPIRED:-/usr/local/bin/select-expired-backups.sh}"
BACKUP_INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
BACKUP_ONCE="${BACKUP_ONCE:-0}"
BACKUP_HEALTHCHECK_URL="${BACKUP_HEALTHCHECK_URL:-}"

mkdir -p "$BACKUP_DIR"

echo "[backup] démarrage : intervalle ${BACKUP_INTERVAL_SECONDS}s, rétention ${BACKUP_KEEP} dumps et ${BACKUP_KEEP_DAYS} jours"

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
    # Même marqueur dans le volume d'état, que le backend lit pour alerter
    # l'administrateur (le volume des dumps ne lui est jamais monté).
    if [ -n "$BACKUP_STATUS_DIR" ]; then
      mkdir -p "$BACKUP_STATUS_DIR" && date -u +%s > "$BACKUP_STATUS_DIR/local-last-success" || true
    fi
    echo "[backup] OK $final ($(du -h "$final" | cut -f1))"
    notify_healthcheck success
  else
    run_status=1
    rm -f "$tmp"
    rm -f "$checksum_tmp"
    echo "[backup] ÉCHEC du pg_dump à $ts" >&2
    notify_healthcheck failure
  fi

  # Rotation. Une politique refusée (variable invalide) ne supprime rien.
  if expired="$(ls -1 "$BACKUP_DIR" | KEEP_LAST="$BACKUP_KEEP" KEEP_DAILY_DAYS="$BACKUP_KEEP_DAYS" sh "$SELECT_EXPIRED")"; then
    echo "$expired" | while read -r old; do
      [ -n "$old" ] || continue
      rm -f "$BACKUP_DIR/$old" "$BACKUP_DIR/$old.sha256"
      echo "[backup] rotation : $old supprimé"
    done
  else
    echo "[backup] rotation ignorée : règle de conservation invalide" >&2
  fi

  [ "$BACKUP_ONCE" = "1" ] && exit "$run_status"
  sleep "$BACKUP_INTERVAL_SECONDS"
done
