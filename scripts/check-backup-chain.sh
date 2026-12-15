#!/bin/sh
# Chaîne de sauvegarde réelle, de bout en bout, avec les services et les
# images de docker-compose.yml : dump, copie hors site chiffrée, purge,
# essai de restauration, puis restauration depuis la seule copie hors site.
# C'est la preuve qu'une sauvegarde d'OtaBill se relit, rejouée à chaque
# passage de la CI (audit de décembre 2026, INF-02 et INF-04).
#
# Le stockage « distant » est un dossier local, chiffré par un remote rclone
# `crypt` créé pour l'essai. Rien ne sort de la machine.
#
# BACKUP_CHAIN_SCHEMA_SQL=<fichier> charge ce schéma à la place du service
# `migrate`, pour un poste qui n'a pas construit l'image du backend (par
# exemple la sortie de `pg_dump --no-owner --no-privileges` d'une base migrée).
set -eu

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
WORK="$(mktemp -d)"
export COMPOSE_PROJECT_NAME="otabill-backup-check-$$"
export POSTGRES_PASSWORD="essai-sauvegarde" PUBLIC_LINK_SECRET="essai-secret-de-trente-deux-caracteres"
export EMAIL_FROM="OtaBill <no-reply@exemple.ch>" RESEND_API_KEY="essai"
export POSTGRES_PORT="${BACKUP_CHAIN_POSTGRES_PORT:-55432}"
export RCLONE_CONFIG_FILE="$WORK/rclone.conf"
export BACKUP_REMOTE="encrypted:otabill-essai"
RCLONE_IMAGE="$(docker compose --profile offsite-backup config --images 2>/dev/null | grep '^rclone/' | head -n 1)"
RCLONE_IMAGE="${RCLONE_IMAGE:-rclone/rclone:1.70.3}"

