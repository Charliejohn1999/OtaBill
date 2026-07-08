#!/bin/sh
# Garde-fou d'architecture : la logique par pays vit exclusivement dans
# src/countries/. Toute comparaison de pays ailleurs dans le backend fait
# échouer la CI — c'est la protection contre la prolifération des
# if (country === "FR") qui rendrait le multi-pays inmaintenable.
set -eu

cd "$(dirname "$0")/.."

matches=$(grep -rn -E "(countryCode|country)\s*(===|!==)\s*['\"](CH|FR|BE|CA)['\"]" src \
  --include='*.ts' \
  | grep -v "^src/countries/" \
  || true)

if [ -n "$matches" ]; then
  echo "Logique par pays détectée hors de src/countries/ :"
  echo "$matches"
  echo ""
  echo "Déplace cette logique dans le Country Pack concerné (src/countries/)."
  exit 1
fi

echo "OK : aucune logique par pays hors de src/countries/."
