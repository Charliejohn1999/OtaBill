# Données qui sortent d'OtaBill

Inventaire de ce que le serveur OtaBill envoie à des tiers : à qui, quoi, à
quel moment, et comment le couper. Il sert de base au registre des activités
de traitement (nLPD art. 12, RGPD art. 30) et à la politique de
confidentialité publique. Il décrit le code ; il ne remplace ni la politique
publiée ni l'avis d'un juriste.

Issu de l'audit de décembre 2026 (SEC-04). À mettre à jour dans la même PR que
tout nouvel appel sortant.

## État de la politique publique

Le dépôt ne contient **aucune politique de confidentialité publiée** : dans le
pied de page de la page d'accueil, « Mentions légales », « Confidentialité » et
« Conditions générales » sont des liens vides
(`src/components/landing/LandingSections.jsx`). Le texte doit être rédigé et
validé par le propriétaire du produit avant l'ouverture à des comptes clients.
La section « Texte prêt pour la politique » ci-dessous en fournit la partie
factuelle.

## Tiers et données envoyées

La colonne « Où » ne reprend que ce que le dépôt documente déjà. Pour les
autres fournisseurs, le pays de traitement, la durée de conservation et les
sous-traitants ultérieurs se relèvent dans leur accord de traitement des
données (DPA), à archiver avec ce registre.