cleanup() {
  docker compose --profile offsite-backup --profile backup-validation down --volumes --remove-orphans >/dev/null 2>&1 || true
  docker run --rm -v "$WORK:/work" --entrypoint /bin/sh "$RCLONE_IMAGE" -c 'rm -rf /work/remote /work/restored' >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT INT TERM

fail() { echo "Chaîne de sauvegarde : $1" >&2; exit 1; }

# Les conteneurs de docker-compose.yml portent un nom fixe : sur une machine
# où OtaBill tourne déjà, l'essai s'arrête ici, avant d'avoir rien créé.
if docker ps -a --format '{{.Names}}' | grep -qx 'otabill-postgres'; then
  trap - EXIT INT TERM
  rm -rf "$WORK"
  fail "un conteneur otabill-postgres existe déjà. Cet essai se lance sur une machine sans pile OtaBill (CI, poste de développement)."
fi

psql_in() { docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U otabill -d "$1" -At -c "$2"; }

# Remote chiffré de l'essai : un dossier local derrière `crypt`.
mkdir -p "$WORK/remote"
chmod 777 "$WORK/remote"
password="$(docker run --rm "$RCLONE_IMAGE" obscure "essai-mot-de-passe-$$")"
salt="$(docker run --rm "$RCLONE_IMAGE" obscure "essai-sel-$$")"
printf '[encrypted]\ntype = crypt\nremote = /remote\npassword = %s\npassword2 = %s\n' "$password" "$salt" > "$RCLONE_CONFIG_FILE"
chmod 644 "$RCLONE_CONFIG_FILE"

start_postgres() {
  docker compose up -d postgres >/dev/null 2>&1 || fail "le conteneur PostgreSQL ne se crée pas."
  attempt=0
  # En TCP : le serveur provisoire de l'initialisation n'écoute que sur la socket.
  until docker compose exec -T postgres pg_isready -h 127.0.0.1 -U otabill -d otabill >/dev/null 2>&1; do
    attempt=$((attempt + 1))
    [ "$attempt" -lt 45 ] || fail "PostgreSQL ne démarre pas."
    sleep 2
  done
}
start_postgres

# Schéma réel (toutes les migrations), puis une ligne témoin à retrouver.
if [ -n "${BACKUP_CHAIN_SCHEMA_SQL:-}" ]; then
  docker compose exec -T postgres psql -q -v ON_ERROR_STOP=1 -U otabill -d otabill < "$BACKUP_CHAIN_SCHEMA_SQL" >/dev/null \
    || fail "le schéma de BACKUP_CHAIN_SCHEMA_SQL ne se charge pas."
else
  docker compose up --abort-on-container-exit --exit-code-from migrate migrate >"$WORK/migrate.log" 2>&1 \
    || { cat "$WORK/migrate.log" >&2; fail "les migrations ne passent pas."; }
  # La fin de `migrate` peut arrêter les conteneurs suivis : PostgreSQL repart.
  start_postgres
fi
witness="temoin-$$@exemple.ch"
psql_in otabill "INSERT INTO \"User\" (id, email, \"passwordHash\", name, initials, \"updatedAt\") VALUES ('temoin-$$', '$witness', 'x', 'Témoin', 'TE', now())" >/dev/null

# 1. Dump local : contrôlé, publié avec son checksum, marqueur écrit.
docker compose run --rm -e BACKUP_ONCE=1 postgres-backup >/dev/null 2>"$WORK/backup.log" || { cat "$WORK/backup.log" >&2; fail "le dump a échoué."; }
dump="$(docker compose run --rm --no-deps --entrypoint /bin/sh postgres-backup -c 'ls -1 /backups | grep "\.dump$" | tail -n 1' 2>/dev/null | tr -d '\r')"
[ -n "$dump" ] || fail "aucun dump publié."
docker compose run --rm --no-deps --entrypoint /bin/sh postgres-backup -c "test -s /backups/$dump.sha256 && test -s /status/local-last-success" >/dev/null 2>&1 \
  || fail "checksum ou marqueur d'état absent après le dump."
echo "ok   dump local $dump avec checksum et marqueur"

# 2. Copie hors site : chiffrée (ni nom ni contenu lisibles), marqueur écrit.
docker compose --profile offsite-backup run --rm --no-deps -v "$WORK/remote:/remote" -e OFFSITE_SYNC_ONCE=1 postgres-backup-offsite >"$WORK/offsite.log" 2>&1 \
  || { cat "$WORK/offsite.log" >&2; fail "la copie hors site a échoué."; }
grep -q "ATTENTION" "$WORK/offsite.log" && fail "le remote chiffré est annoncé en clair."
grep -q "relu sur le stockage distant : identique" "$WORK/offsite.log" || { cat "$WORK/offsite.log" >&2; fail "le dump n'a pas été relu sur le stockage distant."; }
stored="$(docker run --rm -v "$WORK/remote:/remote:ro" --entrypoint /bin/sh "$RCLONE_IMAGE" -c 'find /remote -type f | wc -l')"
[ "$stored" -eq 2 ] || fail "2 fichiers attendus sur le stockage distant (dump et checksum), $stored trouvés."
docker run --rm -v "$WORK/remote:/remote:ro" --entrypoint /bin/sh "$RCLONE_IMAGE" -c \
  '! find /remote -type f | grep -q otabill && ! grep -rlq PGDMP /remote' || fail "nom ou contenu du dump lisible sur le stockage distant."
docker compose --profile offsite-backup run --rm --no-deps --entrypoint /bin/sh postgres-backup-offsite -c \
  'test -s /status/offsite-last-success && test "$(cat /status/offsite-remote-type)" = crypt' >/dev/null 2>&1 || fail "marqueurs de la copie hors site absents."
echo "ok   copie hors site chiffrée et relue : $stored fichiers, noms et contenu illisibles"

# 3. Purge : un dump de plus de deux ans laissé sur le stockage distant part
#    à la passe suivante, le dump du jour reste.
docker compose --profile offsite-backup run --rm --no-deps -v "$WORK/remote:/remote" --entrypoint /bin/sh postgres-backup-offsite -c \
  "rclone copyto /backups/$dump encrypted:otabill-essai/otabill-20240101T020000Z.dump" >/dev/null 2>&1 || fail "préparation de la purge impossible."
docker compose --profile offsite-backup run --rm --no-deps -v "$WORK/remote:/remote" -e OFFSITE_SYNC_ONCE=1 postgres-backup-offsite >"$WORK/offsite.log" 2>&1 \
  || { cat "$WORK/offsite.log" >&2; fail "la seconde passe hors site a échoué."; }
grep -q "otabill-20240101T020000Z.dump supprimé" "$WORK/offsite.log" || { cat "$WORK/offsite.log" >&2; fail "le dump périmé n'a pas été purgé."; }
listing="$(docker compose --profile offsite-backup run --rm --no-deps -v "$WORK/remote:/remote" --entrypoint /bin/sh postgres-backup-offsite -c 'rclone lsf encrypted:otabill-essai' 2>/dev/null | tr -d '\r')"
echo "$listing" | grep -qxF "$dump" || fail "le dump du jour a disparu du stockage distant."
echo "$listing" | grep -q "20240101" && fail "le dump périmé est toujours sur le stockage distant."
echo "ok   purge : dump périmé supprimé, dump du jour gardé"

# 4. Essai de restauration hebdomadaire, tel que le service le lance.
docker compose --profile backup-validation run --rm --no-deps -e RESTORE_CHECK_ONCE=1 postgres-restore-check >"$WORK/restore.log" 2>&1 \
  || { cat "$WORK/restore.log" >&2; fail "l'essai de restauration a échoué."; }
grep -q "\[restore-check\] OK dump=$dump" "$WORK/restore.log" || { cat "$WORK/restore.log" >&2; fail "l'essai de restauration n'a pas relu le dernier dump."; }
docker compose --profile backup-validation run --rm --no-deps --entrypoint /bin/sh postgres-restore-check -c 'test -s /status/restore-last-success' >/dev/null 2>&1 \
  || fail "marqueur de l'essai de restauration absent."
echo "ok   essai de restauration du dernier dump"

# 5. Le serveur est perdu : il ne reste que le stockage distant et son mot de
#    passe. Le dump en revient, son checksum est bon, et la base restaurée
#    contient la ligne témoin.
mkdir -p "$WORK/restored"
chmod 777 "$WORK/restored"
docker run --rm -v "$WORK/remote:/remote:ro" -v "$WORK/restored:/restored" -v "$RCLONE_CONFIG_FILE:/config/rclone/rclone.conf:ro" \
  "$RCLONE_IMAGE" copy encrypted:otabill-essai /restored >/dev/null 2>&1 || fail "lecture du stockage distant impossible."
docker run --rm -v "$WORK/restored:/restored:ro" --entrypoint /bin/sh "$RCLONE_IMAGE" -c "cd /restored && sha256sum -c $dump.sha256" >/dev/null 2>&1 \
  || fail "le dump revenu du stockage distant ne correspond pas à son checksum."
docker compose exec -T postgres createdb -U otabill otabill_restore_test
docker compose exec -T postgres pg_restore --exit-on-error --no-owner --no-privileges -U otabill -d otabill_restore_test < "$WORK/restored/$dump" \
  || fail "pg_restore refuse le dump revenu du stockage distant."
[ "$(psql_in otabill_restore_test "SELECT count(*) FROM \"User\" WHERE email = '$witness'")" = "1" ] || fail "la ligne témoin manque dans la base restaurée."
[ "$(psql_in otabill_restore_test 'SELECT count(*) FROM "_prisma_migrations" WHERE "finished_at" IS NULL')" = "0" ] || fail "historique des migrations incomplet dans la base restaurée."
echo "ok   restauration depuis la seule copie hors site : ligne témoin retrouvée"

# 6. Un dump abîmé sur le stockage distant (même taille, contenu différent)
#    ne passe pas pour une copie réussie : la passe suivante échoue.
damaged="$(docker run --rm -v "$WORK/remote:/remote:ro" --entrypoint /bin/sh "$RCLONE_IMAGE" -c 'ls -S $(find /remote -type f) | head -n 1')"
docker run --rm -v "$WORK/remote:/remote" --entrypoint /bin/dd "$RCLONE_IMAGE" if=/dev/zero "of=$damaged" bs=1 seek=4096 count=8 conv=notrunc >/dev/null 2>&1 \
  || fail "préparation du dump abîmé impossible."
if docker compose --profile offsite-backup run --rm --no-deps -v "$WORK/remote:/remote" -e OFFSITE_SYNC_ONCE=1 postgres-backup-offsite >"$WORK/offsite.log" 2>&1; then
  cat "$WORK/offsite.log" >&2
  fail "un dump abîmé sur le stockage distant passe pour une copie réussie."
fi
grep -q "absent ou différent sur le stockage distant" "$WORK/offsite.log" || { cat "$WORK/offsite.log" >&2; fail "l'échec de la passe ne nomme pas le dump abîmé."; }
echo "ok   dump abîmé sur le stockage distant : la passe échoue et le nomme"

echo "Chaîne de sauvegarde : dump, copie chiffrée, relecture, purge et restauration vérifiés."
