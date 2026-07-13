# Prisma production runbook

This project uses Prisma migrations as the source of truth for database schema changes. Production must never be changed with `prisma db push`.

## Preflight

Before any production migration:

1. Take a verified database backup.
2. Confirm the application image and the migration files come from the same commit.
3. Set `DATABASE_URL` to the target database.
4. From `backend/`, run:

```bash
npx prisma migrate status
```

Do not continue if Prisma reports a failed migration, drift, or an unexpected database state.

## Empty production database

For a brand-new database with no application tables:

```bash
cd backend
npx prisma migrate deploy
```

This path is validated in CI against PostgreSQL 16.

## Existing database with `_prisma_migrations`

If the database already has a valid `_prisma_migrations` table:

```bash
cd backend
npx prisma migrate status
npx prisma migrate deploy
```

Investigate before deploying if the status output shows failed migrations or migrations that are present in the database but missing locally.

## Existing database without `_prisma_migrations`

This is the risky case. It means tables already exist, but Prisma has no migration history for them. Do not run `migrate deploy` directly: Prisma will try to replay historical migrations and can fail on objects that already exist.

Use one of these two strategies.

### Preferred: rebuild a clean database

1. Create a new empty PostgreSQL database.
2. Run `npx prisma migrate deploy` against it.
3. Import data from the old database using an explicit, reviewed data migration process.
4. Point the application to the new database only after validation.

### Acceptable only after schema audit: mark history as applied

Use this only if the existing schema has been manually verified to match the schema produced by the current migrations.

```bash
cd backend
for migration in prisma/migrations/*; do
  npx prisma migrate resolve --applied "$(basename "$migration")"
done
npx prisma migrate status
npx prisma migrate deploy
```

If any `resolve` command fails, stop and investigate. Do not partially mark history and continue.

## After deployment

Validate the critical flows before considering the deployment complete:

- login, refresh, and logout
- client creation
- quote creation
- invoice conversion
- PDF preview and PDF download
- AI draft generation, if enabled

## Notes

The duplicate baseline migration `20260616000000_init` was removed because it recreated tables already produced by the existing migration history and caused fresh deployments to fail with `P3018 / 42P07` (`relation "User" already exists`).

The historical copy under `backend/backend/prisma/` was also removed: only
`backend/prisma/migrations/` is canonical. Migration
`20260713010000_restrict_document_tenant_deletion` changes only the two foreign
keys from `User` to `Devis`/`Facture` from cascade to restrict; it deletes no
row. After deployment, verify a dry-run account closure according to
[tenant V1 and retention](tenant-v1-and-retention.md).
