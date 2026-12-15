# Raccourcis d'exploitation du VPS. Le rebuild complet passe toujours par
# scripts/deploy.sh (sauvegarde, migrations, redémarrage, /ready).
# Voir docs/deployment.md. Aucune cible ne supprime de volume.

.DEFAULT_GOAL := help
.PHONY: help deploy update rollback rebuild logs ps status backup restart down env-check service-check

# Charge .env comme le runbook (set -a) : un include Make garderait les
# guillemets des valeurs telles que EMAIL_FROM.
LOAD_ENV := set -a; . ./.env; set +a;
DC := docker compose -f docker-compose.yml

help: ## Liste les commandes
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-10s %s\n", $$1, $$2}'

deploy: env-check ## Rebuild complet et sûr : sauvegarde, migrations, redémarrage, /ready
	@$(LOAD_ENV) sh scripts/deploy.sh

update: env-check ## Récupère la branche courante (fast-forward) puis déploie
	@git diff --quiet && git diff --cached --quiet || { echo "Modifications locales présentes : déploiement refusé." >&2; exit 1; }
	git pull --ff-only
	@$(MAKE) --no-print-directory deploy

rollback: env-check ## Revient à la version précédente sans reconstruire (TO=<tag> pour une version précise)
	@$(LOAD_ENV) TO="$(TO)" FORCE="$(FORCE)" sh scripts/rollback.sh

rebuild: env-check service-check ## Rebuild rapide d'un service sans migration (make rebuild S=frontend)
	@$(LOAD_ENV) sh scripts/check-email-sender.sh && sh scripts/check-ai-provider.sh && $(DC) up -d --build --no-deps $(S)

logs: env-check ## Suit les logs (make logs S=backend, tous si S absent)
	@$(LOAD_ENV) $(DC) logs -f --tail=200 $(S)

ps: env-check ## État des conteneurs
	@$(LOAD_ENV) $(DC) ps

status: env-check ## Readiness du backend (base, migrations, PDF, email)
	@$(LOAD_ENV) curl -fsS "http://127.0.0.1:$${BACKEND_PORT:-3001}/ready" && echo

backup: env-check ## Sauvegarde PostgreSQL immédiate
	@$(LOAD_ENV) $(DC) run --rm -e BACKUP_ONCE=1 postgres-backup

restart: env-check service-check ## Redémarre un service sans rebuild (make restart S=backend)
	@$(LOAD_ENV) $(DC) restart $(S)

down: env-check ## Arrête les conteneurs en conservant les volumes (jamais -v)
	@$(LOAD_ENV) $(DC) --profile '*' down

env-check:
	@test -f .env || { echo "Fichier .env absent : le créer depuis .env.example (voir docs/deployment.md)." >&2; exit 1; }

service-check:
	@test -n "$(S)" || { echo "Préciser le service : S=backend, S=frontend ou S=pdf-service." >&2; exit 1; }
