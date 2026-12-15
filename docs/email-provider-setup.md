# Configuration du provider email

OtaBill envoie les emails transactionnels (réinitialisation de mot de passe) et
l'envoi de devis/factures par email via un provider HTTP. Le code supporte
**Resend** (prioritaire) et **Postmark** (`backend/src/services/mailer.ts`).

Sélection du provider au démarrage (`createMailer`) :

1. `RESEND_API_KEY` défini → Resend
2. sinon `POSTMARK_SERVER_TOKEN` défini → Postmark
3. sinon, uniquement hors production → `ConsoleMailer`, qui intercepte l'envoi
   sans journaliser le destinataire, le sujet, le corps ou les tokens.

En `NODE_ENV=production`, l'absence de provider fait échouer le démarrage. Le
backend exige aussi `PUBLIC_LINK_SECRET` (secret aléatoire d'au moins 32
caractères). Il n'existe plus de fallback silencieux capable de faire croire
qu'un email a été envoyé.

## Outbox, idempotence et états

L'envoi d'un devis, d'une facture ou d'une relance passe par
`backend/src/domain/sendDocument.ts` :

1. le client envoie un header `Idempotency-Key` (16–128 caractères) ;
2. Fastify persiste d'abord une ligne `EmailMessage` en `queued`, dans la même
   transaction que son `PublicDocumentAccess` ;
3. une réservation atomique passe la ligne en `sending` avant l'appel réseau ;
4. le résultat devient `sent`, `failed` (refus explicite) ou `unknown`
   (timeout/incident réseau ambigu).

Un rejeu avec la même clé et le même contenu ne rappelle jamais le provider si
la ligne est déjà `sent`, `sending` ou `unknown`. Une même clé avec un contenu
différent renvoie HTTP 409. Resend reçoit aussi la clé dans son header natif
`Idempotency-Key`.

Les retries automatiques sont bornés par `EMAIL_PROVIDER_MAX_ATTEMPTS` (maximum
3) et ne concernent que les réponses HTTP explicites 429/5xx de Resend lorsque
sa clé d'idempotence est présente. Postmark, qui ne fournit pas ce contrat, et
les emails système sans clé restent à une tentative. Un timeout
(`EMAIL_PROVIDER_TIMEOUT_MS`) ou une coupure réseau produit `unknown` sans retry
automatique : le provider peut avoir accepté le message. Une ligne restée
`sending`/`unknown` doit être réconciliée avec le dashboard provider ; ne jamais
la remettre manuellement en `queued` sans cette vérification.

Les statuts sont :

| Statut | Signification | Action opérateur |
|---|---|---|
| `queued` | intention persistée, pas encore réservée | retry sûr avec la même clé |
| `sending` | appel provider commencé, résultat local non final | vérifier le provider avant toute reprise |
| `sent` | provider a accepté | aucune reprise |
| `failed` | provider a explicitement refusé | corriger la cause puis rejouer la même clé |
| `unknown` | résultat ambigu après timeout/réseau | réconcilier, ne pas renvoyer aveuglément |

## Destinataire et plafond quotidien

Audit de décembre 2026 (SEC-03).

