#!/bin/sh
set -eu

MARKER="${1:?chemin du marqueur requis}"
MAX_AGE_SECONDS="${2:-90000}"

[ -f "$MARKER" ] || {
  echo "[backup-health] marqueur absent: $MARKER" >&2
  exit 1
}

now="$(date -u +%s)"
last="$(tr -dc '0-9' < "$MARKER")"
[ -n "$last" ] || {
  echo "[backup-health] marqueur invalide: $MARKER" >&2
  exit 1
}

age="$((now - last))"
[ "$age" -ge 0 ] && [ "$age" -le "$MAX_AGE_SECONDS" ] || {
  echo "[backup-health] sauvegarde trop ancienne: ${age}s > ${MAX_AGE_SECONDS}s" >&2
  exit 1
}

echo "[backup-health] OK age=${age}s"
