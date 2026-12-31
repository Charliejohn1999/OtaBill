# Sauvegarde et restauration PostgreSQL

Trois niveaux distincts : le dump local, la copie hors site chiffrée et la
preuve de restauration. Un service en état `healthy` ne prouve rien tant que le
stockage distant, les alertes et une restauration récente n'ont pas été
vérifiés. L'état des trois se lit dans l'administration d'OtaBill, carte
« Sauvegardes et stockage », et un retard part par e-mail aux administrateurs
(voir [Alertes](#alertes-et-état-dans-ladministration)).

| Niveau | Service Compose | Démarré par `make deploy` | Rythme | En retard après |
|---|---|---|---|---|
| Dump local | `postgres-backup` | toujours | 24 h, et avant chaque migration | 26 h |
| Copie hors site chiffrée | `postgres-backup-offsite` | dès que `BACKUP_REMOTE` et le fichier rclone existent | 1 h | 36 h |
| Essai de restauration | `postgres-restore-check` | oui, sauf `RESTORE_CHECK_ENABLED=0` | 7 jours | 8 jours |

## 1. Dump local atomique

`postgres-backup` exécute immédiatement puis toutes les 24 heures :

1. `pg_dump -Fc` vers un fichier `.partial` ;
2. validation de l'archive par `pg_restore --list` ;
3. SHA-256 et permissions `0600` ;
4. renommage atomique du dump et du checksum ;
5. mise à jour des marqueurs de fraîcheur, puis rotation.

Rotation locale : les `BACKUP_KEEP` derniers dumps (14), plus le dernier dump
de chacun des `BACKUP_KEEP_DAYS` derniers jours (14). Chaque déploiement ajoute
un dump : sans la seconde règle, quatorze déploiements rapprochés ne laissaient
plus aucun dump de la veille. Le dump le plus récent n'est jamais supprimé, et
une règle invalide ne supprime rien.

Autres variables : `BACKUP_INTERVAL_SECONDS` et, pour un dead-man switch
externe, `BACKUP_HEALTHCHECK_URL`. Le healthcheck Compose échoue si le dernier
succès local dépasse 25 heures.

```bash
docker logs otabill-postgres-backup --tail 50
docker inspect --format '{{.State.Health.Status}}' otabill-postgres-backup
docker compose run --rm -e BACKUP_ONCE=1 postgres-backup
```

Le volume local protège d'une erreur logique (suppression, migration ratée),
pas d'une perte du VPS.

## 2. Copie hors site chiffrée

Sans elle, une panne, une suppression ou une compromission du serveur emporte
la base et toutes ses sauvegardes. `scripts/sync-backups-offsite.sh` (image
rclone épinglée) contrôle d'abord les SHA-256 locaux, copie avec `--immutable`
(un dump déjà envoyé n'est jamais réécrit), relit le dernier dump sur le
stockage distant, puis applique la rétention.

### Mise en place

Le stockage doit être privé, chez un fournisseur ou sur un compte distinct de
celui du VPS. La configuration rclone tient dans un fichier hors du dépôt, avec
deux remotes : le stockage lui-même, puis un remote `crypt` posé dessus.

```bash
sudo mkdir -p /etc/otabill
docker run --rm -it -v /etc/otabill:/config/rclone rclone/rclone:1.70.3 config
```

Dans l'assistant de rclone :

1. créer le remote du stockage (par exemple `stockage`), avec une clé d'accès
   limitée à un seul bucket ;
2. créer un second remote nommé `encrypted`, de type `crypt`, dont la cible est
   un dossier du bucket (`stockage:nom-du-bucket/otabill`), avec chiffrement
   des noms de fichiers et de dossiers, un mot de passe et un second mot de
   passe (le sel) ;
3. **noter les deux mots de passe hors du serveur**, dans un gestionnaire de
   mots de passe. Sans eux, les sauvegardes distantes sont illisibles, y
   compris pour vous. Le fichier `rclone.conf` ne doit pas être la seule copie :
   il disparaît avec le serveur.

Puis :

```bash
sudo chmod 600 /etc/otabill/rclone.conf
```

```dotenv
RCLONE_CONFIG_FILE=/etc/otabill/rclone.conf
BACKUP_REMOTE=encrypted:
```

`make deploy` démarre alors le service. Pour le démarrer et l'essayer sans
redéployer :

```bash
docker compose --profile offsite-backup up -d postgres-backup-offsite
docker compose --profile offsite-backup run --rm --no-deps \
  -e OFFSITE_SYNC_ONCE=1 postgres-backup-offsite
docker logs otabill-postgres-backup-offsite --tail 50
```

Une passe réussie écrit `relu sur le stockage distant : identique` puis
`synchronisation et contrôle local OK`.

Si `BACKUP_REMOTE` est réglé alors que le fichier rclone n'existe pas, le
déploiement continue sans la copie et le dit à la fin : un correctif urgent
doit pouvoir partir. Le rappel hebdomadaire par e-mail prend le relais.

### Chiffrement

Le remote attendu est de type `crypt` : le fournisseur du stockage ne voit ni
le contenu ni le nom des dumps, qui contiennent les clients, les IBAN et les
empreintes des mots de passe. Un remote en clair n'arrête pas la copie, parce
qu'une sauvegarde lisible vaut mieux qu'aucune, mais il est écrit dans les
journaux (`ATTENTION : … pas « crypt »`), affiché dans l'administration et
rappelé par e-mail chaque semaine.

Avec un remote chiffré, rclone ne peut pas comparer d'empreinte pendant la
copie. Le script relit donc le dernier dump après chaque passe
(`rclone cryptcheck`) : un fichier absent ou différent fait échouer la passe,
qui n'écrit pas son marqueur de réussite.

### Rétention de la copie distante

Après chaque copie réussie, et seulement si le dernier dump local est bien
lisible sur le stockage distant, les dumps que la règle ne retient plus sont
supprimés :

| Règle | Variable | Défaut |
|---|---|---|
| Tous les dumps des derniers jours | `OFFSITE_KEEP_ALL_DAYS` | 7 |
| Le dernier dump de chaque jour | `OFFSITE_KEEP_DAILY_DAYS` | 90 |
| Le dernier dump de chaque mois | `OFFSITE_KEEP_MONTHLY_MONTHS` | 12 |

La date vient du nom du fichier (`otabill-AAAAMMJJTHHMMSSZ.dump`). Le dump le
plus récent est toujours gardé, un fichier d'un autre nom n'est jamais touché,
et une règle invalide ne supprime rien. Les règles sont dans
`scripts/select-expired-backups.sh`, essayées par
`scripts/test-backup-retention.sh`.

`OFFSITE_PRUNE=0` laisse la rétention au stockage. C'est le bon réglage quand
la clé d'accès n'a pas le droit de supprimer et que le stockage garde les
versions : une clé volée sur le serveur ne peut alors pas effacer les copies.
La durée de conservation se règle dans ce cas chez le fournisseur.

La durée de conservation des copies doit figurer dans la politique de
confidentialité : une donnée supprimée dans OtaBill reste dans les sauvegardes
jusqu'à leur expiration (douze mois avec les valeurs par défaut).

## 3. Essai de restauration

`postgres-restore-check` restaure immédiatement puis chaque semaine le dernier
dump dans `otabill_restore_check`. Le script refuse tout nom ne finissant pas
par `_restore_check` ou `_restore_test`, refuse `PGDATABASE`, vérifie le
checksum, restaure avec `--exit-on-error`, contrôle l'historique Prisma et une
lecture de `User`, puis détruit la base jetable.

```bash
docker logs otabill-postgres-restore-check --tail 100
docker inspect --format '{{.State.Health.Status}}' otabill-postgres-restore-check
docker compose --profile backup-validation run --rm --no-deps \
  -e RESTORE_CHECK_ONCE=1 postgres-restore-check
```

Variables : `RESTORE_CHECK_INTERVAL_SECONDS` (sept jours),
`RESTORE_HEALTHCHECK_URL`, `RESTORE_DATABASE`, et `RESTORE_CHECK_ENABLED=0`
pour ne pas démarrer le service (serveur trop juste en mémoire : il en prend
jusqu'à 768 Mo pendant l'essai). Cet essai ne remplace pas un test applicatif
sur une restauration isolée.

## Alertes et état dans l'administration

Chaque service écrit la date de sa dernière réussite dans le volume
`backup_status`, monté en lecture seule dans le backend (`/backup-status`). Le
volume des dumps, lui, n'est jamais monté dans le backend.

- **Administration** : la carte « Sauvegardes et stockage » affiche les trois
  contrôles, l'ancienneté de leur dernière réussite et si la copie hors site
  est chiffrée (`GET /api/admin/system`).
- **E-mail** : le backend contrôle les marqueurs toutes les heures
  (`backend/src/services/backupWatch.ts`). Un retard constaté pendant deux
  heures part aux administrateurs actifs, puis chaque jour tant qu'il dure. Un
  message annonce le retour à la normale.
- **Copie hors site jamais configurée, ou en clair** : rappel chaque semaine.
  `BACKUP_OFFSITE_EXPECTED=0` le coupe, pour une installation qui assume de ne
  pas en avoir.

Ces e-mails partent du serveur lui-même : si le VPS est éteint, rien ne part.
Un dead-man switch externe (`BACKUP_HEALTHCHECK_URL`, `OFFSITE_HEALTHCHECK_URL`,
`RESTORE_HEALTHCHECK_URL`) reste le seul signal qui survit à une panne
complète.

## Preuve en intégration continue

`scripts/check-backup-chain.sh` rejoue la chaîne à chaque passage de la CI,
avec les services et les images de `docker-compose.yml` : dump, copie vers un
remote `crypt` (un dossier local, rien ne sort de la machine), contrôle que ni
les noms ni le contenu ne sont lisibles, purge d'un dump périmé, essai de
restauration, restauration depuis la seule copie distante avec recherche d'une
ligne témoin, et détection d'un dump abîmé sur le stockage. Il ne prouve pas
que le stockage réel de production est configuré : ça, seuls la carte de
l'administration et un essai de restauration le montrent.

## Restauration de production

Ne jamais restaurer directement par-dessus la base active. Procédure :

1. déclarer l'incident, arrêter les écritures et conserver l'ancienne base ;
2. récupérer le dump choisi et vérifier son checksum (ci-dessous si le serveur
   est perdu) ;
3. restaurer dans une nouvelle base portant un nom explicite ;
4. exécuter les contrôles Prisma, `storage:verify-attachments` et les smoke tests
   authentification, tenant, devis, facture, PDF et email sans envoi réel ;
5. basculer `DATABASE_URL`, redémarrer dans l'ordre documenté et surveiller ;
6. ne supprimer aucune ancienne base avant validation métier et expiration de
   la fenêtre de rollback.

Depuis la copie hors site, sur une machine neuve qui n'a que Docker, le fichier
`rclone.conf` recréé avec les deux mots de passe, et le nom du dump voulu :

```bash
mkdir restauration
docker run --rm \
  -v /etc/otabill/rclone.conf:/config/rclone/rclone.conf:ro \
  -v "$PWD/restauration:/restauration" \
  rclone/rclone:1.70.3 copy encrypted: /restauration \
  --include 'otabill-20261215T*'
cd restauration && sha256sum -c otabill-20261215T020000Z.dump.sha256
```

Lister ce que contient le stockage : `rclone lsf encrypted:` avec les mêmes
montages.

Les dumps contiennent clients, documents, IBAN, hashes de mots de passe et,
tant que PostgreSQL reste le backend actif, les pièces jointes/PDF. Le
stockage, ses identifiants, sa région et sa durée de conservation doivent être
inclus dans la politique de confidentialité et le registre des sous-traitants
([privacy-subprocessors.md](privacy-subprocessors.md)).

## Signoff opérateur

À chaque déploiement, consigner : date/nom/SHA-256 du dernier dump local, objet
hors site correspondant, âge des trois contrôles lu dans l'administration,
résultat du dernier essai de restauration, RPO constaté et personne ayant
vérifié. Sans objet distant lisible et restauration réussie, TECH-021 reste
ouvert même si les scripts existent.
