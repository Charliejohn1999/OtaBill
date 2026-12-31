#!/bin/sh
# Essai réel de scripts/deploy.sh et scripts/rollback.sh avec Docker.
#
# Les vraies images mettent plusieurs minutes à construire : la pile est
# remplacée par des doublures qui portent les mêmes noms de services. Le
# backend factice répond à /ready par 200 ou 503 selon la version construite,
# ce qui suffit à dérouler pour de vrai : déploiement réussi, version qui ne
# démarre pas (retour automatique), version qui ne démarre pas après une
# migration (pas de retour automatique), retour à la main, purge des images,
# services facultatifs (Ollama, essai de restauration, copie hors site),
# images publiées dans un registre puis tirées par le déploiement.
#
# Chaque version est un commit d'un dépôt Git jetable : le tag d'image est
# son SHA, comme en production.
set -eu

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
PROJECT="otabill-deploy-test-$$"
PORT="${DEPLOY_TEST_PORT:-39117}"
BASE_IMAGE="${DEPLOY_TEST_BASE_IMAGE:-nginxinc/nginx-unprivileged:1.27.5-alpine}"
REGISTRY_IMAGE="${DEPLOY_TEST_REGISTRY_IMAGE:-registry:3.0.0}"
REGISTRY_PORT="${DEPLOY_TEST_REGISTRY_PORT:-39118}"
failures=0

export COMPOSE_PROJECT_NAME="$PROJECT"
export COMPOSE_FILE="docker-compose.yml"
export OTABILL_IMAGE_REPOSITORY="$PROJECT"
export BACKEND_PORT="$PORT"
export DEPLOY_READY_ATTEMPTS=8
export POSTGRES_PASSWORD=essai PUBLIC_LINK_SECRET=essai-secret-de-trente-deux-caracteres
export EMAIL_FROM="OtaBill <no-reply@exemple.ch>" ANTHROPIC_API_KEY=essai
unset BACKUP_REMOTE RCLONE_CONFIG_FILE OLLAMA_ENABLED RESTORE_CHECK_ENABLED OTABILL_IMAGE_TAG TO FORCE COMPOSE_PROFILES 2>/dev/null || true

cleanup() {
  # Tous les profils : sans cela, les services facultatifs resteraient.
  cd "$WORK" 2>/dev/null && docker compose --profile '*' down --remove-orphans --volumes >/dev/null 2>&1 || true
  docker rm -f -v "$PROJECT-registry" >/dev/null 2>&1 || true
  docker image ls --format '{{.Repository}}:{{.Tag}}' | grep "$PROJECT/" | while read -r image; do
    docker image rm -f "$image" >/dev/null 2>&1 || true
  done
  rm -rf "$WORK"
}
trap cleanup EXIT INT TERM

ok() { echo "ok   $1"; }
ko() { failures=$((failures + 1)); echo "FAIL $1" >&2; }
expect() { if [ "$2" = "$3" ]; then ok "$1"; else ko "$1 (attendu « $2 », obtenu « $3 »)"; fi; }

cd "$WORK"
git init -q .
git config user.email essai@exemple.ch
git config user.name essai
mkdir -p scripts backend/prisma/migrations/20260101000000_init
cp "$ROOT/scripts/deploy.sh" "$ROOT/scripts/rollback.sh" "$ROOT/scripts/check-email-sender.sh" "$ROOT/scripts/check-ai-provider.sh" scripts/
echo "-- init" > backend/prisma/migrations/20260101000000_init/migration.sql

cat > Dockerfile <<EOF
FROM $BASE_IMAGE
ARG READY=200
USER root
RUN printf 'server { listen 8080; location = /ready { return %s; } }\n' "\$READY" > /etc/nginx/conf.d/default.conf
USER 101
EOF

cat > docker-compose.yml <<'EOF'
x-double: &double
  image: ${OTABILL_IMAGE_REPOSITORY}/frontend:${OTABILL_IMAGE_TAG:-local}
  build: { context: ., args: { READY: "${FAKE_READY:-200}" } }
  restart: "no"