| Tiers | Rôle | Données envoyées | Quand | Où | Comment le couper |
|---|---|---|---|---|---|
| Fournisseur d'e-mail (Resend, sinon Postmark) | Envoi des devis, factures, relances et e-mails de compte | Adresse du destinataire, objet, texte, PDF joint, nom et adresse de l'expéditeur | À chaque envoi | Voir DPA | Obligatoire en production ([email-provider-setup.md](email-provider-setup.md)) |
| Anthropic (Otarie IA) | Réponses de l'assistant | Message de l'utilisateur (e-mails et IBAN retirés), historique de la conversation, résultats des outils : noms des clients, ville, pays, numéros, libellés, montants, statuts, dates. Jamais : e-mail, téléphone, adresse postale, IBAN, numéro d'identification d'un client | À chaque message envoyé à Otarie | Voir DPA | `ANTHROPIC_API_KEY` vide |
| DeepSeek (Otarie IA) | Fournisseur de rechange, **réservé aux essais** | Les mêmes données qu'Anthropic | À chaque message, seulement si ce fournisseur est choisi | République populaire de Chine ([ai-safety.md](ai-safety.md)) | Éteint en production tant que `AI_CHAT_DEEPSEEK_PRODUCTION=1` n'est pas écrit dans `.env` ; le déploiement s'arrête avant (`scripts/check-ai-provider.sh`) |
| Brave Search | Retrouver le site d'une entreprise cliente | Nom de l'entreprise et code du pays, rien d'autre | Seulement quand la recherche directe n'a rien trouvé, et jamais pour un client marqué « Particulier » | Voir DPA | `BRAVE_SEARCH_API_KEY` vide (valeur par défaut) |
| Sites web des clients | Retrouver le site et le logo d'une entreprise cliente | Une requête HTTPS vers le site de la fiche, le domaine de son e-mail, puis des domaines devinés à partir de son nom. Le nom du client apparaît donc dans des requêtes DNS et HTTP | Pendant la saisie d'une fiche (proposition de site) et à la recherche de logo (d'office pour une fiche jamais cherchée, ou à la demande) ; jamais pour un client marqué « Particulier » | Hébergeur de chaque site | Marquer la fiche « Particulier » ; `SITE_LOOKUP_DAILY_LIMIT` borne le volume ([storage.md](storage.md)) |
| Registres d'entreprises (annuaire des entreprises en France, registre IDE en Suisse) | Préremplir une fiche client | Le texte tapé dans « Rechercher une entreprise » | Quand l'utilisateur lance cette recherche | France, Suisse (services publics) | Ne pas utiliser la recherche, saisir la fiche à la main |
| Google | Connexion « Continuer avec Google » | Échange OAuth (`openid email profile`) : OtaBill reçoit l'adresse e-mail et le nom du compte Google, Google apprend que ce compte se connecte à OtaBill | À la connexion par Google | Voir conditions de Google | `GOOGLE_CLIENT_ID` vide |
| Cloudflare | Proxy et tunnel devant le VPS | Tout le trafic entre le navigateur et OtaBill y transite | En permanence | Voir DPA | Choix d'hébergement ([security-headers-cloudflare.md](security-headers-cloudflare.md)) |
| Sentry | Suivi des erreurs | Erreur, pile d'appels et version ; l'adresse de la page, la requête, son corps, les cookies et les en-têtes d'authentification sont retirés avant l'envoi (`src/utils/sentryPrivacy.js`, [observability.md](observability.md)) | À chaque erreur remontée | Voir DPA | `SENTRY_DSN` et `VITE_SENTRY_DSN` vides |
| Stockage de sauvegarde hors site | Copie des sauvegardes PostgreSQL | La base entière, chiffrée sur le serveur avant l'envoi quand le remote rclone est de type `crypt` (contenu et noms de fichiers illisibles pour le fournisseur) ; l'administration signale une copie partie en clair | Toutes les heures ; chaque dump y reste 7 jours, un par jour pendant 90 jours, un par mois pendant 12 mois | Selon le fournisseur choisi | `BACKUP_REMOTE` vide ([backups.md](backups.md)) |

Ne sortent pas d'OtaBill : le rendu PDF (`pdf-service`, conteneur local), le
générateur de brief de secours (Ollama, conteneur local), les pièces jointes
(stockées en base).

## Assistants connectés par l'utilisateur (MCP)

Quand un utilisateur relie son propre assistant (Claude, ChatGPT ou autre) à
son compte, les données que cet assistant lit par les outils d'OtaBill partent
chez l'éditeur de cet assistant, sous le contrat que l'utilisateur a avec lui.
OtaBill n'en est pas le donneur d'ordre : ce n'est pas un sous-traitant
d'OtaBill, mais la politique doit le dire clairement. Périmètre et garde-fous :
[mcp.md](mcp.md). Fermé par défaut en production (`MCP_ENABLED`).

## Personnes privées parmi les clients

Un client peut être une personne et non une entreprise. Son nom ne doit pas
partir vers un moteur de recherche ni vers des sites devinés.

- La fiche porte la marque « Particulier » (`Client.isIndividual`), dans le
  formulaire de client, placée avant le nom.
- Marque posée : aucune recherche de site, aucune recherche de logo, aucun
  appel à Brave Search. La garde est côté serveur
  (`POST /api/clients/:id/logo/fetch`, `POST /api/clients/site-suggestion`) et
  côté écran (pas de recherche d'office, pas d'entrée « Chercher le logo »).
- Limite connue : OtaBill ne devine pas qu'un nom est celui d'une personne. Si
  l'utilisateur tape le nom avant de cocher « Particulier », la proposition de
  site est déjà partie pour ce nom.
- Otarie IA reçoit le nom des clients quels qu'ils soient, sans leurs
  coordonnées (voir le tableau).

## Durées de conservation liées à ces traitements

| Donnée | Durée |
|---|---|
| Conversation Otarie supprimée par l'utilisateur | Masquée tout de suite, effacée de la base 30 jours plus tard (`backend/src/services/maintenance.ts`), puis à l'expiration des sauvegardes (14 jours sur le serveur, 12 mois au plus pour la copie hors site) |
| Conversation Otarie non supprimée | Tant que le compte existe |
| Compteurs d'usage par compte | 2 jours pour les fenêtres courtes, 400 jours pour les jours et les mois |
| Données chez un fournisseur | Selon son DPA |

Le reste (documents comptables, clôture de compte) :
[tenant-v1-and-retention.md](tenant-v1-and-retention.md).

## Texte prêt pour la politique

À adapter et à faire valider ; les noms des fournisseurs réellement utilisés
en production remplacent les crochets.

> **Envoi de vos documents.** Les devis, factures et relances que vous envoyez
> depuis OtaBill sont remis par notre prestataire d'e-mail, [fournisseur]. Il
> reçoit l'adresse de votre client, le message et le document joint.
>
> **Otarie IA.** Quand vous écrivez à Otarie, votre message, la conversation
> et les informations nécessaires pour répondre (noms de vos clients, numéros,
> libellés et montants de vos documents) sont transmis à [fournisseur d'IA].
> Les adresses e-mail, numéros de téléphone, adresses postales et IBAN ne sont
> pas transmis. Une conversation que vous supprimez disparaît de votre liste
> immédiatement et est effacée de nos serveurs sous 30 jours.
>
> **Site et logo de vos clients.** Pour afficher le logo d'une entreprise
> cliente, OtaBill consulte son site web. Si le site n'est pas trouvé, le nom
> de l'entreprise et son pays peuvent être envoyés au moteur de recherche
> [fournisseur]. Rien de cela n'a lieu pour un client que vous marquez comme
> particulier.
>
> **Assistant que vous connectez.** Si vous reliez votre propre assistant à
> votre compte OtaBill, les données qu'il consulte sont traitées par son
> éditeur, selon les conditions que vous avez acceptées auprès de lui. Vous
> pouvez retirer cet accès à tout moment dans Réglages, « Applications
> connectées ».
