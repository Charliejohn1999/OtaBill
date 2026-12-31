#!/bin/sh
# Fournisseur d'Otarie IA (audit de décembre 2026, SEC-04).
# DeepSeek traite et stocke les données en Chine : il est réservé aux essais.
# En production le backend laisse Otarie éteinte tant que ce choix n'est pas
# écrit dans .env. Ce contrôle s'exécute avant toute construction d'image :
# le déploiement s'arrête ici et la version en service continue de tourner.
set -eu

provider=$(printf '%s' "${AI_CHAT_PROVIDER:-}" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')
case "$provider" in
  anthropic|deepseek) ;;
  *)
    if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -n "${DEEPSEEK_API_KEY:-}" ]; then provider=deepseek; else provider=anthropic; fi
    ;;
esac

if [ "$provider" = "deepseek" ] && [ -n "${DEEPSEEK_API_KEY:-}" ] && [ "${AI_CHAT_DEEPSEEK_PRODUCTION:-}" != "1" ]; then
  echo "Otarie IA est réglée sur DeepSeek, qui traite les données en Chine (noms des clients, montants, contenu des documents)." >&2
  echo "En production ce fournisseur est réservé aux essais. Deux choix, dans .env :" >&2
  echo "  - passer à Anthropic : AI_CHAT_PROVIDER=anthropic et ANTHROPIC_API_KEY=... ;" >&2
  echo "  - garder DeepSeek en connaissance de cause : AI_CHAT_DEEPSEEK_PRODUCTION=1 (voir docs/ai-safety.md, « Frontière de données »)." >&2
  exit 1
fi
