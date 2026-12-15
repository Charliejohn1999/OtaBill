#!/bin/sh
# Expéditeur des e-mails système (audit de décembre 2026, MAIL-04).
# Le backend refuse de démarrer en production sans EMAIL_FROM, ou avec
# l'adresse d'essai du fournisseur d'e-mail. Ce contrôle s'exécute avant toute
# construction d'image : si la variable manque, le déploiement s'arrête ici et
# la version en service continue de tourner.
set -eu

value="${EMAIL_FROM:-}"
case "$value" in
  "")
    echo "EMAIL_FROM est requis : ajoute dans .env l'expéditeur des e-mails système, sur ton domaine vérifié." >&2
    echo "Exemple : EMAIL_FROM=\"OtaBill <no-reply@ton-domaine.ch>\" (voir docs/email-provider-setup.md)." >&2
    exit 1
    ;;
  *@resend.dev*)
    echo "EMAIL_FROM est encore l'adresse d'essai de Resend ($value)." >&2
    echo "Avec elle, les e-mails ne partent que vers l'adresse du compte Resend. Mets dans .env une adresse de ton domaine vérifié," >&2
    echo "par exemple EMAIL_FROM=\"OtaBill <no-reply@ton-domaine.ch>\" (voir docs/email-provider-setup.md)." >&2
    exit 1
    ;;
esac
case "$value" in
  *@*.*) ;;
  *)
    echo "EMAIL_FROM ne contient pas d'adresse valide ($value). Exemple : EMAIL_FROM=\"OtaBill <no-reply@ton-domaine.ch>\"." >&2
    exit 1
    ;;
esac
case "${COMMERCIAL_EMAIL_ADDRESS:-}" in
  *@resend.dev*)
    echo "COMMERCIAL_EMAIL_ADDRESS est l'adresse d'essai de Resend : mets une adresse de ton domaine vérifié (voir docs/email-provider-setup.md)." >&2
    exit 1
    ;;
esac