services:
  postgres:
    <<: *double
    volumes: ["./pg_isready:/usr/local/bin/pg_isready:ro"]
  postgres-backup:
    <<: *double
    entrypoint: ["true"]
  postgres-backup-offsite:
    <<: *double
    profiles: ["offsite-backup"]
  postgres-restore-check:
    <<: *double
    profiles: ["backup-validation"]
  ollama:
    <<: *double
  migrate:
    <<: *double
    entrypoint: ["true"]
  pdf-service:
    <<: *double
    image: ${OTABILL_IMAGE_REPOSITORY}/pdf-service:${OTABILL_IMAGE_TAG:-local}
  backend:
    <<: *double
    image: ${OTABILL_IMAGE_REPOSITORY}/backend:${OTABILL_IMAGE_TAG:-local}
    ports: ["127.0.0.1:${BACKEND_PORT}:8080"]
  frontend:
    <<: *double
EOF
printf '#!/bin/sh\nexit 0\n' > pg_isready
chmod 755 pg_isready
printf '.deploy/\n' > .gitignore

# Une « version » : un commit, avec ou sans nouvelle migration.
version() {
  echo "$1" > VERSION
  if [ -n "${2:-}" ]; then
    mkdir -p "backend/prisma/migrations/$2"
    echo "-- $2" > "backend/prisma/migrations/$2/migration.sql"
  fi
  git add -A >/dev/null
  git commit -q -m "$1"
  git rev-parse --short=12 HEAD
}
deploy() { sh scripts/deploy.sh > "$WORK/last.log" 2>&1; }
running_backend() {
  docker inspect --format '{{.Config.Image}}' "$(docker compose ps -q backend | head -n 1)" | sed 's#.*:##'
}
service_up() { [ -n "$(docker compose ps -q --status running "$1" 2>/dev/null)" ] && echo oui || echo non; }
ready_code() { wget -q -O /dev/null "http://127.0.0.1:$PORT/ready" && echo 200 || echo rouge; }

# 1. Deux déploiements réussis.
a="$(version A)"
if deploy; then ok "version A déployée"; else ko "version A déployée"; cat "$WORK/last.log" >&2; fi
expect "A en service" "$a" "$(running_backend)"
expect "services facultatifs par défaut : Ollama démarré" oui "$(service_up ollama)"
expect "services facultatifs par défaut : essai de restauration démarré" oui "$(service_up postgres-restore-check)"
expect "sans remote, pas de copie hors site" non "$(service_up postgres-backup-offsite)"
grep -q "aucune copie hors site" "$WORK/last.log" && ok "avertissement sans copie hors site" || ko "avertissement sans copie hors site"

b="$(version B)"
deploy || ko "version B déployée"
expect "B en service" "$b" "$(running_backend)"

# 2. Une version qui ne démarre pas, sans migration : retour automatique à B.
c="$(version C)"
if FAKE_READY=503 deploy; then ko "le déploiement de C devait échouer"; else ok "le déploiement de C échoue"; fi
expect "retour automatique à B" "$b" "$(running_backend)"
expect "B répond de nouveau" 200 "$(ready_code)"
expect "version enregistrée après le retour" "$b" "$(cat .deploy/current)"
grep -q "annulé" "$WORK/last.log" && ok "le message dit que le déploiement est annulé" || ko "message d'annulation"

# 3. Une version qui ne démarre pas après une migration : pas de retour automatique.
d="$(version D 20260201000000_ajout)"
if FAKE_READY=503 deploy; then ko "le déploiement de D devait échouer"; else ok "le déploiement de D échoue"; fi
expect "D reste en place (migration appliquée)" "$d" "$(running_backend)"
grep -q "20260201000000_ajout" "$WORK/last.log" && ok "la migration en cause est nommée" || ko "migration en cause nommée"
if sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ko "retour à la main sans FORCE devait être refusé"; else ok "retour à la main refusé sans FORCE"; fi
expect "rien n'a bougé après le refus" "$d" "$(running_backend)"
if FORCE=1 sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ok "retour à la main avec FORCE=1"; else ko "retour à la main avec FORCE=1"; cat "$WORK/last.log" >&2; fi
expect "retour à B, pas à C (déjà quittée)" "$b" "$(running_backend)"

