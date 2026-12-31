#!/bin/sh
# Gate CI « pip-audit » avec exceptions ciblées et datées, sur le modèle de
# scripts/npm-audit-gate.mjs. Une exception expirée ou mal écrite fait échouer
# le gate. Politique et exceptions en cours : docs/dependency-audit.md.
#
# Usage : sh scripts/pip-audit-gate.sh <requirements.txt> <exceptions.txt>
# Format d'une exception, une par ligne : <GHSA> <paquet> <AAAA-MM-JJ>
set -eu

requirements="$1"
exceptions="$2"
today="$(date -u +%Y-%m-%d)"

set -- -r "$requirements"
while read -r advisory package expires extra || [ -n "${advisory:-}" ]; do
  case "${advisory:-}" in ""|"#"*) continue ;; esac
  if [ -n "${extra:-}" ] ||
    ! printf '%s\n' "$advisory" | grep -Eq '^GHSA(-[a-z0-9]{4}){3}$' ||
    ! printf '%s\n' "${expires:-}" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'; then
    echo "Audit pip : exception mal écrite : $advisory ${package:-} ${expires:-}" >&2
    exit 1
  fi
  # Dates ISO : l'ordre alphabétique est l'ordre chronologique.
  oldest="$(printf '%s\n%s\n' "$expires" "$today" | sort | head -n 1)"
  if [ "$oldest" = "$expires" ] && [ "$expires" != "$today" ]; then
    echo "Audit pip : exception échue le $expires, à réévaluer : $advisory ($package)" >&2
    exit 1
  fi
  echo "EXCEPTION $package $advisory (acceptée jusqu'au $expires)"
  set -- "$@" --ignore-vuln "$advisory"
done < "$exceptions"

exec pip-audit "$@"
