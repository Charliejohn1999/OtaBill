# Audit des dépendances et exceptions

La CI bloque toute vulnérabilité connue dans les dépendances :

| Job | Contrôle | Seuil |
|---|---|---|
| Frontend | `node scripts/npm-audit-gate.mjs --level high --exceptions npm-audit-exceptions.json` | haute et plus |
| Backend | `node ../scripts/npm-audit-gate.mjs --level moderate --exceptions npm-audit-exceptions.json` | modérée et plus |
| PDF | `pip-audit -r requirements.txt` | toute vulnérabilité |

Le gate applique le même seuil que `npm audit --audit-level=<niveau>`, mais
accepte des exceptions ciblées. Pour le lancer en local :

```bash
node scripts/npm-audit-gate.mjs --level high --exceptions npm-audit-exceptions.json
cd backend
node ../scripts/npm-audit-gate.mjs --level moderate --exceptions npm-audit-exceptions.json
```

## Politique d'exception

Une exception n'est acceptable que si les trois conditions sont réunies :

- aucune version corrigée n'existe sans montée de version majeure, retour en
  arrière de version ou override forcé d'une dépendance transitive ;
- le code vulnérable n'est pas atteignable par une entrée non fiable dans
  OtaBill, et l'analyse est écrite dans l'exception ;
- l'exception vise un seul avis GHSA sur un seul paquet et porte une date
  d'expiration de trois mois au plus.

Une exception expirée fait échouer la CI : il faut réévaluer, pas prolonger par
défaut. Le gate signale aussi une exception devenue inutile, à retirer.

## Dépendance de la CLI Prisma

Le backend impose `effect@3.22.6` à `@prisma/config` pour corriger
GHSA-7589-6fvf-x4pw. Retirer cet override dès que Prisma embarque une
version corrigée et vérifier la génération du client et les migrations.

## Exceptions en cours

### GHSA-ggr8-5vv4-36mx — deepmerge-ts (haute), jusqu'au 2026-12-31

- **Chemin** : `prisma@6.19.3 > @prisma/config@6.19.3 > deepmerge-ts@7.1.5`.
  `@prisma/config` épingle exactement `deepmerge-ts` 7.1.5.
- **Vulnérabilité** : épuisement de pile lors de la fusion d'objets contenant
  des références circulaires (déni de service du processus appelant).
- **Usage réel** : `deepmerge` n'est appelé que par le chargeur de
  configuration de la CLI Prisma (`prisma generate`, `prisma migrate deploy`),
  sur la configuration versionnée du dépôt. `@prisma/client` ne le charge pas
  et l'API ne l'importe jamais. Aucune donnée venant du réseau n'y parvient.
- **Pourquoi pas de correctif** : aucune version stable de Prisma n'embarque
  `deepmerge-ts` 8 (6.19.3 et 7.x épinglent 7.1.5 ; le correctif n'existe que
  dans des préversions de Prisma 8). Le seul correctif proposé par npm est un
  retour à `prisma` 6.12.0, qui imposerait aussi de revenir en arrière sur
  `@prisma/client`.
- **Pourquoi pas d'override** : forcer `deepmerge-ts` 8 changerait de version
  majeure une dépendance épinglée de la CLI qui exécute les migrations de
  production, sans validation par Prisma.
- **Retrait** : dès qu'une version stable de `prisma` dépend de
  `deepmerge-ts` >= 8.0.0, mettre à jour `prisma` et `@prisma/client` ensemble,
  exécuter les migrations et tests d'intégration, puis supprimer l'entrée de
  `backend/npm-audit-exceptions.json`.
