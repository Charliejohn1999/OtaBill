# Production validation checklist

Use this checklist before calling an OtaBill staging or production deployment ready. It complements [Prisma production runbook](prisma-production.md); it does not replace the database-specific migration checks.

## 1. Deployment identity

Record the exact deployed version before testing:

- Git commit SHA deployed:
- Environment: staging / production
- Frontend URL:
- API URL:
- Deployment date/time:
- Person validating:

Do not validate an unknown image. The application image, frontend bundle, backend image, `pdf-service` image, and Prisma migrations must come from the same reviewed commit.

## 2. Required environment

On the backend runtime, confirm:

- `NODE_ENV=production`
- `DATABASE_URL` points to the intended PostgreSQL database
- `REGISTRATION_MODE=closed` tant que l'inscription publique n'est pas
  explicitement lancée ; les sessions sont des jetons opaques hashés en base et
  n'utilisent aucun secret JWT.
- `CORS_ORIGIN` is set explicitly, is not `*`, and exactly matches the browser origin that will call the API
- `PDF_SERVICE_URL` points to the reachable WeasyPrint service
- `OLLAMA_BASE_URL` and `OLLAMA_MODEL` are correct if AI drafting is enabled
- `ATTACHMENT_STORAGE_BACKEND=postgres` jusqu'à ce qu'un adaptateur et une
  migration R2 aient été réellement validés ; les quatre quotas attachment sont
  définis selon la capacité du VPS ;
