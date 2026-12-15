#!/bin/sh
# Retour à une version déjà mise en service, sans reconstruire et sans toucher
# aux données : seuls pdf-service, backend et frontend repartent sur les
# images de cette version. La base n'est jamais ramenée en arrière.
#
#   make rollback            version en service avant la version actuelle
#   make rollback TO=<tag>   version précise (un tag de .deploy/history)
#   make rollback FORCE=1    passe outre le contrôle des migrations
#
# Contrôle des migrations : si la base porte des migrations que la version
# visée ne connaît pas, l'ancien code tournerait sur un schéma plus récent
# que lui. Le retour est alors refusé, sauf FORCE=1 après avoir
# vérifié que ces migrations ne font qu'ajouter (docs/deployment.md).
set -eu

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
DEPLOY_STATE_DIR="${DEPLOY_STATE_DIR:-.deploy}"
IMAGE_REPOSITORY="${OTABILL_IMAGE_REPOSITORY:-otabill}"
HISTORY="$DEPLOY_STATE_DIR/history"
CURRENT_FILE="$DEPLOY_STATE_DIR/current"
ROLLED_BACK="$DEPLOY_STATE_DIR/rolled-back"
TO="${TO:-}"
FORCE="${FORCE:-0}"

fail() { echo "Retour arrière impossible : $1" >&2; exit 1; }

# history : les versions dont le déploiement a réussi, dans l'ordre.
# current : la version dont les conteneurs tournent (même si son /ready est
# rouge). rolled-back : les versions quittées par un retour arrière, que le
# choix automatique ne propose plus.
[ -s "$HISTORY" ] && [ -s "$CURRENT_FILE" ] || fail "aucun déploiement réussi n'est enregistré dans $DEPLOY_STATE_DIR."
leaving="$(head -n 1 "$CURRENT_FILE")"
touch "$ROLLED_BACK"

if [ -n "$TO" ]; then
  target="$TO"
  awk '{ print $2 }' "$HISTORY" | grep -qxF "$target" || fail "$target n'a jamais été mise en service ici (voir $HISTORY)."
  [ "$target" != "$leaving" ] || fail "$target est déjà la version en service."
else
  # Dernière version réussie avant la version en service, hors versions déjà
  # quittées par un retour arrière. Une version en échec n'est pas dans
  # history : on revient alors à la dernière version réussie.
  target="$(awk -v current="$leaving" -v rolled="$ROLLED_BACK" '
    BEGIN { while ((getline line < rolled) > 0) skip[line] = 1 }
    { tag[NR] = $2 }
    END {
      start = NR + 1
      for (i = NR; i >= 1; i--) if (tag[i] == current) { start = i; break }
      for (i = start - 1; i >= 1; i--) if (tag[i] != current && !(tag[i] in skip)) { print tag[i]; exit }
    }' "$HISTORY")"
  [ -n "$target" ] || fail "aucune version antérieure à $leaving n'est enregistrée."
fi

for service in backend pdf-service frontend; do
  docker image inspect "$IMAGE_REPOSITORY/$service:$target" >/dev/null 2>&1 && continue
  # Images publiées par la CI (OTABILL_DEPLOY_PULL=1) : le registre garde
  # toutes les versions, l'image retirée du serveur y est reprise.
  if [ "${OTABILL_DEPLOY_PULL:-0}" = "1" ]; then
    docker pull -q "$IMAGE_REPOSITORY/$service:$target" >/dev/null 2>&1 && continue
    fail "l'image $IMAGE_REPOSITORY/$service:$target n'est ni sur ce serveur ni dans le registre."
  fi
  fail "l'image $IMAGE_REPOSITORY/$service:$target n'est plus sur ce serveur."
done

# Les migrations présentes dans la base sont celles de la dernière version
# migrée (schema), qui peut être plus récente que la version en service après
# un premier retour arrière.
schema="$(head -n 1 "$DEPLOY_STATE_DIR/schema" 2>/dev/null || true)"
[ -n "$schema" ] || schema="$leaving"
migrations() {
  git ls-tree -d --name-only "$1" backend/prisma/migrations/ 2>/dev/null | sed 's#.*/##' | LC_ALL=C sort
}
if [ "$FORCE" != "1" ]; then
  applied="$(migrations "$schema")" && [ -n "$applied" ] || fail "migrations de $schema illisibles dans Git (FORCE=1 pour passer outre)."
  known="$(migrations "$target")" && [ -n "$known" ] || fail "migrations de $target illisibles dans Git (FORCE=1 pour passer outre)."
  newer="$(echo "$applied" | while read -r name; do echo "$known" | grep -qxF "$name" || echo "$name"; done)"
  if [ -n "$newer" ]; then
    echo "La base porte des migrations (version $schema) que $target ne connaît pas :" >&2
    echo "$newer" | sed 's/^/  /' >&2
    fail "l'ancien code tournerait sur un schéma plus récent que lui. Corriger par une nouvelle version, ou FORCE=1 si ces migrations ne font qu'ajouter."
  fi
fi

echo "Retour de $leaving à $target."
set -- pdf-service backend frontend
if docker compose -f "$COMPOSE_FILE" config --services | grep -qx pdf-backup; then
  set -- "$@" pdf-backup
fi
OTABILL_IMAGE_TAG="$target" docker compose -f "$COMPOSE_FILE" up -d --no-build "$@"

attempt=0
until wget -q -O /dev/null "http://127.0.0.1:${BACKEND_PORT:-3001}/ready"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt "${DEPLOY_READY_ATTEMPTS:-45}" ] || fail "readiness rouge aussi sur $target. Conteneurs et journaux conservés (make logs S=backend)."
  sleep 2
done

printf '%s\n' "$target" > "$CURRENT_FILE"
# `local` suit la version en service (voir scripts/deploy.sh).
for service in backend pdf-service frontend; do
  docker tag "$IMAGE_REPOSITORY/$service:$target" "$IMAGE_REPOSITORY/$service:local" >/dev/null 2>&1 || true
done
printf '%s\n' "$leaving" >> "$ROLLED_BACK"
echo "Version $target en service. Le dépôt reste sur son commit : corriger puis redéployer avec make update."
