# Audit des dépendances et exceptions

La CI bloque toute vulnérabilité connue dans les dépendances :

| Job | Contrôle | Seuil |
|---|---|---|
| Frontend | `node scripts/npm-audit-gate.mjs --level high --exceptions npm-audit-exceptions.json` | haute et plus |
| Backend | `node ../scripts/npm-audit-gate.mjs --level moderate --exceptions npm-audit-exceptions.json` | modérée et plus |
| PDF | `sh ../scripts/pip-audit-gate.sh requirements.txt pip-audit-exceptions.txt` | toute vulnérabilité |

Le gate npm applique le même seuil que `npm audit --audit-level=<niveau>`, mais
accepte des exceptions ciblées. Pour le lancer en local :

```bash
node scripts/npm-audit-gate.mjs --level high --exceptions npm-audit-exceptions.json
cd backend
node ../scripts/npm-audit-gate.mjs --level moderate --exceptions npm-audit-exceptions.json
```

Le gate pip suit les mêmes règles ; ses exceptions sont dans
`pdf-service/pip-audit-exceptions.txt`.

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

### GHSA-ggr8-5vv4-36mx — deepmerge-ts (haute), jusqu'au 2027-01-31

- **Chemin** : `prisma@6.19.3 > @prisma/config@6.19.3 > deepmerge-ts@7.1.5`.
  `@prisma/config` épingle exactement `deepmerge-ts` 7.1.5.
- **Vulnérabilité** : épuisement de pile lors de la fusion d'objets contenant
  des références circulaires (déni de service du processus appelant).
- **Usage réel** : `deepmerge` n'est appelé que par le chargeur de
  configuration de la CLI Prisma (`prisma generate`, `prisma migrate deploy`),
  sur la configuration versionnée du dépôt. `@prisma/client` ne le charge pas
  et l'API ne l'importe jamais. Aucune donnée venant du réseau n'y parvient.
- **Pourquoi pas de correctif** : réévalué le 2027-01-01. La branche 6 de Prisma
  reste à `deepmerge-ts` 7.1.5 (6.19.3). La 7.10.1 embarque la 8.0.2, mais c'est
  une montée de version majeure de l'ORM et de la CLI de migration : elle se fait
  dans un chantier dédié, pas dans une mise à jour de sécurité.
- **Pourquoi pas d'override** : forcer `deepmerge-ts` 8 changerait de version
  majeure une dépendance épinglée de la CLI qui exécute les migrations de
  production, sans validation par Prisma.
- **Retrait** : passer `prisma` et `@prisma/client` ensemble en 7.10.1 ou plus,
  exécuter les migrations et tests d'intégration, puis supprimer l'entrée de
  `backend/npm-audit-exceptions.json`.

### GHSA-rr9w-vmjp-9cg9 — Pillow (CVE-2026-137940), jusqu'au 2027-01-31

- **Chemin** : dépendance transitive de `weasyprint` dans `pdf-service`.
- **Vulnérabilité** : une division ou un modulo `ImageMath` par `-1` sur une image
  en mode `I` arrête le processus (déni de service).
- **Usage réel** : ni `pdf-service`, ni WeasyPrint, ni `qrcode` n'appellent
  `ImageMath`. Dans Pillow même, la 12.3.0 ne s'en sert que pour écrire des GIF
  animés, sans division ni modulo, et la 13.0.0 ne s'en sert plus.
- **Pourquoi pas de correctif** : aucune version corrigée n'est publiée (dernière
  version : 13.0.0, touchée).
- **Retrait** : dès qu'une version corrigée paraît, reconstruire l'image et
  supprimer la ligne de `pdf-service/pip-audit-exceptions.txt`.
