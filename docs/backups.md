# Sauvegarde et restauration PostgreSQL

Les trois niveaux sont distincts : dump local, réplication hors site et preuve
de restauration. Un service en état `healthy` n'est pas une preuve suffisante
si le remote, les alertes et un restore récent n'ont pas été vérifiés.

## 1. Dump local atomique

`postgres-backup` exécute immédiatement puis toutes les 24 heures :

1. `pg_dump -Fc` vers un fichier `.partial` ;
2. validation de l'archive par `pg_restore --list` ;
3. SHA-256 et permissions `0600` ;
4. renommage atomique du dump et du checksum ;
5. mise à jour du marqueur de fraîcheur et rotation des 14 dumps locaux.

Variables : `BACKUP_INTERVAL_SECONDS`, `BACKUP_KEEP` et, pour un dead-man
switch externe, `BACKUP_HEALTHCHECK_URL`. Le healthcheck Compose échoue si le
dernier succès local dépasse 25 heures.

Contrôles :

```bash
docker logs otabill-postgres-backup --tail 50
docker inspect --format '{{.State.Health.Status}}' otabill-postgres-backup
docker compose run --rm -e BACKUP_ONCE=1 postgres-backup
```

Le volume local protège d'une erreur logique, pas d'une perte du VPS.

## 2. Copie hors site immuable

Le profil `offsite-backup` utilise l'image rclone épinglée et
`scripts/sync-backups-offsite.sh`. Il contrôle d'abord les SHA-256 locaux puis
copie sans `sync` ni suppression, avec `--immutable`. Le remote doit être privé
et idéalement un remote rclone `crypt` reposant sur un compte ou fournisseur
distinct du VPS.

Créer `/etc/otabill/rclone.conf` hors du dépôt, permissions `0600`, puis définir :

```dotenv
RCLONE_CONFIG_FILE=/etc/otabill/rclone.conf
BACKUP_REMOTE=encrypted:otabill-production
OFFSITE_SYNC_INTERVAL_SECONDS=3600
OFFSITE_HEALTHCHECK_URL=https://monitoring.example/ping/secret
```

Activer et vérifier :

```bash
docker compose --profile offsite-backup up -d postgres-backup-offsite
docker logs otabill-postgres-backup-offsite --tail 50
docker inspect --format '{{.State.Health.Status}}' otabill-postgres-backup-offsite
docker compose --profile offsite-backup run --rm \
  -e OFFSITE_SYNC_ONCE=1 postgres-backup-offsite
```

Configurer côté bucket une rétention multi-horizon (au minimum 30 quotidiennes
et 12 mensuelles), versioning/object lock si disponible, chiffrement et alerte
de quota. `rclone copy` ne supprime jamais les versions distantes.

## 3. Restauration automatisée

Le profil `backup-validation` restaure immédiatement puis chaque semaine le
dernier dump dans `otabill_restore_check`. Le script refuse tout nom ne finissant
pas par `_restore_check` ou `_restore_test`, refuse `PGDATABASE`, vérifie le
checksum, restaure avec `--exit-on-error`, contrôle l'historique Prisma et une
lecture de `User`, puis détruit la base jetable.

```bash
docker compose --profile backup-validation up -d postgres-restore-check
docker logs otabill-postgres-restore-check --tail 100
docker inspect --format '{{.State.Health.Status}}' otabill-postgres-restore-check
docker compose --profile backup-validation run --rm \
  -e RESTORE_CHECK_ONCE=1 postgres-restore-check
```

Variables : `RESTORE_CHECK_INTERVAL_SECONDS` (défaut sept jours),
`RESTORE_HEALTHCHECK_URL` et `RESTORE_DATABASE`. Le healthcheck devient rouge
après huit jours sans succès. Le smoke SQL ne remplace pas un test applicatif
mensuel sur une restauration isolée.

## Restauration de production

Ne jamais restaurer directement par-dessus la base active. Procédure :

1. déclarer l'incident, arrêter les écritures et conserver l'ancienne base ;
2. télécharger la version hors site choisie et vérifier son checksum ;
3. restaurer dans une nouvelle base portant un nom explicite ;
4. exécuter les contrôles Prisma, `storage:verify-attachments` et les smoke tests
   authentification, tenant, devis, facture, PDF et email sans envoi réel ;
5. basculer `DATABASE_URL`, redémarrer dans l'ordre documenté et surveiller ;
6. ne supprimer aucune ancienne base avant validation métier et expiration de
   la fenêtre de rollback.

Les dumps contiennent clients, documents, IBAN, hashes de mots de passe et,
tant que PostgreSQL reste le backend actif, les pièces jointes/PDF. Le remote,
ses credentials, sa région et sa durée de conservation doivent être inclus dans
la politique de confidentialité et le registre des sous-traitants.

## Signoff opérateur

À chaque déploiement, consigner : date/nom/SHA-256 du dernier dump local, objet
hors site correspondant, âge des marqueurs local/offsite/restore, résultat du
dernier test, RPO constaté et personne ayant vérifié. Sans objet distant lisible
et restauration réussie, TECH-021 reste ouvert même si les scripts existent.