# 4. Retour vers une version précise, puis refus d'une version inconnue.
if TO="$a" sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ko "la base porte la migration de D : A devait être refusée sans FORCE"; else ok "retour vers A refusé sans FORCE (la base porte la migration de D)"; fi
if TO="$a" FORCE=1 sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ok "retour vers A demandé par TO"; else ko "retour vers A demandé par TO"; cat "$WORK/last.log" >&2; fi
expect "A en service" "$a" "$(running_backend)"
if TO=inconnue sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ko "une version inconnue devait être refusée"; else ok "version inconnue refusée"; fi

# 5. Trois déploiements réussis : seules les trois dernières versions gardent leurs images.
e="$(version E 20260201000000_ajout)"; deploy || ko "version E déployée"
f="$(version F)"; OLLAMA_ENABLED=0 RESTORE_CHECK_ENABLED=0 deploy || ko "version F déployée"
expect "OLLAMA_ENABLED=0 retire le conteneur" non "$(service_up ollama)"
expect "OLLAMA_ENABLED=0 ne laisse aucun conteneur arrêté" "" "$(docker compose ps -aq ollama)"
expect "RESTORE_CHECK_ENABLED=0 retire le conteneur" "" "$(docker compose ps -aq postgres-restore-check)"
g="$(version G)"; deploy || ko "version G déployée"
expect "Ollama redémarré quand la variable est retirée" oui "$(service_up ollama)"
expect "essai de restauration redémarré quand la variable est retirée" oui "$(service_up postgres-restore-check)"
images="$(docker image ls --format '{{.Tag}}' "$PROJECT/backend" | grep -vx local | LC_ALL=C sort | tr '\n' ' ')"
expect "images gardées : les trois dernières versions" "$(printf '%s\n' "$e" "$f" "$g" | LC_ALL=C sort | tr '\n' ' ')" "$images"
if sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ok "retour de G à F"; else ko "retour de G à F"; cat "$WORK/last.log" >&2; fi
expect "F en service" "$f" "$(running_backend)"

# 6. Copie hors site : un réglage incomplet n'arrête pas le déploiement mais
#    il est signalé ; réglage complet, le service démarre.
h="$(version H)"
if BACKUP_REMOTE=encrypted:essai RCLONE_CONFIG_FILE="$WORK/absent.conf" deploy; then ok "remote sans fichier rclone : le déploiement passe"; else ko "remote sans fichier rclone : le déploiement passe"; cat "$WORK/last.log" >&2; fi
expect "H en service" "$h" "$(running_backend)"
expect "remote sans fichier rclone : pas de copie hors site" non "$(service_up postgres-backup-offsite)"
grep -q "aucune copie hors site.*absent.conf n'existe pas" "$WORK/last.log" && ok "fichier rclone absent signalé" || ko "fichier rclone absent signalé"
[ ! -e "$WORK/absent.conf" ] && ok "aucun dossier créé à la place du fichier rclone" || ko "aucun dossier créé à la place du fichier rclone"
: > "$WORK/rclone.conf"
i="$(version I)"
BACKUP_REMOTE=encrypted:essai RCLONE_CONFIG_FILE="$WORK/rclone.conf" deploy || ko "version I déployée avec copie hors site"
expect "copie hors site démarrée" oui "$(service_up postgres-backup-offsite)"
if grep -q "aucune copie hors site" "$WORK/last.log"; then ko "avertissement affiché à tort"; else ok "pas d'avertissement quand le remote est réglé"; fi

# Le remote retiré du .env : le service de copie ne reste pas en marche.
i2="$(version I2)"
deploy || ko "version I2 déployée sans remote"
expect "copie hors site retirée quand le remote est vidé" "" "$(docker compose ps -aq postgres-backup-offsite)"

# 7. Images publiées dans un registre, comme le fait la CI (job
#    publish-images), puis tirées par le déploiement au lieu d'être
#    construites sur le serveur.
REMOTE="127.0.0.1:$REGISTRY_PORT/$PROJECT"
docker run -d --name "$PROJECT-registry" -p "127.0.0.1:$REGISTRY_PORT:5000" "$REGISTRY_IMAGE" >/dev/null
attempt=0
until wget -q -O /dev/null "http://127.0.0.1:$REGISTRY_PORT/v2/"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || { ko "registre d'essai démarré"; break; }
  sleep 1
