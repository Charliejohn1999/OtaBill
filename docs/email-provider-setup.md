# Configuration du provider email

OtaBill envoie les emails transactionnels (réinitialisation de mot de passe) et
l'envoi de devis/factures par email via un provider HTTP. Le code supporte
**Resend** (prioritaire) et **Postmark** (`backend/src/services/mailer.ts`).

Sélection du provider au démarrage (`createMailer`) :

1. `RESEND_API_KEY` défini → Resend
2. sinon `POSTMARK_SERVER_TOKEN` défini → Postmark
3. sinon → `ConsoleMailer` : les emails sont **journalisés**, pas envoyés
   (utile en dev ; en production un avertissement est loggé).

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

- `EMAIL_FROM` sur `onboarding@resend.dev` + `RESEND_API_KEY` défini → domaine
  probablement non vérifié : les envois externes échoueront.
- Ni `RESEND_API_KEY` ni `POSTMARK_SERVER_TOKEN` → `ConsoleMailer` : rien n'est
  réellement envoyé, l'email est seulement écrit dans les logs backend.

Le motif exact du dernier échec est stocké sur la table `EmailMessage`
(colonne `error`) et affiché dans l'historique d'envoi du devis/facture.