- **Destinataire.** Un document part à l'adresse de la fiche du client. Une
  autre adresse (champ « Destinataire » de la fenêtre d'envoi) est refusée
  tant que la requête ne porte pas `confirmRecipient: true` (HTTP 409,
  `RECIPIENT_NOT_CONFIRMED`). La fenêtre d'envoi affiche alors l'adresse de
  la fiche sous le champ et son bouton devient « Envoyer à cette adresse » :
  l'utilisateur ne peut pas écrire à une autre adresse sans l'avoir vu. Les
  relances automatiques et l'envoi depuis l'aperçu MCP n'utilisent que
  l'adresse de la fiche.
- **Plafond.** `EMAIL_DAILY_LIMIT` e-mails de documents par compte et par
  jour (100 par défaut, relances comprises). Le contrôle se fait avant de
  dater un devis ou de rendre son PDF : un envoi refusé ne laisse aucune
  trace sur le document. Voir `docs/observability.md`, « Plafonds d'usage par
  compte ».

## Liens publics versionnés

Chaque intention d'envoi crée un lien HMAC déterministe et stocke uniquement
son hash SHA-256 dans `PublicDocumentAccess`. Un nouvel envoi ajoute un accès au
lieu d'écraser l'ancien : les liens déjà distribués restent valides, sauf
révocation ou expiration explicite. Les anciennes valeurs
`Devis.publicTokenHash` / `Facture.publicTokenHash` restent supportées pendant
la migration.

## Identité d'envoi : emails commerciaux vs système

Deux identités distinctes, résolues au même endroit
(`backend/src/domain/emailIdentity.ts`, `resolveCommercialEmailIdentity`) :

| Type | Exemples | From | Reply-To |
|---|---|---|---|
| **Commercial** | devis, factures, relances | `${nom entreprise} <documents@mail.otabill.com>` | adresse pro configurée par l'entreprise |
| **Système** | inscription, vérification, reset mot de passe | `OtaBill <no-reply@…>` (`EMAIL_FROM`) | aucun |

Le client final voit le nom de l'entreprise cliente (p. ex. « Atelier Dupont »)
et non « OtaBill ». Le domaine d'envoi reste `mail.otabill.com` (vérifié) ; on
n'envoie jamais depuis le domaine du client tant qu'il n'est pas vérifié.

Résolution des valeurs :

- **Nom d'expéditeur** = nom d'expéditeur personnalisé → nom d'entreprise → nom du
  compte → « OtaBill ». Nettoyé (anti-injection d'en-tête, longueur bornée).
- **Reply-To** = adresse de réponse personnalisée (validée) → email du compte → aucun.

L'entreprise règle ces deux valeurs dans **Paramètres → Identité d'envoi des
emails**. Adresse technique configurable via `COMMERCIAL_EMAIL_ADDRESS`
(défaut : `documents@<domaine de EMAIL_FROM>`).

## Vérifier l'identité réellement envoyée

Chaque envoi enregistre l'en-tête From et le Reply-To exact transmis au provider
sur la table `EmailMessage` (colonnes `fromHeader`, `replyTo`). Pour confirmer
qu'un envoi porte bien le nom d'affichage :

```bash
docker compose exec postgres psql -U otabill -d otabill -c \
  'SELECT "toEmail", "fromHeader", "replyTo", status, "createdAt" FROM "EmailMessage" ORDER BY "createdAt" DESC LIMIT 5;'
```

`fromHeader` doit valoir p. ex. `Charles en pattes <documents@mail.otabill.com>`
(nom d'affichage + adresse), pas l'adresse nue. Côté provider, le même From est
visible dans le dashboard Resend (Emails → message → en-têtes).

> Si `fromHeader` porte le nom mais que Gmail n'affiche que l'adresse, le backend
> en production n'exécute pas le code à jour (image non reconstruite après un
> déploiement) : reconstruire le conteneur backend, ne pas seulement le
> redémarrer.

## Le piège du domaine non vérifié

Tant que ton domaine d'envoi n'est **pas vérifié** chez le provider, l'envoi vers
l'adresse d'un client échoue et l'API renvoie un email au statut `failed` avec le
motif du provider (visible dans l'historique d'envoi du document).

- **Resend, mode sandbox** : seul l'expéditeur `onboarding@resend.dev` est
  accepté, et **uniquement vers l'adresse email de ton compte Resend**. Tout
  autre destinataire → `403 domain is not verified`.
- **Postmark** : le compte est en mode « pending approval » et restreint aux
  destinataires vérifiés tant que le Sender Signature / domaine n'est pas
  confirmé.

Symptôme typique : « m'envoyer une copie » fonctionne (destinataire = toi), mais
l'envoi au client échoue.

## Checklist — Resend (recommandé)

1. **Ajouter le domaine** : dashboard Resend → *Domains* → *Add Domain* →
   `otabill.com` (ou ton domaine réel).
2. **Publier les enregistrements DNS** fournis par Resend chez ton registrar /
   ta zone DNS. Resend en génère trois familles :
   - **SPF** : un TXT sur le sous-domaine d'envoi (souvent `send.otabill.com`)
     du type `v=spf1 include:amazonses.com ~all`.
   - **DKIM** : un enregistrement (TXT ou CNAME selon ce qu'affiche Resend) —
     copier **exactement** le nom et la valeur proposés.
   - **DMARC** (recommandé) : TXT sur `_dmarc.otabill.com`, p.ex.
     `v=DMARC1; p=none;` pour démarrer.
   > Copier les valeurs **telles quelles** depuis le dashboard : ne pas
   > reformater, ne pas ajouter de guillemets superflus. Le sous-domaine exact
   > (`send.`, `resend.`…) est imposé par Resend.
3. **Attendre la propagation** puis cliquer *Verify* dans Resend (quelques
   minutes à quelques heures selon le TTL DNS). Vérifier côté DNS :
   ```bash
   dig +short TXT send.otabill.com          # SPF
   dig +short TXT resend._domainkey.otabill.com   # DKIM (nom exact = celui de Resend)
   dig +short TXT _dmarc.otabill.com         # DMARC
   ```
   Le domaine doit passer au statut **Verified** dans le dashboard.
4. **Configurer OtaBill** (fichier `.env`, cf. `.env.example`) :
   ```bash
   RESEND_API_KEY=re_xxxxxxxx
   EMAIL_FROM="OtaBill <no-reply@otabill.com>"   # une adresse DU domaine vérifié
   ```
   `EMAIL_FROM` **ne doit plus** pointer sur `onboarding@resend.dev`.
5. **Redémarrer le backend** pour recharger la config :
   ```bash
   docker compose up -d --force-recreate backend
   ```
6. **Tester** : envoyer un devis à une adresse externe (pas la tienne). Le statut
   passe à « envoyé » et l'historique montre un envoi `sent`.

## Checklist — Postmark (alternative)

1. Dashboard Postmark → *Sender Signatures* / *Domains* → ajouter `otabill.com`.
2. Publier les DNS demandés : **DKIM** (CNAME/TXT) et **Return-Path** (CNAME sur
   `pm-bounces.otabill.com`), plus SPF si non déjà couvert.
3. Vérifier le domaine dans Postmark (statut vert).
4. Demander l'activation du compte (« Request approval ») pour sortir du mode
   restreint aux destinataires vérifiés.
5. `.env` :
   ```bash
   POSTMARK_SERVER_TOKEN=xxxxxxxx-xxxx-xxxx
   RESEND_API_KEY=                               # laisser vide pour forcer Postmark
   EMAIL_FROM="OtaBill <no-reply@otabill.com>"
   ```
6. Redémarrer le backend et tester comme ci-dessus.

## Diagnostic rapide

```bash
# Quel provider / expéditeur est chargé dans le conteneur backend ?
docker compose exec backend printenv | grep -E "RESEND|POSTMARK|EMAIL_FROM"
```

- `EMAIL_FROM` vide ou sur `onboarding@resend.dev` : démarrage refusé en
  production (`resolveEmailFrom`, `backend/src/config.ts`). Le déploiement le
  contrôle avant toute construction d'image
  (`scripts/check-email-sender.sh`, appelé par `make update`, `make deploy` et
  `make rebuild`) : la version en service continue de tourner et le message
  dit quoi mettre dans `.env`.
- Ni `RESEND_API_KEY` ni `POSTMARK_SERVER_TOKEN` : démarrage refusé en
  production ; hors production, `ConsoleMailer` intercepte sans exposer le
  contenu dans les logs.

### Ce que l'utilisateur lit quand un envoi échoue

L'écran n'affiche jamais la réponse brute du fournisseur (audit de décembre
2026, MAIL-04). `backend/src/services/mailer.ts` classe chaque refus
(`classifyProviderFailure`) et lui associe une phrase stable, en français
(`MAIL_FAILURE_MESSAGES`) :

| Motif | Quand | Phrase |
|---|---|---|
| `recipient_rejected` | adresse du destinataire refusée (Resend 422 sur `to`, Postmark 300/406) | « l'adresse du destinataire a été refusée. Vérifie-la, puis renvoie. » |
| `configuration` | clé, domaine ou expéditeur refusé (401, 403, Postmark 10/400/412) | « le service d'envoi a refusé l'expéditeur d'OtaBill […] contacte le support. » |
| `rate_limited` | 429, quota atteint | « la limite d'envoi est atteinte pour le moment. » |
| `provider_unavailable` | 5xx | « le service d'envoi est momentanément indisponible. » |
| `provider_rejected` | autre refus explicite | « le service d'envoi a refusé le message. » |
| `unconfirmed` | délai dépassé, coupure réseau (`unknown`) | « L'envoi n'a pas pu être confirmé […] L'e-mail est peut-être parti : vérifie l'historique du document avant de renvoyer. » |

La table `EmailMessage` garde les deux : `error` (la phrase, renvoyée par
l'API) et `errorDetail` (la réponse brute du fournisseur, jamais renvoyée par
l'API). Pour diagnostiquer un échec :

```bash
docker compose exec postgres psql -U otabill -d otabill -c \
  'select "createdAt", status, error, "errorDetail" from "EmailMessage" where status in ($$failed$$, $$unknown$$) order by "createdAt" desc limit 10'
```

La readiness `GET /ready` contrôle la base, le service PDF et la présence du
provider en production. Une réponse 503 interdit de remettre le backend dans le
pool Nginx.

## Webhooks

- Resend : `POST /api/webhooks/email/resend`, signature Svix vérifiée avec
  `RESEND_WEBHOOK_SECRET` sur le corps brut.
- Postmark : `POST /api/webhooks/email/postmark`, secret exclusivement dans
  `Authorization: Bearer <POSTMARK_WEBHOOK_TOKEN>`. Les query strings sont
  refusées afin d'éviter les secrets dans les access logs.

La corrélation utilise la contrainte unique `(provider, providerId)` et chaque
événement `DELIVERED`, `OPENED` ou `BOUNCED` est dédupliqué. Les rejeux provider
sont donc sans effet secondaire.

### E-mail non remis

Un événement `BOUNCED` qui vise le dernier e-mail parti pour un document encore
ouvert (devis envoyé, facture émise, envoyée ou en retard) fait apparaître le
repère « Non remis » dans les listes, sur l'accueil et en tête de l'éditeur,
avec l'action « Corriger l'adresse et renvoyer ». L'état n'est pas stocké : il
se déduit du journal (`backend/src/domain/deliveryIssue.ts`, champ
`deliveryIssue` des devis et factures de l'API) et disparaît au prochain envoi
réussi. Sans webhook configuré chez le fournisseur, aucun rejet n'arrive et le
repère ne s'affiche jamais : le webhook fait partie de la mise en service.

## Variables injectées par Docker Compose

`EMAIL_FROM`, `COMMERCIAL_EMAIL_ADDRESS`, `RESEND_API_KEY`,
`POSTMARK_SERVER_TOKEN`, `RESEND_WEBHOOK_SECRET`, `POSTMARK_WEBHOOK_TOKEN`,
`PUBLIC_LINK_SECRET`, `EMAIL_PROVIDER_TIMEOUT_MS` et
`EMAIL_PROVIDER_MAX_ATTEMPTS` sont toutes propagées au backend. Les secrets
doivent vivre dans le `.env` du VPS ou son gestionnaire de secrets, jamais dans
Git.