done
# Ce que fait la CI pour un commit : construire, publier sous le SHA, et rien
# de plus. Le serveur, lui, n'a pas ces images.
publish() {
  OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_IMAGE_TAG="$1" docker compose build -q backend pdf-service frontend >/dev/null 2>&1 \
    && OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_IMAGE_TAG="$1" docker compose push -q backend pdf-service frontend >/dev/null 2>&1
}
forget() { for service in backend pdf-service frontend; do docker image rm "$REMOTE/$service:$1" >/dev/null 2>&1 || true; done; }
on_server() { docker image inspect "$REMOTE/backend:$1" >/dev/null 2>&1 && echo oui || echo non; }

j="$(version J)"
if publish "$j"; then ok "version J publiée dans le registre"; else ko "version J publiée dans le registre"; fi
forget "$j"
expect "le serveur n'a pas l'image de J avant le déploiement" non "$(on_server "$j")"
if OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_DEPLOY_PULL=1 deploy; then ok "J déployée depuis le registre"; else ko "J déployée depuis le registre"; cat "$WORK/last.log" >&2; fi
expect "J en service" "$j" "$(running_backend)"
expect "J répond" 200 "$(ready_code)"

# Une version dont la CI n'a rien publié : arrêt avant de toucher à quoi que ce soit.
k="$(version K)"
if OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_DEPLOY_PULL=1 deploy; then ko "une version non publiée devait être refusée"; else ok "version non publiée : le déploiement s'arrête"; fi
expect "J toujours en service" "$j" "$(running_backend)"
expect "J répond toujours" 200 "$(ready_code)"
grep -q "ne sont pas dans le registre" "$WORK/last.log" && ok "le message nomme le registre" || ko "le message nomme le registre"

# Retour arrière vers une version dont l'image a quitté le serveur : reprise du registre.
if publish "$k"; then ok "version K publiée"; else ko "version K publiée"; fi
forget "$k"
OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_DEPLOY_PULL=1 deploy || ko "version K déployée depuis le registre"
expect "K en service" "$k" "$(running_backend)"
forget "$j"
expect "l'image de J a quitté le serveur" non "$(on_server "$j")"
if OTABILL_IMAGE_REPOSITORY="$REMOTE" OTABILL_DEPLOY_PULL=1 sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ok "retour de K à J, image reprise du registre"; else ko "retour de K à J, image reprise du registre"; cat "$WORK/last.log" >&2; fi
expect "J en service après le retour" "$j" "$(running_backend)"
expect "J répond après le retour" 200 "$(ready_code)"

# 8. Un .env copié de .env.example porte OTABILL_IMAGE_TAG=local : la version
#    déployée reste le commit, et `local` suit la version en service.
image_id() { docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || echo absente; }
l="$(version L)"
if OTABILL_IMAGE_TAG=local deploy; then ok "déploiement avec OTABILL_IMAGE_TAG=local"; else ko "déploiement avec OTABILL_IMAGE_TAG=local"; cat "$WORK/last.log" >&2; fi
expect "la version en service porte le SHA, pas « local »" "$l" "$(running_backend)"
expect "« local » désigne l'image de L" "$(image_id "$PROJECT/backend:$l")" "$(image_id "$PROJECT/backend:local")"
m="$(version M)"
OTABILL_IMAGE_TAG=local deploy || ko "version M déployée avec OTABILL_IMAGE_TAG=local"
expect "M en service" "$m" "$(running_backend)"
if OTABILL_IMAGE_TAG=local sh scripts/rollback.sh > "$WORK/last.log" 2>&1; then ok "retour de M à L avec OTABILL_IMAGE_TAG=local"; else ko "retour de M à L avec OTABILL_IMAGE_TAG=local"; cat "$WORK/last.log" >&2; fi
expect "L en service après le retour" "$l" "$(running_backend)"
expect "« local » suit le retour arrière" "$(image_id "$PROJECT/backend:$l")" "$(image_id "$PROJECT/backend:local")"

[ "$failures" -eq 0 ] || { echo "$failures essai(s) en échec" >&2; exit 1; }
echo "Déploiement et retour arrière : tous les essais passent."
