#!/bin/sh
set -eu

name="otabill-nginx-security-$$"
port="${NGINX_SECURITY_TEST_PORT:-18080}"

cleanup() {
  docker rm -f "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

docker run -d --name "$name" \
  --add-host backend:127.0.0.1 \
  --read-only \
  --tmpfs /tmp:size=32m,mode=1777 \
  -p "127.0.0.1:${port}:8080" \
  otabill/frontend:local >/dev/null

attempt=0
until headers="$(curl -fsSI "http://127.0.0.1:${port}/")"; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 20 ] || { docker logs "$name" >&2; exit 1; }
  sleep 1
done

for expected in \
  "Cache-Control: no-cache" \
  "Content-Security-Policy:" \
  "Strict-Transport-Security:" \
  "Permissions-Policy:" \
  "X-Content-Type-Options: nosniff" \
  "X-Frame-Options: SAMEORIGIN" \
  "Referrer-Policy: strict-origin-when-cross-origin"; do
  printf '%s\n' "$headers" | grep -qi "^${expected}" || {
    echo "Header manquant: ${expected}" >&2
    exit 1
  }
done

# Les aperçus PDF (suivi financier, plein écran des éditeurs) sont des iframes
# sur une URL blob: ; sans frame-src, default-src 'self' les bloque.
printf '%s\n' "$headers" | grep -i "^Content-Security-Policy:" | grep -q "frame-src 'self' blob:" || {
  echo "CSP: frame-src 'self' blob: requis pour les aperçus PDF" >&2
  exit 1
}

uid="$(docker run --rm --entrypoint id otabill/frontend:local -u)"
[ "$uid" != "0" ] || { echo "Le frontend s'exécute en root" >&2; exit 1; }

echo "Nginx: runtime read-only/non-root et headers de sécurité vérifiés."
