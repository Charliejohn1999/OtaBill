# Baseline Prisma en production

Ce projet utilise Prisma avec PostgreSQL. Le dossier `backend/prisma/migrations/` doit rester versionné : c'est lui que `prisma migrate deploy` applique au démarrage ou pendant un déploiement.

## Nouvelle base vide

Sur une base PostgreSQL vide, la migration initiale peut être appliquée normalement :

```bash
cd backend
npx prisma migrate deploy
```

## Base existante déjà alimentée

Si une base contient déjà les tables OtaBill mais pas l'historique Prisma (`_prisma_migrations`), ne lance pas directement `migrate deploy` : la migration initiale essayerait de recréer des tables déjà présentes.

Procédure recommandée :

1. Faire un backup PostgreSQL complet.
2. Vérifier que le schéma réel correspond à `backend/prisma/schema.prisma`.
3. Identifier précisément la baseline déjà présente. La migration initiale de
   ce dépôt est `20260604201500_init`; ne jamais marquer une migration appliquée
   sans avoir comparé son SQL au schéma réel :

```bash
cd backend
npx prisma migrate resolve --applied 20260604201500_init
```

4. Déployer ensuite normalement :

```bash
npx prisma migrate deploy
```

## Interdits en production

- Ne pas utiliser `prisma migrate reset`.
- Ne pas utiliser `prisma db push` pour faire évoluer une base de production.
- Ne pas exécuter le seed automatiquement au démarrage du conteneur.

## Ajout d'une future migration

Pour une modification de schéma :

```bash
cd backend
npx prisma migrate dev --name nom_de_la_migration
```

Relire ensuite le SQL généré avant merge. En production, appliquer uniquement avec `npx prisma migrate deploy`.

## Remédiation 20260712100000 — DocumentEvent, émission et compteurs

La migration historique `20260710190000_document_events` a été rangée par erreur
sous `backend/backend/prisma/migrations/` et n'a donc jamais fait partie de
`prisma migrate deploy`. La migration canonique
`20260712100000_remediation_lot1` répare ce point sans modifier l'ancien fichier :

- `DocumentEvent` est créé avec `IF NOT EXISTS`, afin de supporter une table
  éventuellement créée manuellement ;
- les contraintes et index du journal sont ajoutés de façon idempotente ;
- `DocumentCounter` et les colonnes de réservation d'émission sont purement
  additifs ;
- la garde d'immutabilité est remplacée par une version couvrant les champs de
  contenu récents et les insertions/suppressions de lignes.

### Procédure base existante

```bash
# 1. Sauvegarde complète vérifiée avant toute migration
docker exec otabill-postgres pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -f /tmp/otabill-before-20260712100000.dump

# 2. État avant migration : conserver les sorties dans le journal de déploiement
cd backend
npx prisma migrate status

# 3. Vérifier si la table avait été créée manuellement (les deux résultats sont supportés)
docker exec otabill-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c 'SELECT to_regclass(''public."DocumentEvent"'');'

# 4. Déployer, puis contrôler le drift et les objets critiques
npx prisma migrate deploy
npm run prisma:drift
docker exec otabill-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c 'SELECT to_regclass(''public."DocumentEvent"''), to_regclass(''public."DocumentCounter"'');'
```

Ne pas exécuter manuellement la migration égarée et ne pas utiliser
`migrate resolve` pour la nouvelle migration sauf diagnostic Prisma documenté.

### Rollback

Cette migration est conçue en roll-forward. Si elle échoue avant validation,
arrêter le backend et diagnostiquer `_prisma_migrations`; ne pas supprimer les
tables ou colonnes. Si un retour applicatif est impératif après mise en service,
restaurer le dump préalable dans une base séparée, valider son intégrité, puis
basculer explicitement. Les factures émises avec le nouveau verrou ne doivent
jamais être réécrites par un ancien binaire.

## Remédiation 20260712130000 — devise et contrat PDF v2

Cette migration ajoute `currency` aux devis/factures, la backfill depuis la
devise du propriétaire (repli CH→CHF, autres→EUR), puis pose une contrainte
`CHF|EUR|USD|GBP`. Elle archive aussi les options PDF sans effet dans
`DocumentSettings.legacySettings` avant de supprimer leurs colonnes.

Avant déploiement : backup complet, `prisma migrate status`, puis requêtes de
contrôle du nombre de documents et des devises de profil. Après déploiement :

```bash
cd backend
npx prisma migrate deploy
npm run prisma:drift
psql "$DATABASE_URL" -c 'SELECT "currency", count(*) FROM "Facture" GROUP BY 1;'
psql "$DATABASE_URL" -c 'SELECT count(*) FROM "DocumentSettings" WHERE "legacySettings" IS NOT NULL;'
```

Ne jamais régénérer les artefacts déjà émis : leur PDF reste la preuve figée.
Pour un rollback applicatif, préférer un roll-forward. Si l'ancien binaire doit
absolument être restauré, restaurer le backup dans une base séparée. À défaut,
les colonnes legacy peuvent être recréées depuis les clés de `legacySettings`,
mais cette opération doit être testée hors production avant bascule.
