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
- Recherche (`POST /api/clients/:id/logo/fetch`, `backend/src/services/clientLogo.ts`) : le serveur OtaBill interroge le site du client, deduit du domaine de son email. Aucun service tiers n'est appele et le navigateur ne contacte jamais ce site : la liste des clients ne sort pas d'OtaBill. Les messageries grand public (gmail, bluewin…) sont ignorees.
- Garde-fous de la requete sortante : https uniquement, nom de domaine public (ni IP, ni nom interne), toutes les adresses resolues doivent etre publiques, redirections suivies a la main et revalidees (3 au plus), delai de 5 s, taille plafonnee, 30 recherches par minute et par compte. Risque residuel connu, partage avec les metadonnees de client OAuth : la resolution DNS est verifiee avant la requete et non epinglee.
- Seules les images matricielles reconnues a leurs premiers octets sont gardees (PNG, JPEG, WebP, ICO) ; jamais de SVG.
- L'utilisateur peut chercher a nouveau, importer son propre logo (PNG, JPEG, WebP) ou le retirer depuis la fiche du client. Un logo importe n'est jamais remplace par une recherche. Sans logo, l'interface affiche une tuile generique a l'initiale du client.
