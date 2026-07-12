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

## Remédiations 20260712160000 / 20260712163000 — outbox et liens versionnés

Cette migration est additive : elle complète `EmailMessage`, crée
`PublicDocumentAccess`, migre les liens déjà distribués et pose les unicités
`(userId, idempotencyKey)` et `(provider, providerId)`. Les messages historiques
reçoivent des valeurs `legacy:<id>` uniques ; leur destinataire, sujet, corps,
statut et identifiant provider restent inchangés.

La migration suivante `20260712163000_public_access_pdf_versions` ajoute à
chaque accès le PDF exact, son hash et sa taille. Elle backfill les accès legacy
depuis les artefacts existants et vérifie en base la cohérence
octets/hash/métadonnées. Un lien distribué ne peut donc pas se mettre à servir
une version ultérieure du devis.

Avant déploiement, sauvegarder puis rechercher les doublons historiques de
`providerId` et compter les anciens liens. La migration accepte ces doublons en
attribuant un provider legacy distinct à chaque ligne :

```bash
psql "$DATABASE_URL" -c 'SELECT "providerId", count(*) FROM "EmailMessage" WHERE "providerId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;'
psql "$DATABASE_URL" -c 'SELECT (SELECT count(*) FROM "Devis" WHERE "publicTokenHash" IS NOT NULL) AS devis_links, (SELECT count(*) FROM "Facture" WHERE "publicTokenHash" IS NOT NULL) AS facture_links;'
cd backend
npx prisma migrate deploy
npm run prisma:drift
```

Contrôles post-migration :

```bash
psql "$DATABASE_URL" -c 'SELECT status, count(*) FROM "EmailMessage" GROUP BY 1;'
psql "$DATABASE_URL" -c 'SELECT "docType", count(*) FROM "PublicDocumentAccess" GROUP BY 1;'
psql "$DATABASE_URL" -c 'SELECT count(*) FROM "EmailMessage" WHERE provider IS NULL OR "idempotencyKey" IS NULL OR "payloadHash" IS NULL;'
```

Déployer ensuite le backend et le frontend ensemble : l'API exige désormais le
header `Idempotency-Key` sur les envois documentaires. Conserver
`PUBLIC_LINK_SECRET` durablement ; le remplacer invaliderait la capacité à
reproduire les tokens des retries en cours. Le rollback est roll-forward : ne
pas supprimer la table d'accès ni les colonnes outbox. Un ancien backend peut
lire les anciennes colonnes mais ferait à nouveau tourner les liens ; il ne doit
donc pas être remis en service après activation des nouveaux envois.

## Remédiations 20260712185000 / 20260712190000 — états et commandes financières

La valeur PostgreSQL `ISSUED` est ajoutée dans une migration séparée : PostgreSQL
exige que la transaction créant une valeur d'enum soit validée avant son
utilisation. La migration suivante ajoute les versions optimistes et les clés
d'idempotence de paiement/avoir, puis normalise les lignes historiques sans les
supprimer :

- facture non émise avec un ancien statut de suivi → `DRAFT` ;
- facture émise restée `DRAFT` → `ISSUED` ;
- facture émise avec `paidAt` mais encore `SENT`/`OVERDUE` → `PAID` ;
- paiement et avoir historiques → clés `legacy:*` uniques et hash de reprise ;
- chaque normalisation d'état ou de paiement reçoit un `DocumentEvent` système.

Avant le déploiement, sauvegarder et conserver ces comptages :

```bash
psql "$DATABASE_URL" -c 'SELECT status, ("issuedAt" IS NOT NULL) AS issued, count(*) FROM "Facture" GROUP BY 1,2 ORDER BY 1,2;'
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"Facture\" WHERE \"paidAt\" IS NOT NULL AND status <> 'PAID';"
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"Facture\" WHERE kind = 'CREDIT_NOTE';"
cd backend
npx prisma migrate status
npx prisma migrate deploy
npm run prisma:drift
```

Contrôles post-migration :

```bash
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"Facture\" WHERE (\"issuedAt\" IS NULL AND status <> 'DRAFT') OR (\"issuedAt\" IS NOT NULL AND status = 'DRAFT');"
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"Facture\" WHERE status = 'PAID' AND (\"paidAt\" IS NULL OR NULLIF(BTRIM(\"paymentMethod\"), '') IS NULL OR \"paymentIdempotencyKey\" IS NULL OR \"paymentPayloadHash\" IS NULL);"
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"Facture\" WHERE kind = 'CREDIT_NOTE' AND (\"creditRequestKey\" IS NULL OR \"creditPayloadHash\" IS NULL);"
psql "$DATABASE_URL" -c "SELECT type, count(*) FROM \"DocumentEvent\" WHERE \"dedupeKey\" LIKE 'MIGRATION_%' GROUP BY 1;"
```

Les trois premières requêtes doivent retourner `0`. Déployer backend et
frontend ensemble : l'UI utilise désormais `version` et les endpoints financiers
exigent `Idempotency-Key`. Le rollback est **roll-forward**. Ne pas retirer les
contraintes ni remettre un backend autorisant `PAID` via la route générique ; en
cas d'échec, restaurer le dump préalable dans une base séparée, valider les
comptages et basculer explicitement.
