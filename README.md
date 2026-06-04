# OtaBill

## Local Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- API via frontend host: http://localhost:8080/api
- API direct backend: http://localhost:3001/api
- Healthcheck: http://localhost:8080/health

The React frontend still uses `localStorage` in Phase 1. The Fastify API and PostgreSQL database run independently and are ready for the next migration phase.
