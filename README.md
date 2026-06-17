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

## Production database migrations

Prisma migrations are the source of truth for production schema changes. Read [docs/prisma-production.md](docs/prisma-production.md) before running migrations on a production or staging database, especially if the database already has tables but no `_prisma_migrations` history.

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
