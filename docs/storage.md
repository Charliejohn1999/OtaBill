# Stockage privé des pièces jointes

## État réellement actif

Le backend actif est `ATTACHMENT_STORAGE_BACKEND=postgres`. Les octets restent
dans `DevisAttachment.data`; R2 n'est pas annoncé comme actif et une valeur
`r2` fait échouer le démarrage. Les routes passent néanmoins par
`PostgresAttachmentStorage`, ce qui retire l'accès direct au blob du handler et
prépare un adaptateur objet ultérieur.

PostgreSQL conserve pour chaque pièce jointe : ownership indirect par
`devis.userId`, nom normalisé, MIME réel, taille, SHA-256, backend et clé privée
immuable. `storageKey` n'est jamais une URL et n'est pas exposée dans les DTO.
Les téléchargements traversent le backend authentifié ; aucune URL signée n'est
donc nécessaire avec ce backend.

## Validation et quotas

Le backend est la source de vérité. Il décode strictement le base64 puis vérifie
les signatures binaires de PNG, JPEG, WebP, GIF, HEIC/HEIF et PDF. Le MIME et
l'extension doivent correspondre au contenu réel. Les chemins, contrôles et
noms trop longs sont normalisés ou refusés.

Valeurs par défaut :

| Variable | Défaut | Portée |
|---|---:|---|
| `ATTACHMENT_MAX_FILE_BYTES` | 10 485 760 | fichier décodé |
| `ATTACHMENT_MAX_FILES_PER_DEVIS` | 20 | devis |
| `ATTACHMENT_MAX_FILES_PER_TENANT` | 100 | compte V1 |
| `ATTACHMENT_MAX_BYTES_PER_TENANT` | 262 144 000 | compte V1 |

La réservation de quota prend un advisory lock par tenant dans une transaction
sérialisable. Deux uploads concurrents ne peuvent donc pas franchir ensemble la
limite. Les images passives supportées peuvent être servies inline avec
`nosniff` et une CSP sandbox ; PDF et HEIC sont toujours téléchargés. Aucun type
exécutable, HTML ou SVG n'est accepté. Un antivirus asynchrone sera nécessaire
avant d'élargir cette liste à des formats bureautiques.

## Migration des lignes historiques

La migration Prisma ajoute les métadonnées sans déplacer les octets. Après
`prisma migrate deploy`, exécuter :

```bash
cd backend
npm run storage:backfill-attachments
npm run storage:verify-attachments
```

Le backfill travaille par pages, recalcule taille et SHA-256 et ne journalise ni
nom de fichier ni contenu. La vérification est en lecture seule et retourne un
code non nul si un blob PostgreSQL manque ou diffère de ses métadonnées.

## Quand lancer la migration vers un stockage objet

Tant que les fichiers vivent dans PostgreSQL, chaque sauvegarde les recopie en
entier : c'est le volume qui décide du moment, pas le calendrier. Il est
mesuré (`backend/src/services/storageUsage.ts`) : taille sur disque des tables
qui portent des octets (`DevisAttachment`, `FactureArtifact`, `DevisArtifact`,
`PublicDocumentAccess`, `ClientLogo`), index et valeurs longues compris, à côté
de la taille totale de la base. La carte « Sauvegardes et stockage » de
l'administration affiche ces deux chiffres et signale le dépassement de
`FILE_STORAGE_ALERT_MB` (2 048 Mo par défaut, `0` retire le repère).

Sous ce seuil, rien à faire. Au-dessus, suivre le chemin ci-dessous. La
migration elle-même n'est pas écrite : l'audit de décembre 2026 (MAIL-05) la
laisse « à déclencher quand le volume le justifie », et aucun bucket réel ne
permet de l'essayer depuis le dépôt.

## Chemin contrôlé vers R2

Cette passe ne déplace pas les blobs, car aucun bucket ni identifiant R2 réel ne
peut être vérifié depuis le dépôt. La migration future doit suivre cet ordre :

1. créer un bucket privé, sans listing/public access, chiffrement activé et
   credentials limités à un préfixe OtaBill ;
2. implémenter et tester un adaptateur `R2AttachmentStorage` sans modifier le
   contrat des routes ;
3. copier par lots les bytes vers la `storageKey` existante, avec écriture
   conditionnelle empêchant l'écrasement ;
4. relire chaque objet, comparer taille et SHA-256, puis seulement dans une
   transaction passer `storageBackend` à `r2` et `data` à `NULL` ;
5. conserver un journal de lot et permettre la reprise idempotente ; ne jamais
   supprimer le blob PostgreSQL avant preuve du hash distant ;
6. servir par le backend ou une URL GET signée de cinq minutes maximum, liée à
   l'objet exact ; aucune clé publique stable ;
7. après une période de vérification et un backup restauré, nettoyer les anciens
   bytes sans toucher aux métadonnées.

Le rollback d'un lot consiste à recopier l'objet distant vérifié dans `data`
puis remettre `storageBackend=postgres`. Un basculement global sans double
lecture, métriques d'erreur et vérification de hash est interdit.

## Logos de clients

