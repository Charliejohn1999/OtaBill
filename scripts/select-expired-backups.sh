#!/bin/sh
# Rétention des dumps : lit des noms de fichiers sur l'entrée standard (un par
# ligne, `otabill-AAAAMMJJTHHMMSSZ.dump`) et écrit ceux qui peuvent être
# supprimés. Ne supprime rien lui-même : le même calcul sert à la rotation
# locale (backup-postgres.sh) et à la purge de la copie hors site
# (sync-backups-offsite.sh).
#
# Un dump est gardé dès qu'une règle le retient :
#   KEEP_LAST            les N dumps les plus récents ;
#   KEEP_ALL_DAYS        tous les dumps des N derniers jours ;
#   KEEP_DAILY_DAYS      le dernier dump de chaque jour, sur N jours ;
#   KEEP_MONTHLY_MONTHS  le dernier dump de chaque mois, sur N mois.
# Le dump le plus récent est toujours gardé. Un nom qui ne suit pas le format
# attendu est ignoré, donc jamais proposé à la suppression. La date vient du
# nom du fichier (UTC), pas de sa date de modification : une copie ou une
# restauration ne change pas son âge.
set -eu

KEEP_LAST="${KEEP_LAST:-0}"
KEEP_ALL_DAYS="${KEEP_ALL_DAYS:-0}"
KEEP_DAILY_DAYS="${KEEP_DAILY_DAYS:-0}"
KEEP_MONTHLY_MONTHS="${KEEP_MONTHLY_MONTHS:-0}"
# RETENTION_NOW (secondes depuis 1970) fixe « maintenant » pour les tests.
NOW="${RETENTION_NOW:-$(date -u +%s)}"

for value in "$KEEP_LAST" "$KEEP_ALL_DAYS" "$KEEP_DAILY_DAYS" "$KEEP_MONTHLY_MONTHS" "$NOW"; do
  case "$value" in
    ''|*[!0-9]*) echo "[retention] valeur non entière : $value" >&2; exit 2 ;;
  esac
done

# Une politique vide ne garderait que le dernier dump : refusée, pour qu'une
# variable oubliée ne vide jamais un stockage.
if [ "$((KEEP_LAST + KEEP_ALL_DAYS + KEEP_DAILY_DAYS + KEEP_MONTHLY_MONTHS))" -eq 0 ]; then
  echo "[retention] aucune règle de conservation : rien n'est supprimé" >&2
  exit 2
fi

LC_ALL=C sort | awk \
  -v keep_last="$KEEP_LAST" -v keep_all="$KEEP_ALL_DAYS" \
  -v keep_daily="$KEEP_DAILY_DAYS" -v keep_monthly="$KEEP_MONTHLY_MONTHS" \
  -v now="$NOW" '
# Nombre de jours depuis le 1er janvier 1970 (calendrier grégorien).
function epoch_day(y, m, d,    era, yoe, doy, doe) {
  if (m <= 2) y -= 1
  era = int((y >= 0 ? y : y - 399) / 400)
  yoe = y - era * 400
  doy = int((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  doe = yoe * 365 + int(yoe / 4) - int(yoe / 100) + doy
  return era * 146097 + doe - 719468
}
# Rang du mois (année * 12 + mois) du jour donné.
function month_rank(day,    z, era, doe, yoe, y, doy, mp, m) {
  z = day + 719468
  era = int((z >= 0 ? z : z - 146096) / 146097)
  doe = z - era * 146097
  yoe = int((doe - int(doe / 1460) + int(doe / 36524) - int(doe / 146096)) / 365)
  y = yoe + era * 400
  doy = doe - (365 * yoe + int(yoe / 4) - int(yoe / 100))
  mp = int((5 * doy + 2) / 153)
  m = (mp < 10) ? mp + 3 : mp - 9
  if (m <= 2) y += 1
  return y * 12 + m
}
/^otabill-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z\.dump$/ {
  count += 1
  name[count] = $0
}
END {
  today = int(now / 86400)
  this_month = month_rank(today)
  for (i = count; i >= 1; i--) {
    stamp = substr(name[i], 9, 8)
    day = epoch_day(substr(stamp, 1, 4) + 0, substr(stamp, 5, 2) + 0, substr(stamp, 7, 2) + 0)
    month = month_rank(day)
    newest_of_day = !(day in seen_day)
    newest_of_month = !(month in seen_month)
    seen_day[day] = 1
    seen_month[month] = 1
    age = today - day
    keep = 0
    if (count - i < keep_last || i == count) keep = 1
    else if (age < 0) keep = 1
    else if (age < keep_all) keep = 1
    else if (age < keep_daily && newest_of_day) keep = 1
    else if (this_month - month < keep_monthly && newest_of_month) keep = 1
    if (!keep) expired[i] = 1
  }
  for (i = 1; i <= count; i++) if (i in expired) print name[i]
}'
