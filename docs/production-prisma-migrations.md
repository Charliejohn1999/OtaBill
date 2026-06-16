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
3. Marquer la migration initiale comme déjà appliquée :

```bash
cd backend
npx prisma migrate resolve --applied 20260616000000_init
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
