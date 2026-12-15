#!/bin/sh
# Essais de scripts/select-expired-backups.sh sur des jeux de noms fixes.
# « Maintenant » est figé au 15 décembre 2026 à midi (UTC).
set -eu

HERE="$(cd "$(dirname "$0")" && pwd)"
SELECT="$HERE/select-expired-backups.sh"
NOW=1797336000
failures=0

check() {
  label="$1"; expected="$2"; actual="$3"
  if [ "$expected" = "$actual" ]; then
    echo "ok   $label"
  else
    failures=$((failures + 1))
    echo "FAIL $label" >&2
    echo "  attendu : $(echo "$expected" | tr '\n' ' ')" >&2
    echo "  obtenu  : $(echo "$actual" | tr '\n' ' ')" >&2
  fi
}

run() { RETENTION_NOW="$NOW" sh "$SELECT"; }

test "$(date -u -d "@$NOW" +%Y%m%d 2>/dev/null || echo 20261215)" = "20261215"

# Rotation locale : six déploiements le même jour ne doivent plus chasser les
# jours précédents. Quatorze derniers dumps, plus le dernier de chaque jour.
names="$(
  for d in 01 02 03 04 05 06 07 08 09 10 11 12 13 14; do echo "otabill-202612${d}T020000Z.dump"; done
  for h in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16; do echo "otabill-20261215T${h}0000Z.dump"; done
)"
actual="$(echo "$names" | KEEP_LAST=14 KEEP_DAILY_DAYS=14 run)"
expected="otabill-20261201T020000Z.dump
otabill-20261215T010000Z.dump
otabill-20261215T020000Z.dump"
check "rotation locale : un dump par jour sur 14 jours, plus les 14 derniers" "$expected" "$actual"

# Ancienne règle seule (les N derniers) : comportement inchangé.
actual="$(printf '%s\n' otabill-20261213T020000Z.dump otabill-20261214T020000Z.dump otabill-20261215T020000Z.dump | KEEP_LAST=2 run)"
check "les N derniers" "otabill-20261213T020000Z.dump" "$actual"

# Copie hors site : tout sur 7 jours, un par jour sur 90 jours, un par mois sur 12 mois.
names="otabill-20251130T020000Z.dump
otabill-20251215T020000Z.dump
otabill-20251231T020000Z.dump
otabill-20260110T020000Z.dump
otabill-20260131T020000Z.dump
otabill-20260831T020000Z.dump
otabill-20260901T020000Z.dump
otabill-20260915T020000Z.dump
otabill-20260916T020000Z.dump
otabill-20260916T180000Z.dump
otabill-20261101T020000Z.dump
otabill-20261101T090000Z.dump
otabill-20261209T020000Z.dump
otabill-20261209T090000Z.dump
otabill-20261215T020000Z.dump
otabill-20261215T090000Z.dump"
actual="$(echo "$names" | KEEP_ALL_DAYS=7 KEEP_DAILY_DAYS=90 KEEP_MONTHLY_MONTHS=12 run)"
expected="otabill-20251130T020000Z.dump
otabill-20251215T020000Z.dump
otabill-20251231T020000Z.dump
otabill-20260110T020000Z.dump
otabill-20260901T020000Z.dump
otabill-20260915T020000Z.dump
otabill-20260916T020000Z.dump
otabill-20261101T020000Z.dump"
check "copie hors site : 7 jours, 90 jours, 12 mois" "$expected" "$actual"

# Le dernier dump n'est jamais proposé, même très ancien.
actual="$(printf '%s\n' otabill-20200101T020000Z.dump otabill-20200102T020000Z.dump | KEEP_ALL_DAYS=1 run)"
check "le dernier dump reste" "otabill-20200101T020000Z.dump" "$actual"

# Un dump daté du futur (horloge déréglée) est gardé.
actual="$(printf '%s\n' otabill-20261201T020000Z.dump otabill-20270101T020000Z.dump otabill-20270102T020000Z.dump | KEEP_ALL_DAYS=1 run)"
check "dump daté du futur gardé" "otabill-20261201T020000Z.dump" "$actual"

# Tout autre fichier est ignoré, quel que soit son nom.
actual="$(printf '%s\n' notes.txt otabill-20260101T020000Z.dump.sha256 otabill-2026.dump 'otabill-20260101T020000Z.dump; rm -rf x' otabill-20261215T020000Z.dump | KEEP_ALL_DAYS=1 run)"
check "noms étrangers ignorés" "" "$actual"

# Année bissextile et passage d'année : le 29 février 2028 existe, 90 jours avant le 1er mars 2028.
actual="$(printf '%s\n' otabill-20271201T020000Z.dump otabill-20271203T020000Z.dump otabill-20280229T020000Z.dump otabill-20280301T020000Z.dump | RETENTION_NOW=1835481600 KEEP_ALL_DAYS=90 sh "$SELECT")"
check "90 jours à travers un 29 février" "otabill-20271201T020000Z.dump" "$actual"

# Politique vide ou valeur invalide : refus, rien n'est écrit.
if echo otabill-20261215T020000Z.dump | RETENTION_NOW="$NOW" sh "$SELECT" >/dev/null 2>&1; then
  failures=$((failures + 1)); echo "FAIL politique vide acceptée" >&2
else
  echo "ok   politique vide refusée"
fi
if echo otabill-20261215T020000Z.dump | RETENTION_NOW="$NOW" KEEP_LAST=abc sh "$SELECT" >/dev/null 2>&1; then
  failures=$((failures + 1)); echo "FAIL valeur invalide acceptée" >&2
else
  echo "ok   valeur invalide refusée"
fi

[ "$failures" -eq 0 ] || { echo "$failures essai(s) en échec" >&2; exit 1; }
echo "Rétention des dumps : tous les essais passent."
