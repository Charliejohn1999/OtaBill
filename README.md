# OtaBill

## Local Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- API via frontend host: http://localhost:8080/api
- API direct backend: http://localhost:3001/api
- Ollama direct: http://localhost:11434
- Healthcheck: http://localhost:8080/health

The Fastify API authenticates browser sessions with the `otabill_session` httpOnly cookie. PostgreSQL stores the application data, and local Docker runs the frontend, backend, database, Ollama, and PDF service together.

## Database backups

PostgreSQL holds all business data (invoices, quotes, clients), so backups are required before production. Use `scripts/backup-db.sh` (timestamped `pg_dump` with retention) and `scripts/restore-db.sh`, schedule a daily cron, and copy the dumps offsite. A managed database with automatic backups is a valid alternative. See [docs/backups.md](docs/backups.md).

## Production database migrations

Prisma migrations are the source of truth for production schema changes. Read [docs/prisma-production.md](docs/prisma-production.md) before running migrations on a production or staging database, especially if the database already has tables but no `_prisma_migrations` history.

Before calling a staging or production deploy ready, complete [docs/production-validation.md](docs/production-validation.md). It covers environment variables, cookie/domain topology, Prisma signoff, browser smoke tests, PDF validation, observability, and rollback readiness.

## PDF rendering

OtaBill currently has a transitional PDF architecture: the `default` theme is rendered server-side through Fastify and `pdf-service/` with WeasyPrint, while the legacy `epure` theme is still rendered client-side with jsPDF for compatibility. New PDF behavior should target the WeasyPrint path first. Read [docs/decisions/002-pdf-rendering-strategy.md](docs/decisions/002-pdf-rendering-strategy.md) before changing PDF rendering or routing.

## Ollama + Hermes 3

The AI assistant uses the backend endpoint `POST /api/ai/draft-devis`, which calls the registered `draft_devis` tool. The tool asks Ollama/Hermes 3 for JSON only, validates the JSON with Zod, and returns a draft to the frontend. It never creates a quote in the database.

Environment variables:

```bash
OLLAMA_BASE_URL=http://ollama:11434
OLLAMA_MODEL=hermes3
```

After the containers are running, pull the model once:

```bash
docker exec -it otabill-ollama ollama pull hermes3
```

On CPU-only machines, the first response can be slow while the model loads, and each generation may take several seconds or more depending on RAM and processor speed.
