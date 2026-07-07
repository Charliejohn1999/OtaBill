#!/bin/sh
# Sauvegarde périodique de PostgreSQL (exécuté par le service postgres-backup
# de docker-compose). Format custom (-Fc) : compressé, restaurable table par
# table avec pg_restore. Rotation locale sur BACKUP_KEEP fichiers.
#
# IMPORTANT : ces dumps restent sur le même hôte que la base. Ils protègent
# d'une fausse manœuvre (DELETE, migration ratée), pas d'une perte du serveur.
# Une copie hors site (rclone/scp vers un stockage objet) reste indispensable —
# voir docs/backups.md.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
BACKUP_INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"

mkdir -p "$BACKUP_DIR"

echo "[backup] démarrage — intervalle ${BACKUP_INTERVAL_SECONDS}s, rétention ${BACKUP_KEEP} dumps"

while true; do
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  tmp="$BACKUP_DIR/otabill-$ts.dump.partial"
  final="$BACKUP_DIR/otabill-$ts.dump"

  # Écriture atomique : le fichier n'apparaît sous son nom final qu'une fois
  # le dump complet, pour qu'une rotation ou une copie hors site ne ramasse
  # jamais un dump tronqué.
  if pg_dump -Fc -f "$tmp"; then
    mv "$tmp" "$final"
    echo "[backup] OK $final ($(du -h "$final" | cut -f1))"
  else
    rm -f "$tmp"
    echo "[backup] ÉCHEC du pg_dump à $ts" >&2
  fi

  # Rotation : garde les BACKUP_KEEP plus récents.
  ls -1t "$BACKUP_DIR"/otabill-*.dump 2>/dev/null | tail -n +"$((BACKUP_KEEP + 1))" | while read -r old; do
    rm -f "$old"
    echo "[backup] rotation : $old supprimé"
  done

  sleep "$BACKUP_INTERVAL_SECONDS"
done
