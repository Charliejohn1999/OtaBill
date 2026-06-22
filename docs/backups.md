# Sauvegardes PostgreSQL

OtaBill stocke toutes les données métier (utilisateurs, clients, devis, factures,
pièces jointes) dans PostgreSQL. Une perte de cette base = perte de documents
légalement obligatoires. Les sauvegardes ne sont donc **pas optionnelles** avant
la production.

À l'échelle visée (~100 entreprises, mono-serveur), pas besoin d'infrastructure
lourde : un `pg_dump` quotidien + une copie offsite + un test de restauration
suffisent. Deux scripts sont fournis :

- `scripts/backup-db.sh` — dump horodaté (format custom `-Fc`) + purge de rétention.
- `scripts/restore-db.sh` — restauration depuis un dump (avec confirmation).

## Configuration

Les scripts lisent `.env` à la racine s'il existe. Variables utiles :

| Variable | Défaut | Rôle |
|---|---|---|
| `DATABASE_URL` | — | Si défini, dump/restore direct via `pg_dump`/`pg_restore` (base managée). |
| `POSTGRES_USER` | `otabill` | Mode conteneur Docker. |
| `POSTGRES_DB` | `otabill` | Mode conteneur Docker. |
| `PG_CONTAINER` | `otabill-postgres` | Nom du conteneur PostgreSQL. |
| `BACKUP_DIR` | `./backups` | Destination locale des dumps. |
| `BACKUP_RETENTION_DAYS` | `30` | Au-delà, les dumps locaux sont purgés. |

Le mode est auto-détecté : `DATABASE_URL` présent → connexion directe ; sinon →
`docker exec` sur le conteneur PostgreSQL (déploiement docker compose par défaut).

## Sauvegarde manuelle

```bash
./scripts/backup-db.sh
```

Produit `backups/otabill-AAAAMMJJ-HHMMSS.dump` et purge les dumps trop anciens.
Le script échoue (code ≠ 0) si le conteneur est absent ou si le dump est vide,
ce qui permet à cron d'alerter.

## Planification (cron)

Sur l'hôte qui exécute docker compose, sauvegarde quotidienne à 3h :

```cron
0 3 * * * cd /opt/otabill && ./scripts/backup-db.sh >> /var/log/otabill-backup.log 2>&1
```

Adapter `/opt/otabill` au chemin réel du dépôt.

## Copie offsite (indispensable)

Un dump qui reste sur le même serveur ne protège pas d'une perte du serveur.
Après chaque sauvegarde, copier `BACKUP_DIR` vers un stockage distant. Exemples :

```bash
# Bucket S3 / compatible (aws-cli ou rclone)
aws s3 sync ./backups s3://mon-bucket-otabill/backups --delete

# rclone (Backblaze B2, etc.)
rclone sync ./backups remote:otabill-backups
```

À ajouter à la ligne cron, après le script, ou dans un wrapper. Activer le
chiffrement et le versioning côté stockage si possible.

> Alternative la plus simple pour un dev solo : utiliser une base **managée**
> (Neon, Supabase, RDS…) avec backups automatiques + PITR activés. Dans ce cas,
> ces scripts restent utiles pour des exports manuels ponctuels.

## Restauration

```bash
./scripts/restore-db.sh backups/otabill-20260622-030000.dump
```

La restauration **écrase** la base cible (`--clean --if-exists`) ; le script
demande de taper `restore` pour confirmer.

## Tester la restauration (obligatoire)

> Une sauvegarde non testée n'est pas une sauvegarde.

Au moins une fois avant la mise en production, puis périodiquement :

1. Démarrer une base PostgreSQL jetable (ex. un conteneur `postgres:16` temporaire,
   ou une base de staging).
2. Pointer `DATABASE_URL` (ou `PG_CONTAINER`) vers cette base jetable.
3. Restaurer le dernier dump avec `scripts/restore-db.sh`.
4. Lancer l'app dessus et vérifier que les données clés (utilisateurs, factures)
   sont présentes et cohérentes.
5. Noter la date et le résultat du test (voir checklist `production-validation.md`).

## Référence

- Runbook migrations : `docs/prisma-production.md`
- Checklist de mise en production : `docs/production-validation.md`
