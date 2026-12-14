# Headers navigateur, Nginx et Cloudflare

Nginx applique la politique dans `nginx-security-headers.conf` à la SPA, aux
assets et aux réponses proxifiées : CSP, HSTS, `nosniff`, anti-framing,
Referrer-Policy et Permissions-Policy. Les réponses `/api/*` ajoutent en plus
`Cache-Control: private, no-store` côté Fastify.

## Politique actuelle

- `default-src 'self'`, scripts uniquement same-origin, objets interdits ;
- images limitées à same-origin, `data:` et `blob:` pour logos/previews ;
- connexions same-origin et ingestion Sentry HTTPS ;
- cadres same-origin/`blob:` pour les aperçus PDF affichés en iframe (suivi
  financier, aperçu plein écran des éditeurs) ;
- workers same-origin/`blob:` pour PDF.js ;
- `frame-ancestors 'self'` et `X-Frame-Options: SAMEORIGIN` ;
- HSTS 180 jours avec sous-domaines ;
- caméra, micro, géolocalisation, paiement et USB désactivés.

`style-src 'unsafe-inline'` reste nécessaire aux styles inline existants de la
SPA et de certaines bibliothèques. Il est explicitement circonscrit aux styles :
aucun `unsafe-inline` n'est accordé aux scripts. Son retrait demandera nonce/hash
ou suppression progressive des styles inline ; ne pas casser l'interface par
un changement CSP non observé.

Le test automatisé `sh scripts/check-nginx-security.sh` démarre l'image finale
en rootfs read-only, vérifie l'utilisateur non-root et contrôle tous les headers.

## Réglages Cloudflare à vérifier manuellement

1. mode TLS **Full (strict)** avec certificat origin valide ;
2. Always Use HTTPS et version TLS minimale conforme à la politique ;
3. ne pas dupliquer HSTS avec une durée divergente ; l'origine Nginx est ici la
   source canonique ;
4. règle de bypass cache pour `/api/*`, `/p/*`, `/ready` et tout téléchargement
   de document ; respecter `private, no-store` de l'origine ;
5. ne pas exposer directement les ports 3001, 5432, 8000 ou 11434 au firewall ;
6. limiter taille/rate au edge sans être plus permissif que Nginx/Fastify ;
7. si la connexion MCP est activée ([mcp.md](mcp.md)) : exclure `/mcp`,
   `/api/oauth/token`, `/api/oauth/register`, `/api/oauth/revoke` et
   `/.well-known/oauth-*` des défis anti-bot et du cache (clients non
   navigateurs) ;
8. vérifier après déploiement les headers sur HTML, asset, API authentifiée,
   lien public et PDF, ainsi que l'absence de cache HIT sur les documents.

HSTS doit être activé seulement lorsque tous les sous-domaines inclus servent
durablement HTTPS. `preload` n'est volontairement pas déclaré : cette décision
est difficilement réversible et nécessite un inventaire DNS complet.
