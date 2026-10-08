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

## Exceptions en cours

### GHSA-vfj7-8cjw-p6xm — braces (haute, frontend), jusqu'au 2026-12-31

- **Chemin** : `tailwindcss@3.4.19 > chokidar@3.6.0 / micromatch@4.0.8 > braces@3.0.3`,
  dépendance de développement uniquement.
- **Vulnérabilité** : épuisement de pile sur des motifs de glob profondément
  imbriqués.
- **Usage réel** : Tailwind développe au build et en mode watch les globs
  `content` de `tailwind.config.js`, versionnés. `braces` n'est importé par
  aucun fichier de `src/` et n'est pas dans le bundle livré au navigateur.
- **Pourquoi pas de correctif** : aucune version corrigée de `braces` n'existe
  (3.0.3 est la dernière) et `tailwindcss` 3.4.19 est la dernière 3.x. Passer à
  Tailwind 4 est une migration majeure hors périmètre.
- **Retrait** : dès qu'une version corrigée de `braces` est atteignable par
  Tailwind 3, ou au passage à Tailwind 4.

L'avis modéré GHSA-rj75-hqrm-r3gf (`postcss-selector-parser` < 7.1.6, même
chaîne Tailwind 3) est sous le seuil frontend et ne demande pas d'exception.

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
