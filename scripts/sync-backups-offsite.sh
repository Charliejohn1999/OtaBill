#!/bin/sh
# Copie hors site des dumps finalisés et de leurs checksums vers un remote
# rclone privé, sur un compte ou un fournisseur distinct de celui du VPS.
#
# Chiffrement : le remote attendu est de type `crypt` (docs/backups.md). Un
# remote en clair n'arrête pas la copie, parce qu'une sauvegarde lisible vaut
# mieux qu'aucune, mais il est signalé dans les journaux et dans le volume
# d'état, que le backend lit pour prévenir l'administrateur.
#
# Rétention : après une copie réussie, les dumps distants qui ne sont plus
# retenus par la règle (tout sur OFFSITE_KEEP_ALL_DAYS jours, le dernier de
# chaque jour sur OFFSITE_KEEP_DAILY_DAYS jours, le dernier de chaque mois sur
# OFFSITE_KEEP_MONTHLY_MONTHS mois) sont supprimés. OFFSITE_PRUNE=0 laisse la
# rétention au stockage (clé sans droit de suppression, règle de cycle de vie).
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_REMOTE="${BACKUP_REMOTE:?BACKUP_REMOTE est requis (ex: encrypted:otabill)}"
BACKUP_STATUS_DIR="${BACKUP_STATUS_DIR:-/status}"
OFFSITE_SYNC_INTERVAL_SECONDS="${OFFSITE_SYNC_INTERVAL_SECONDS:-3600}"
OFFSITE_SYNC_ONCE="${OFFSITE_SYNC_ONCE:-0}"
OFFSITE_HEALTHCHECK_URL="${OFFSITE_HEALTHCHECK_URL:-}"
OFFSITE_PRUNE="${OFFSITE_PRUNE:-1}"
OFFSITE_KEEP_ALL_DAYS="${OFFSITE_KEEP_ALL_DAYS:-7}"
OFFSITE_KEEP_DAILY_DAYS="${OFFSITE_KEEP_DAILY_DAYS:-90}"
OFFSITE_KEEP_MONTHLY_MONTHS="${OFFSITE_KEEP_MONTHLY_MONTHS:-12}"
SELECT_EXPIRED="${SELECT_EXPIRED:-/usr/local/bin/select-expired-backups.sh}"

mkdir -p "$BACKUP_STATUS_DIR"

notify_healthcheck() {
  result="$1"
  [ -z "$OFFSITE_HEALTHCHECK_URL" ] && return 0
  suffix=""
  [ "$result" = "failure" ] && suffix="/fail"
  wget -q -T 10 -O /dev/null "${OFFSITE_HEALTHCHECK_URL}${suffix}" || true
}

# Type du remote tel que rclone le lit dans sa configuration (`crypt` attendu).
remote_type() {
  case "$BACKUP_REMOTE" in
    *:*) rclone config show "${BACKUP_REMOTE%%:*}" 2>/dev/null | sed -n 's/^type *= *//p' | head -n 1 ;;
    *) echo local ;;
  esac
}

# Chemin distant d'un fichier, que le remote finisse par « : », « / » ou un nom.
remote_path() {
  case "$BACKUP_REMOTE" in
    *:|*/) printf '%s%s' "$BACKUP_REMOTE" "$1" ;;
    *) printf '%s/%s' "$BACKUP_REMOTE" "$1" ;;
  esac
}

# Noms des dumps présents sur le remote (vide s'il est neuf ou illisible).
remote_dumps() {
  rclone lsf "$BACKUP_REMOTE" --files-only --include 'otabill-*.dump' 2>/dev/null
}

# Dumps locaux finalisés : le dump et son checksum existent tous les deux.
local_dumps() {
  ls -1 "$BACKUP_DIR" | grep '^otabill-.*\.dump$' | LC_ALL=C sort | while read -r name; do
    if [ -f "$BACKUP_DIR/$name.sha256" ]; then echo "$name"; fi
  done
}

select_expired() {
  KEEP_ALL_DAYS="$OFFSITE_KEEP_ALL_DAYS" KEEP_DAILY_DAYS="$OFFSITE_KEEP_DAILY_DAYS" \
    KEEP_MONTHLY_MONTHS="$OFFSITE_KEEP_MONTHLY_MONTHS" sh "$SELECT_EXPIRED"
}

# Liste des fichiers à copier. Avec la purge active, un dump local que la
# règle ne retient plus n'est pas renvoyé : sinon chaque passe le recopierait
# pour le supprimer aussitôt.
write_copy_list() {
  list="$1"
  : > "$list"
  locals="$(local_dumps)"
  [ -n "$locals" ] || return 1
  skipped=""
  if [ "$OFFSITE_PRUNE" = "1" ]; then
    remotes="$(remote_dumps || true)"
    skipped="$(printf '%s\n%s\n' "$locals" "$remotes" | LC_ALL=C sort -u | select_expired)" || skipped=""
  fi
  echo "$locals" | while read -r name; do
    if [ -n "$skipped" ] && echo "$skipped" | grep -qxF "$name"; then continue; fi
    printf '%s\n%s.sha256\n' "$name" "$name" >> "$list"
  done
}

