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

## Origine : jamais joignable en clair depuis Internet

Le conteneur Nginx parle HTTP. Deux montages rendent l'origine sûre ; un seul
suffit, le premier est le plus simple à tenir dans le temps. Tant qu'aucun des
deux n'est en place, n'importe qui peut viser l'adresse IP du VPS, contourner
Cloudflare (pare-feu applicatif, limites) et lire le trafic entre Cloudflare
et le serveur s'il circule en HTTP (audit de décembre 2026, INF-01).

### Montage A (recommandé) : tunnel Cloudflare, aucun port public

Le service `cloudflared` de Compose ouvre une connexion sortante chiffrée vers
Cloudflare. L'origine n'a plus de port à protéger ni de certificat à renouveler.

1. Cloudflare Zero Trust > Networks > Tunnels : créer un tunnel « Cloudflared »,
   copier son jeton.
2. Dans le tunnel, ajouter un nom d'hôte public par domaine servi
   (`otabill.com`, `www.otabill.com`) vers le service `http://frontend:8080`.
   Cloudflare remplace alors les enregistrements DNS A/AAAA par le tunnel.
3. Dans `.env` du VPS :

   ```bash
   COMPOSE_PROFILES=cloudflare-tunnel
   CLOUDFLARE_TUNNEL_TOKEN=<jeton du tunnel>
   FRONTEND_BIND_ADDRESS=127.0.0.1
   ```

   Si `COMPOSE_PROFILES` existe déjà, séparer les profils par une virgule.
4. `make deploy`, puis contrôler le site et la section « Vérifier » ci-dessous.

### Montage B : certificat d'origine et pare-feu

Garder un proxy TLS sur le VPS (certificat d'origine Cloudflare, mode
**Full (strict)**) devant Nginx, lier Nginx à la boucle locale
(`FRONTEND_BIND_ADDRESS=127.0.0.1`) et n'ouvrir le port 443 qu'aux
[plages Cloudflare](https://www.cloudflare.com/ips/). Attention : un port
publié par Docker ne passe pas par `ufw` ; sans la liaison à `127.0.0.1`, la
restriction doit être posée dans la chaîne `DOCKER-USER` d'iptables.

### Vérifier

Depuis une machine extérieure, en remplaçant l'adresse IP du VPS :

```bash
curl -sS -m 5 -o /dev/null -w '%{http_code}\n' -H 'Host: otabill.com' http://<IP-du-VPS>/
curl -sS -m 5 -o /dev/null -w '%{http_code}\n' -H 'Host: otabill.com' http://<IP-du-VPS>:8080/
```

Les deux commandes doivent échouer (délai dépassé ou connexion refusée). Une
réponse `200` signifie que l'origine est encore joignable sans Cloudflare.

### Adresse réelle du visiteur

La limite de tentatives (connexion, liens publics, OAuth) et la preuve
d'acceptation d'un devis portent sur l'adresse du visiteur. Nginx l'établit
lui-même (`nginx-real-ip.conf`) : il ne croit `CF-Connecting-IP` que si la
connexion vient d'une plage Cloudflare ou du réseau interne (tunnel, proxy
local), puis **remplace** `X-Forwarded-For` par cette adresse
(`nginx-proxy-headers.conf`). Le backend ne croit que ce seul saut
(`backend/src/utils/trustedProxy.ts`). `sh scripts/check-nginx-real-ip.sh`
le contrôle en CI sur l'image finale.

Limite connue : tant que l'origine reste joignable directement (aucun des deux
montages), un appel qui arrive par un proxy local ou par la passerelle Docker
est vu comme interne. Fermer l'origine supprime ce cas.

Si Cloudflare publie de nouvelles plages, mettre à jour `nginx-real-ip.conf` :
une plage manquante ferait partager une même limite de débit à tous les
visiteurs servis par ce point de présence.

## Réglages Cloudflare à vérifier manuellement

1. origine fermée selon le montage A ou B ci-dessus ; avec le montage B, mode
   TLS **Full (strict)** avec certificat d'origine valide ;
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
