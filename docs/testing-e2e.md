# Tests E2E critiques

La suite `e2e/critical-flows.spec.js` utilise Playwright 1.60.0, une base
PostgreSQL 16 dédiée et les vrais services backend, frontend et PDF. Elle ne
mocke ni Prisma, ni le rendu WeasyPrint, ni la session opaque. L'email reste
intercepté par le provider de test du backend ; aucune livraison externe n'a
lieu.

## Périmètre couvert

Le scénario séquentiel vérifie les dix parcours exigés par l'audit : client,
devis et autosave, conversion, émission, PDF CHF avec QR, envoi idempotent,
lien public dans un navigateur Chromium, isolation inter-tenant, avoir et
échec QR explicite. Les assertions QR de structure et de non-régression restent
également couvertes au niveau du service Python ; l'E2E prouve le pipeline
complet jusqu'au PDF réel.

`e2e/currency-confirmation.spec.js` rejoue la confirmation de la devise
(audit de décembre 2026, MET-04) avec un troisième compte de la fixture, suisse
et resté en euros : la fenêtre s'ouvre à la connexion, la devise choisie est
enregistrée, la fenêtre ne revient pas, puis le brouillon créé avant passe en
CHF depuis l'éditeur sans conversion du montant.

`e2e/invoice-issue.spec.js` rejoue l'émission d'une facture à l'écran (MET-03) :
le brouillon s'affiche sans numéro dans la liste et dans l'éditeur, l'émission
lui en attribue un, et la facture émise n'affiche pas « Modifications non
enregistrées ». Il couvre aussi une régression : sur un écran de 1280 px, la
liste des factures était vide.

`e2e/admin-second-factor.spec.js` rejoue la première ouverture de
l'administration (SEC-09) avec un quatrième compte de la fixture, de rôle
`ADMIN` : mot de passe seul, ni l'écran ni l'API ne montrent de compte ; puis
mot de passe, code QR, code calculé comme le ferait une application
d'authentification, codes de secours, et l'administration s'ouvre avec son
journal.

`e2e/screens-smoke.spec.js` ouvre chaque écran une fois (TST-02) : trois
écrans publics puis quatorze écrans connectés, dont une fiche client, un devis
et une facture créés pour l'occasion, à 1280 px puis à 390 px de large. Pour
chacun il exige le titre de l'écran, un contenu qui lui est propre quand le
titre vient de la barre du haut, aucune exception, aucune erreur dans la
console, aucune réponse 5xx, et que tous ses appels d'API soient allés au
bout. Les tests unitaires du frontend tournent sans navigateur : c'est ce
scénario qui attrape un écran qui ne se monte plus. Tout nouvel écran y
ajoute une ligne.

Ces scénarios se connectent une seule fois, par l'écran, et font leurs
appels d'API avec la session du navigateur (`page.request`) : la limite de dix
connexions par minute et par adresse IP s'applique aussi à la suite.

## Garde de sécurité de la fixture

`backend/src/integration/e2eFixture.ts` refuse de s'exécuter sauf si :

- `NODE_ENV=test` et `E2E_FIXTURE=1` ;
- l'hôte PostgreSQL est `localhost` ou `127.0.0.1` ;
- le nom de base se termine par `_e2e` ;
- un mot de passe aléatoire d'au moins 24 caractères est fourni en mémoire.

Aucun compte, token ou mot de passe fixe n'est versionné. La fixture ne fait
aucune suppression : la base isolée est détruite avec le job CI.

## Exécution locale

Préparer une base vide dont le nom finit par `_e2e`, démarrer PostgreSQL, le
service PDF, le backend sur `127.0.0.1:3001` et le frontend construit via
`vite preview` sur `127.0.0.1:4173`, puis exécuter :

```bash
npm ci
npm --prefix backend ci
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:deploy
npx playwright install chromium
npm run test:e2e
```

Les variables minimales sont `DATABASE_URL`, `NODE_ENV=test`, `CORS_ORIGIN`,
`FRONTEND_URL`, `PDF_SERVICE_URL` et un `PUBLIC_LINK_SECRET` éphémère d'au
moins 32 caractères. La CI constitue l'implémentation de référence et conserve
le rapport HTML, les traces, captures, vidéos d'échec et logs des services
pendant 30 jours.

## Autres contrôles de la CI

Ils ne passent pas par Playwright mais complètent la suite (audit de décembre
2026, TST-03 et TST-04) :

- **Couverture, sans seuil** : `npm run test:coverage` (frontend, V8, tout
  `src/`) et `npm --prefix backend run test:coverage` (fichiers chargés par les
  tests unitaires). Les chiffres s'affichent dans le journal de la CI ; l'étape
  ne bloque pas. À la mise en place : 27 % des lignes du frontend, 83 % côté
  backend. Poser un seuil est une décision à prendre une fois la tendance
  connue.
- **Données de démonstration** : `npx prisma db seed` est lancé deux fois sur
  une base vide migrée. Le premier passage doit créer le jeu complet en passant
  par les commandes du produit (devis, émission, paiement) et se contrôle
  lui-même ; le second doit ne rien faire. En production, la seed ne crée que
  le compte principal.
- **Images Docker** : `scripts/scan-images.sh` analyse les trois images avec
  Trivy, épinglé par empreinte, et écrit dans le résumé du job le nombre de
  failles critiques et élevées, avec et sans correctif disponible. L'étape ne
  bloque pas ; `SCAN_FAIL_ON_CRITICAL=1` la rend bloquante.
- **Sauvegardes et déploiement** : `scripts/test-backup-retention.sh`,
  `scripts/check-backup-chain.sh` (dump, copie chiffrée relue, purge,
  restauration, dans les conteneurs de production) et
  `scripts/test-deploy-rollback.sh` (déploiement, retour arrière, registre).