# Purge distante. Elle ne s'exécute qu'après une copie réussie et seulement si
# le dernier dump local est bien lisible sur le remote : une copie qui échoue
# en silence ne doit jamais faire reculer la copie hors site.
prune_remote() {
  [ "$OFFSITE_PRUNE" = "1" ] || return 0
  newest_local="$(local_dumps | tail -n 1)"
  listing="$(remote_dumps)" || {
    echo "[backup-offsite] purge ignorée : contenu distant illisible" >&2
    return 0
  }
  echo "$listing" | grep -qxF "$newest_local" || {
    echo "[backup-offsite] purge ignorée : $newest_local absent du stockage distant" >&2
    return 0
  }
  expired="$(echo "$listing" | select_expired)" || {
    echo "[backup-offsite] purge ignorée : règle de conservation invalide" >&2
    return 0
  }
  echo "$expired" | while read -r name; do
    [ -n "$name" ] || continue
    if rclone deletefile "$(remote_path "$name")" --log-level NOTICE; then
      rclone deletefile "$(remote_path "$name.sha256")" --log-level ERROR 2>/dev/null || true
      echo "[backup-offsite] rétention : $name supprimé du stockage distant"
    else
      echo "[backup-offsite] purge refusée pour $name : si la clé n'a pas le droit de supprimer, régler la rétention côté stockage et poser OFFSITE_PRUNE=0" >&2
      break
    fi
  done
}

# Relecture du dernier dump sur le stockage distant, par empreinte. Avec un
# remote chiffré, `rclone copy --checksum` ne compare que les tailles (crypt
# n'expose pas d'empreinte) : `cryptcheck` rechiffre le dump local avec le
# nonce du fichier distant et compare à l'empreinte que rend le stockage. Un
# écart avéré (fichier absent ou différent) fait échouer la passe ; une
# relecture impossible (stockage sans empreinte) est seulement signalée.
verify_newest() {
  newest="$(local_dumps | tail -n 1)"
  [ -n "$newest" ] || return 0
  printf '%s\n%s.sha256\n' "$newest" "$newest" > "$CHECK_LIST"
  : > "$CHECK_DIFFER"
  : > "$CHECK_MISSING"
  check=check
  [ "$1" = "crypt" ] && check=cryptcheck
  if rclone "$check" "$BACKUP_DIR" "$BACKUP_REMOTE" --one-way --files-from "$CHECK_LIST" \
    --differ "$CHECK_DIFFER" --missing-on-dst "$CHECK_MISSING" --log-level ERROR 2>"$CHECK_LOG"; then
    echo "[backup-offsite] $newest relu sur le stockage distant : identique"
    return 0
  fi
  if [ -s "$CHECK_DIFFER" ] || [ -s "$CHECK_MISSING" ]; then
    cat "$CHECK_LOG" >&2
    echo "[backup-offsite] $newest est absent ou différent sur le stockage distant. Supprimer ce fichier du stockage pour qu'il soit renvoyé à la passe suivante." >&2
    return 1
  fi
  echo "[backup-offsite] relecture de $newest impossible (stockage sans empreinte ou injoignable) : copie non vérifiée" >&2
  return 0
}

COPY_LIST="$(mktemp)"
CHECK_LIST="$(mktemp)"
CHECK_DIFFER="$(mktemp)"
CHECK_MISSING="$(mktemp)"
CHECK_LOG="$(mktemp)"

while true; do
  run_status=0
  type="$(remote_type)"
  printf '%s\n' "${type:-inconnu}" > "$BACKUP_STATUS_DIR/offsite-remote-type"
  if [ "$type" != "crypt" ]; then
    echo "[backup-offsite] ATTENTION : le remote ${BACKUP_REMOTE%%:*} est de type « ${type:-inconnu} », pas « crypt ». Les dumps partent en clair (docs/backups.md)." >&2
  fi

  if write_copy_list "$COPY_LIST"; then
    if (
      cd "$BACKUP_DIR"
      sha256sum -c otabill-*.dump.sha256
    ) && rclone copy "$BACKUP_DIR" "$BACKUP_REMOTE" \
      --files-from "$COPY_LIST" \
      --immutable \
      --checksum \
      --transfers 1 \
      --checkers 2 \
      --log-level NOTICE && verify_newest "$type"; then
      date -u +%s > "$BACKUP_STATUS_DIR/offsite-last-success"
      echo "[backup-offsite] synchronisation et contrôle local OK"
      prune_remote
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