- Etat sur la fiche (`Client.logoSource` : `site`, `upload`, `none`, `off`, ou vide tant que rien n'a ete tente), image dans la table `ClientLogo` (256 Ko au plus), servie par `GET /api/clients/:id/logo` a son seul proprietaire, avec `nosniff` et une CSP `sandbox`.
- Recherche (`POST /api/clients/:id/logo/fetch`, `backend/src/services/clientLogo.ts`) : le serveur OtaBill interroge lui-meme le site du client. Aucun service tiers n'est appele et le navigateur ne contacte jamais ce site : la liste des clients ne sort pas d'OtaBill.
- Ou chercher, dans l'ordre : le site web de la fiche (`Client.website`, pris tel quel) ; le domaine de l'email, sauf messageries grand public (gmail, bluewin…) ; puis des domaines devines a partir du nom (`guessDomains` : formes juridiques et lieux retires, « Fnac Suisse SA » donne `fnac.ch`, `fnac.com`…, TLD selon le pays du client, 8 essais au plus). Un domaine devine n'est retenu que si le titre ou le `og:site_name` de sa page contient le nom de l'entreprise (`pageMatchesName`), et jamais s'il s'agit d'une page de domaine a vendre : cela ecarte les homonymes.
- Quelle image : `apple-touch-icon`, icones declarees (les plus grandes d'abord), `og:image`, puis `/apple-touch-icon.png` et `/favicon.ico`. Chaque candidat est telecharge et mesure ; on garde la plus large des images a peu pres carrees (une banniere de partage n'est pas un logo) et on s'arrete des 96 px. Le domaine retenu est note dans `Client.logoDomain` et affiche sur la fiche.
- Nouvelle recherche : automatique a l'ouverture de l'app pour les clients jamais essayes (12 par session), de nouveau 14 jours apres un echec, et des que le nom, l'email ou le site de la fiche change (un logo importe ou retire a la main n'est pas touche).
- Site web trouve tout seul : le formulaire de client appelle `POST /api/clients/site-suggestion` (nom, email, pays ; 20 appels par minute) tant que le champ « Site web » est vide. Le serveur applique la meme chaine (`findClientSite`) et renvoie le domaine, le titre de la page et le logo en apercu, sans rien enregistrer : l'utilisateur confirme d'un clic ou ecarte la proposition. Pour les fiches existantes, une recherche de logo reussie complete `Client.website` quand il est vide, jamais quand l'utilisateur l'a saisi.
- Devinette : nom colle ou a tirets, deux premiers mots et sigle pour les noms longs, premier mot ; TLD du pays puis `.com`, `.org`, `.net` (12 essais, par lots de 4 en parallele). La page doit contenir tous les mots du nom (titre, nom de site, description, premier `h1`), sauf si l'adresse est exactement le nom (`cpts-montreuil.fr`).
- Recherche web facultative (`BRAVE_SEARCH_API_KEY`, vide par defaut) : seulement quand la devinette n'a rien donne, le serveur interroge Brave Search avec le nom de l'entreprise et le code du pays, rien d'autre (ni email, ni adresse, ni identite de l'utilisateur). Annuaires, reseaux sociaux et registres sont ecartes, et chaque site propose est verifie comme un domaine devine. C'est la seule sortie vers un tiers de ce module ; sans cle, rien ne sort d'OtaBill.
- Vitesse : tous les domaines candidats (adresse nue et `www`) et leurs icones sont interroges en meme temps, chaque requete est bornee a 3,5 s, et un site valide ne laisse que 400 ms aux candidats mieux classes encore muets. Le moteur de recherche n'est appele que si rien n'est trouve en 600 ms. La route garde ses reponses en memoire par compte (24 h pour un site trouve, 10 min sinon, 300 entrees) et repond « rien » apres 7 s au plus.
- Personne privee : une fiche marquee « Particulier » (`Client.isIndividual`, interrupteur du formulaire, parametre `individual` de `create_client` par MCP) n'est jamais cherchee. Les deux routes repondent sans rien charger ni compter, l'ecran ne lance pas la recherche d'office et n'affiche pas « Chercher le logo ». Importer un logo a la main reste possible. Limite connue : un nom tape avant de cocher « Particulier » a deja pu partir en proposition de site (audit de decembre 2026, SEC-04).
- Garde-fous de la requete sortante : https uniquement, nom de domaine public (ni IP, ni nom interne), toutes les adresses resolues doivent etre publiques, redirections suivies a la main et revalidees (3 au plus), delai de 5 s, taille plafonnee, 30 recherches par minute et par compte. Le nom de chaque saut est resolu une seule fois et la connexion part vers l'adresse verifiee (`backend/src/services/publicHttp.ts`, audit de decembre 2026, SEC-08) : un domaine qui change de reponse entre la verification et la connexion n'atteint pas le reseau interne. Le certificat reste verifie sur le nom.
- Seules les images matricielles reconnues a leurs premiers octets sont gardees (PNG, JPEG, WebP, ICO) ; jamais de SVG.
- L'utilisateur peut chercher a nouveau, importer son propre logo (PNG, JPEG, WebP) ou le retirer depuis la fiche du client. Un logo importe n'est jamais remplace par une recherche. Sans logo, l'interface affiche une tuile generique a l'initiale du client.