- TLS is enabled on the public frontend/API entrypoints
- `OTABILL_IMAGE_TAG` correspond au commit revu et apparaît dans `/health`
  appelé depuis le VPS (`curl http://127.0.0.1:${BACKEND_PORT:-3001}/health` ;
  la version n'est plus publiée sur le domaine public) et dans les événements
  Sentry ; aucune image `latest` n'est utilisée ;
- `node scripts/check-compose-environment.mjs` et `docker compose config
  --quiet` réussissent avec l'environnement de production ;

Optional but recommended for production tuning:

- `PDF_SERVICE_TIMEOUT_MS`
- `PDF_RATE_LIMIT_MAX`
- `PDF_RATE_LIMIT_WINDOW_MS`
- `PDF_PREVIEW_CACHE_MAX_ENTRIES`, `PDF_PREVIEW_CACHE_MAX_BYTES` et
  `PDF_PREVIEW_CACHE_TTL_MS`
- `PDF_MAX_CONCURRENCY` sur le service Python, dimensionné selon la RAM/CPU VPS
- `AI_TIMEOUT_MS`, `AI_MAX_OUTPUT_TOKENS` et `AI_RATE_LIMIT_MAX` ; confirmer que
  `OLLAMA_BASE_URL` reste local ou que le fournisseur distant a été approuvé

## 3. Cookie and domain topology

OtaBill browser authentication uses the `otabill_session` httpOnly cookie. The current cookie policy is `SameSite=Lax`, with `Secure` automatically added in production.

State-changing API requests with an `Origin` header are rejected unless the origin matches `CORS_ORIGIN` or the proxied same-origin host. This is a server-side defense in depth for browser requests; it does not replace a full CSRF token strategy if the cookie policy later changes to `SameSite=None`.

Supported default topologies:

- frontend and API served from the same origin, with `/api` proxied to the backend;
- frontend and API on different subdomains of the same site, with exact `CORS_ORIGIN` and `credentials: include` requests.

Do not ship a cross-site topology blindly. If the frontend and API are on unrelated sites and the browser requires `SameSite=None` for cookies to work, add and validate an explicit request-bound CSRF token for state-changing requests before production.

Validation steps:

- login response sets `otabill_session` with `HttpOnly`, `SameSite=Lax`, and `Secure` in production;
- authenticated API calls include the cookie without using an `Authorization: Bearer` header;
- state-changing API calls from the expected frontend origin succeed;
- state-changing API calls with an unexpected `Origin` header are rejected;
- refresh keeps the session through `/api/auth/me`;
- logout clears the cookie;
- une inscription fermée échoue avec `REGISTRATION_CLOSED`, par mot de passe et
  pour une nouvelle identité Google ; une identité Google existante fonctionne ;
- si l'inscription est ouverte, un nouveau compte ne reçoit aucune session
  avant d'avoir consommé son lien de vérification ;
- un renvoi de vérification répond uniformément sans révéler l'existence du
  compte ;
- avant le premier déploiement de cette règle, la requête d'inventaire des
  comptes non vérifiés de
  [Authentification et isolation](authentication-and-tenancy.md) a été revue et
  chaque compte légitime dispose d'un parcours de vérification ;
- les réponses `/api/*`, y compris publiques, portent `Cache-Control: private,
  no-store` et `X-Content-Type-Options: nosniff` ;
- browser storage ne recrée ni `otabill_token`, ni `otabill_user`, ni
  `otabill_document_settings`; les coordonnées bancaires et le profil restent
  uniquement en mémoire après leur chargement API.

## 4. Database validation

Follow [Prisma production runbook](prisma-production.md) for the actual database state.

Minimum signoff:

- database backup exists and has been verified;
- `backend/prisma/migrations/` comes from the deployed commit;
- `npx prisma migrate status` has been reviewed;
- `npx prisma migrate deploy` has succeeded, or the documented existing-database strategy has been completed;
- no drift, failed migration, or unexpected table history remains unresolved.
- `npm run storage:backfill-attachments` puis
  `npm run storage:verify-attachments` ont réussi après la migration des
  métadonnées de pièces jointes ;

## 4 bis. Storage and backups

Follow [private storage policy](storage.md) and [backup runbook](backups.md).

- un fichier avec MIME usurpé est refusé et un upload valide expose un SHA-256
  sans exposer sa `storageKey` ;
- deux uploads concurrents ne dépassent pas le quota du tenant ;
- la carte « Sauvegardes et stockage » de l'administration affiche « À jour »
  sur ses trois lignes, et « Chiffrée avant l'envoi » sur la copie hors site ;
- le dernier dump local possède un checksum valide et a moins de 26 heures ;
- l'objet hors site correspondant est lisible depuis un compte/fournisseur
  distinct, son nom et son contenu y sont illisibles, et les deux mots de passe
  du remote chiffré sont gardés hors du serveur ;
- le dernier restore automatisé a moins de huit jours et sa base jetable a été
  supprimée ;
- la date, le hash, le RPO et le résultat du restore sont consignés dans le
  signoff de déploiement.

## 4 ter. Tenant et rétention

- l'offre déployée est annoncée comme solo ; aucun écran ne promet membres,
  rôles d'organisation ou transfert de propriété ;
- la migration restrictive `20260713010000_restrict_document_tenant_deletion`
  est appliquée ; une suppression de tenant avec devis/facture échoue ;
- aucune commande d'exploitation ne fait `User.delete` ou cascade l'historique ;
- la clôture suit [le runbook tenant/rétention](tenant-v1-and-retention.md),
  avec suspension, inventaire, export et traitement légal par catégorie.

## 5. Browser smoke test

La CI doit d'abord avoir passé le job `Critical Playwright flows` décrit dans
[Tests E2E critiques](testing-e2e.md). Le smoke staging ci-dessous complète ce
gate automatisé avec le DNS, TLS, provider email et stockage réels ; il ne le
remplace pas.

Validate these flows in a real browser against the deployed frontend:

- register a new account, if registration is enabled;
- login;
- refresh the page and remain authenticated;
- logout and confirm protected pages/API calls are rejected;
- create a client;
- create a quote with at least two lines;
- edit the quote and confirm server-side totals are correct;
- convert an accepted quote into an invoice;
- update invoice status;
- generate/download a PDF for a saved quote;
- generate/download a PDF for a saved invoice;
- open the live PDF preview;
- avec plus de 50 documents, charger la page suivante et ouvrir directement
  par URL un document absent de la première page ;
- modifier rapidement un brouillon, attendre l'autosave et vérifier que l'état
  passe de « modifications » à « enregistré » ; simuler un `409` et vérifier
  que l'erreur et le bouton réessayer restent visibles ;
- si Otarie conversationnelle est activée (`ANTHROPIC_API_KEY`), dérouler les
  vérifications de `docs/ai-safety.md` (revue fournisseur faite, réponses sur
  les retards, carte de devis sans création, isolation entre deux comptes) ;
- si seul le générateur de brief est actif, générer un brouillon dans la devise
  du compte, vérifier le refus d'une autre devise et d'un champ `action`
  supplémentaire ;
- confirmer que `/api/tools` répond 404 et qu'ouvrir un brouillon ne le marque
  pas utilisé avant la sauvegarde réelle du devis ;
- confirm errors shown to the user are understandable when the backend or PDF service is unavailable.

For multi-tenant safety, repeat at least one read/write check with two different users and confirm user A cannot see or modify user B's clients, quotes, invoices, document settings, or AI drafts.

## 6. PDF-specific validation

The active PDF path is WeasyPrint for the `default` theme. Live preview and final PDFs must both go through Fastify and `pdf-service`. See [ADR 002](decisions/002-pdf-rendering-strategy.md).

Validate:

- saved quote PDF renders via the backend/pdf-service path;
- saved invoice PDF renders via the backend/pdf-service path;
- saved credit note PDF renders and does not include a QR payment section;
- live preview quote uses the same layout/rules as the saved quote PDF;
- live preview invoice uses the same layout/rules as the saved invoice PDF;
- document settings propagate to the PDF: logo, document title, emitter/client/payment sections, column number, footer, RIB, VAT mention, CGV/mediator mentions;
- Swiss invoice QR appears only when the invoice has a valid Swiss payment payload and creditor data;
- PDF failures return a controlled user-facing error instead of breaking login or the main API;
- PDF latency is acceptable under the configured timeout and rate limit.

## 7. Observability and failure checks

During validation, intentionally trigger at least one harmless API error and confirm:

- response includes `X-Request-Id`;
- 5xx JSON responses include a `requestId`;
- backend logs include the same request id;
- logs do not expose cookies, `Authorization` headers, or passwords.

Also confirm service health checks and restart behavior for:

- frontend;
- backend;
- PostgreSQL;
- `pdf-service`;
- Ollama, if enabled.

Puis suivre [le runbook observabilité](observability.md) :

- `/health` reste vert pendant une panne simulée du PDF mais `/ready` devient
  rouge, puis redevient vert à la reprise ;
- `/ready` appelé depuis le VPS (`make status`) annonce exactement le nombre de
  migrations du commit ; depuis le domaine public il ne renvoie que son statut ;
- `/metrics` n'est pas exposé par le domaine public et ses labels ne contiennent
  ni ID, URL concrète, email, IP, query ni token ;
- les dashboards/alertes 5xx, PDF, disque et backup ont un propriétaire ;
- un événement Sentry de test ne contient ni URL `/p/:token`, corps, cookie,
  query string ni header d'authentification.

## 8. Rollback readiness

Before production cutover, confirm:

- previous deployable image/commit is known;
- database backup restore path is known;
- rollback owner is identified;
- migration rollback expectations are explicit. Prisma migrations are forward-only by default, so database rollback may require restoring the verified backup.
- `make rollback` a été essayé une fois (puis `make update` pour revenir), et
  `.deploy/history` liste au moins deux versions ;
- aucune procédure n'utilise `down -v`, `migrate reset`, `db push` ou seed en
  production ; voir [déploiement et rollback](deployment.md).

## 9. Proxy et navigateur

Suivre [la checklist Nginx/Cloudflare](security-headers-cloudflare.md) : Full
(strict), HTTPS, ports internes fermés, bypass cache documents/API, CSP/HSTS et
Permissions-Policy observés depuis Internet. Exécuter localement
`sh scripts/check-nginx-security.sh` contre l'image du commit.

## Signoff

Production readiness should not be marked complete until every required item above has an owner and result.

| Area | Result | Notes |
|---|---|---|
| Deployment identity |  |  |
| Environment |  |  |
| Cookie/domain topology |  |  |
| Database/Prisma |  |  |
| Browser smoke test |  |  |
| Multi-tenant check |  |  |
| PDF validation |  |  |
| AI validation |  |  |
| Observability |  |  |
| Rollback |  |  |
