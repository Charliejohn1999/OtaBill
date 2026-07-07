# Sauvegardes PostgreSQL

## Ce qui tourne

Le service `postgres-backup` de `docker-compose.yml` exécute `scripts/backup-postgres.sh` :
un `pg_dump -Fc` toutes les 24 h (configurable via `BACKUP_INTERVAL_SECONDS`) vers le volume
`postgres_backups`, avec rotation sur les 14 derniers dumps (`BACKUP_KEEP`).

Vérifier l'état :

```bash
docker logs otabill-postgres-backup --tail 20
docker run --rm -v otabill_postgres_backups:/backups alpine ls -lh /backups
```

## Restaurer

```bash
# 1. Copier le dump hors du volume
docker run --rm -v otabill_postgres_backups:/backups -v "$PWD":/out alpine \
  cp /backups/otabill-YYYYMMDDTHHMMSSZ.dump /out/

# 2. Restaurer dans la base (⚠️ --clean écrase les objets existants)
docker exec -i otabill-postgres pg_restore \
  -U "${POSTGRES_USER:-otabill}" -d "${POSTGRES_DB:-otabill}" \
  --clean --if-exists --no-owner < otabill-YYYYMMDDTHHMMSSZ.dump
```

## Rituel obligatoire

- **Test de restauration mensuel** : restaurer le dernier dump dans une base jetable
  (`createdb otabill_restore_test` puis `pg_restore -d otabill_restore_test`) et vérifier
  `SELECT count(*) FROM "User";`. Un backup jamais restauré n'est pas un backup.
- **Copie hors site** : les dumps vivent sur le même hôte que la base — ils ne protègent
  pas d'une perte du serveur. Mettre en place une synchronisation quotidienne du volume
  vers un stockage objet externe (ex. `rclone sync /backups remote:otabill-backups`,
  bucket chiffré, autre fournisseur que l'hébergeur du serveur).
- Les dumps contiennent des données personnelles (clients, IBAN) : le stockage hors site
  doit être chiffré et couvert par la politique de confidentialité.
