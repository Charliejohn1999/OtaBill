#!/bin/sh
# Vérifie, sur l'image finale, que l'adresse transmise au backend ne peut pas
# être choisie par le visiteur (audit de décembre 2026, SEC-01).
#
#  - appel depuis une adresse publique (hors Cloudflare) : CF-Connecting-IP et
#    X-Forwarded-For fournis par le visiteur sont ignorés ;
#  - appel depuis le réseau interne (tunnel cloudflared, proxy local) :
#    CF-Connecting-IP fait foi, X-Forwarded-For fourni est remplacé.
set -eu

image="${FRONTEND_IMAGE:-otabill/frontend:local}"
node_image="${NODE_IMAGE:-node:22.14.0-alpine3.21}"
suffix="$$"
internal="otabill-realip-internal-$suffix"
public="otabill-realip-public-$suffix"
nginx="otabill-realip-nginx-$suffix"
echo_backend="otabill-realip-backend-$suffix"

cleanup() {
  docker rm -f "$nginx" "$echo_backend" >/dev/null 2>&1 || true
  docker network rm "$internal" "$public" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

# Réseau « interne » en plage privée, réseau « public » en plage de
# documentation (RFC 5737) : pour Nginx, c'est une adresse Internet ordinaire.
docker network create --subnet 172.30.250.0/24 "$internal" >/dev/null
docker network create --subnet 198.51.100.0/24 "$public" >/dev/null

# Faux backend : renvoie les en-têtes reçus.
docker run -d --name "$echo_backend" --network "$internal" --network-alias backend \
  "$node_image" node -e 'require("http").createServer((q,s)=>{s.setHeader("content-type","application/json");s.end(JSON.stringify(q.headers))}).listen(3001)' >/dev/null

docker run -d --name "$nginx" --network "$internal" --network-alias nginx \
  --read-only --tmpfs /tmp:size=32m,mode=1777 "$image" >/dev/null
docker network connect --alias nginx "$public" "$nginx"

call() { # $1 = réseau d'où part l'appel
  docker run --rm --network "$1" --entrypoint wget "$image" -q -O - \
    --header "CF-Connecting-IP: 203.0.113.66" \
    --header "X-Forwarded-For: 192.0.2.99" \
    "http://nginx:8080/api/echo"
}

attempt=0
until from_internal="$(call "$internal" 2>/dev/null)"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 20 ] || { docker logs "$nginx" >&2; echo "Nginx ne répond pas" >&2; exit 1; }
  sleep 1
done
from_public="$(call "$public")"

expect() { # $1 = réponse, $2 = motif attendu, $3 = message
  printf '%s' "$1" | grep -q "$2" || { echo "$3" >&2; echo "Reçu : $1" >&2; exit 1; }
}
reject() { # $1 = réponse, $2 = motif interdit, $3 = message
  if printf '%s' "$1" | grep -q "$2"; then echo "$3" >&2; echo "Reçu : $1" >&2; exit 1; fi
}

# Depuis une adresse publique : rien de ce que le visiteur écrit n'est repris.
expect "$from_public" '"x-forwarded-for":"198\.51\.100\.[0-9]*"' "Appel public : X-Forwarded-For doit être l'adresse de la connexion."
expect "$from_public" '"x-real-ip":"198\.51\.100\.[0-9]*"' "Appel public : X-Real-IP doit être l'adresse de la connexion."
reject "$from_public" '"x-forwarded-for":"[^"]*203\.0\.113\.66' "Appel public : CF-Connecting-IP falsifié accepté."
reject "$from_public" '"x-forwarded-for":"[^"]*192\.0\.2\.99' "Appel public : X-Forwarded-For falsifié transmis."

# Depuis le réseau interne : CF-Connecting-IP fait foi, et lui seul.
expect "$from_internal" '"x-forwarded-for":"203\.0\.113\.66"' "Appel interne : X-Forwarded-For doit valoir CF-Connecting-IP."
reject "$from_internal" '"x-forwarded-for":"[^"]*192\.0\.2\.99' "Appel interne : X-Forwarded-For falsifié transmis."

echo "Nginx : l'adresse transmise au backend ne peut pas être falsifiée par le visiteur."
