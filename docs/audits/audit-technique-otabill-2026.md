# Audit technique OtaBill — 2026

> Périmètre audité : dépôt `Charliejohn1999/OtaBill`, branche `main`, commit `ffb0489b13285ce39c2a7268d5f2b26b3c36ab06`.
>
> Date de revue : 12 juillet 2026. Revue statique approfondie de 592 fichiers suivis (environ 108 Mo), sans modification du code applicatif ni test contre une base ou une infrastructure de production.

## Méthode et niveau de preuve

- **Confirmé** : le chemin d'exécution et le défaut sont directement visibles dans le code, le schéma, une migration ou une configuration suivie.
- **Probable** : le code établit le risque, mais sa matérialisation dépend d'une donnée ou d'une configuration de production non disponible.
- **Non vérifiable** : nécessite l'état de la base réelle, les secrets, Cloudflare, DNS, le VPS, le fournisseur email ou une exécution réseau extérieure.

Ont été inspectés : arborescence, historiques de migrations, schéma et seed Prisma, routes et domaines Fastify, contrats frontend, éditeurs et autosave, services PDF et template Jinja, QR-facture, emails et webhooks, IA et tool registry, Dockerfiles, Compose, Nginx, sauvegardes, CI, tests et manifests de dépendances. Le README n'a pas été utilisé comme preuve de fonctionnement.

## A. Résumé exécutif

### État général et niveau de risque

OtaBill possède une base technique plus saine qu'un simple prototype : isolation `userId` largement appliquée, sessions opaques révocables, montants métier en centimes, TVA calculée côté backend, rendu PDF serveur unique, artefacts de factures émises et couverture de tests ciblée. L'architecture reste raisonnable pour une V1 : SPA React, monolithe Fastify, PostgreSQL et service PDF séparé. Une réécriture complète n'est ni justifiée ni recommandée.

Le niveau de risque est toutefois **élevé et incompatible avec une mise en production payante en l'état**. Deux défauts peuvent casser le cycle légal d'une facture dès le premier usage : une migration `DocumentEvent` n'est jamais déployée, et une nouvelle facture est créée par défaut en statut « impayé », puis automatiquement émise et figée par l'autosave. Le PDF affiche toujours le symbole euro alors que la QR-facture peut déclarer CHF. L'email peut être déclaré envoyé alors qu'il a seulement été écrit dans les logs. Enfin, un logo arbitraire peut faire charger au moteur WeasyPrint une URL HTTP ou locale.

### Points forts confirmés

- `backend/src/domain/money.ts`, `totals.ts` et `vat.ts` utilisent centimes, millièmes et taux en ppm avec arrondis explicites ; le backend recalcule les totaux.
- `backend/src/utils/authenticate.ts` utilise des sessions aléatoires hashées, révocables, expirables et liées au statut du compte ; le cookie est HttpOnly/SameSite et Secure en production.
- Les routes métier vérifient généralement `userId` et les tests `tenant.test.ts`, `security.test.ts`, `public.test.ts` couvrent plusieurs accès inter-comptes.
- Le pipeline PDF actif est unique : React → Fastify → FastAPI → Jinja → WeasyPrint. Les aperçus passent par le même moteur.
- L'émission crée un artefact PDF hashé et le schéma prévoit l'immuabilité des factures émises.
- Le reset mot de passe invalide toutes les sessions, les tokens publics et de reset sont stockés hashés, et les webhooks Resend vérifient leur signature.

### Cinq risques majeurs

1. **Migration de production manquante** : `DocumentEvent` est présent dans Prisma et utilisé dans presque tous les parcours documentaires, mais sa migration est rangée sous `backend/backend/prisma/migrations/` et n'entre ni dans `prisma migrate deploy` ni dans l'image Docker.
2. **Émission involontaire d'une facture incomplète** : le frontend initialise une facture à `impayé`, l'autosave l'enregistre après deux secondes et le backend émet toute facture non brouillon.
3. **PDF/QR juridiquement incohérent** : les montants du PDF sont formatés en euros sans tenir compte de la devise, alors que la section QR utilise CHF ou EUR ; les erreurs QR sont silencieusement absorbées.
4. **Email non fiable et non idempotent** : absence de provider en production = logs considérés comme succès ; provider appelé avant la journalisation ; retry et double clic peuvent doubler l'envoi et invalider le lien précédent.
5. **SSRF/lecture locale via WeasyPrint** : `logoImage` accepte une chaîne arbitraire propagée dans `<img src>` avec le fetcher par défaut de WeasyPrint.

### Recommandation

**Stabiliser avant de refactoriser.** Bloquer la production, corriger d'abord les quatre invariants transverses — migrations, cycle d'émission, devise/QR, email — puis extraire progressivement les orchestrations des routes vers des cas d'usage transactionnels. Conserver le monolithe modulaire et le service PDF ; ne pas introduire Kubernetes ni multiplier les microservices.

## B. Cartographie de l'architecture actuelle

### Services et responsabilités réelles

| Zone | Responsabilité observée | Échanges et stockage | Écart notable |
|---|---|---|---|
| Frontend racine `src/` | SPA React 19, routage maison dans `App.jsx`, formulaires, état global local au composant, aperçu PDF | Cookie de session vers `/api`, profil et réglages en `localStorage` | Zustand annoncé mais absent ; listes complètes chargées à la connexion |
| Backend `backend/src/` | Fastify 5, auth, autorisation tenant, règles financières, documents, email, IA, appels PDF | Prisma/PostgreSQL, HTTP vers PDF/Ollama/providers | Routes encore très orchestratrices ; Zod surtout réservé à l'IA |
| PostgreSQL/Prisma | Utilisateurs-tenants, clients, devis, factures, artefacts, pièces jointes, emails, relances, sessions | `BYTEA` pour PDF/pièces jointes, JSON pour snapshots | Pas d'organisation/membre, pas d'entité paiement, migration hors chemin |
| PDF `pdf-service/` | FastAPI synchrone, mapping de contexte, Jinja, WeasyPrint, `qrbill` | Reçoit un JSON interne, retourne les octets PDF | Pas d'auth interne, fetcher WeasyPrint non restreint, devise non propagée |
| IA | Ollama/Hermes via `/api/chat`, génération de brouillons et de lignes | Brief utilisateur + valeurs par défaut envoyés à Ollama | Pas de LLM distant implémenté ; plusieurs tools legacy sont cassés/inactifs |
| Email | Resend ou Postmark par HTTP ; fallback console | Pièce jointe en mémoire, historique PostgreSQL, webhooks | Pas de SMTP, timeout/retry/outbox absents, fallback console dangereux |
| Fichiers | PostgreSQL uniquement | `DevisAttachment.data`, `FactureArtifact.pdf`, `DevisArtifact.pdf` | Aucun Cloudflare R2 présent dans le code |
| Infra | Docker Compose mono-VPS, Nginx SPA/API, Cloudflare supposé en amont | Ports sensibles liés à loopback ; frontend public | Cloudflare/TLS/DNS non vérifiables ; containers root, healthchecks incomplets |

```mermaid
flowchart LR
    U["Navigateur client"] -->|"HTTPS via Cloudflare présumé"| N["Nginx / SPA React"]
    N -->|"/api + cookie de session"| B["Fastify / TypeScript"]
    B -->|"Prisma"| P[("PostgreSQL 16")]
    B -->|"POST /render JSON"| W["FastAPI + Jinja + WeasyPrint"]
    W -->|"PDF en mémoire"| B
    B -->|"HTTP /api/chat"| O["Ollama / Hermes 3"]
    B -->|"HTTP email"| E["Resend ou Postmark"]
    E -->|"webhooks"| B
    P --> A["PDF, pièces jointes, sessions, emails, événements"]
    BK["postgres-backup"] -->|"pg_dump local"| V[("Volume backups même VPS")]
```

### Chemins concurrents et legacy

- **PDF** : un seul moteur actif. `src/utils/serverPdf.js`, `backend/src/services/pdfService.ts` et `pdf-service/render.py` forment le chemin réel. Les ADR mentionnant jsPDF sont historiques ; `src/utils/generatePdf.js` et la dépendance jsPDF ont été retirés.
- **Modèles** : un template Jinja actif, `pdf-service/templates/devis.html.j2`, partagé par devis, facture et avoir. Des prototypes HTML et le dossier `OtaBill Design System/` ne participent pas au runtime.
- **TVA/prix** : calcul métier backend en entiers ; calcul frontend redondant en `Number` pour l'UX. Le backend est bien la source de vérité à l'enregistrement.
- **Statuts** : enum canonique Prisma et parseur legacy dans `backend/src/domain/status.ts`, mais aucune machine de transition.
- **Informations d'entreprise** : profil `User`, `DocumentSettings`, overrides JSON par document et cache local frontend se superposent ; le snapshot d'émission n'en capture qu'une partie.
- **QR suisse** : construit uniquement dans le Country Pack CH, puis rendu dans `qr_section.py`. Le frontend contient encore une validation informative `src/utils/qrBill.js`, non autoritative.

## C. Constats détaillés

### TECH-001 — La migration `DocumentEvent` n'est jamais déployée

- **Sévérité : Critique**
- **Catégorie : Données / déploiement / disponibilité**
- **Fichiers concernés :** `backend/prisma/schema.prisma` (`DocumentEvent`), `backend/backend/prisma/migrations/20260710190000_document_events/migration.sql`, `backend/Dockerfile`, `.github/workflows/ci.yml`, `backend/src/domain/documentEvents.ts`, routes devis/factures/public/webhooks.
- **Preuve : Confirmé.** Prisma et le code appellent `prisma.documentEvent`, mais la migration se trouve sous un second dossier `backend/backend/`. L'image copie uniquement `COPY prisma ./prisma`; `prisma migrate deploy` et le job CI travaillent dans `backend/prisma/migrations`.
- **Impact :** une base créée ou migrée normalement n'a pas la table. Création, envoi, consultation publique, timeline, webhook et relance peuvent échouer. Le schéma Prisma et la base divergent dès le déploiement.
- **Scénario :** un devis est créé, puis `recordDocumentEvent(CREATED)` échoue après l'insertion du devis. Pour un email, le provider peut accepter l'envoi avant que l'écriture `SENT` échoue ; le retry renvoie un doublon. Le handler d'échec tente lui-même d'écrire un événement `FAILED` et échoue encore.
- **Recommandation :** déplacer la migration dans le chemin canonique, vérifier l'état de chaque base, appliquer une migration corrective idempotente, puis ajouter en CI un test de drift (`prisma migrate diff --exit-code`) et un parcours réel utilisant `DocumentEvent`.
- **Effort :** S (code) + M (validation et rollout de données).
- **Dépendances :** préalable absolu à TECH-006, TECH-007 et aux tests email/public.

### TECH-002 — L'autosave émet et fige une nouvelle facture comme « impayée »

- **Sévérité : Critique**
- **Catégorie : Logique métier / conformité facture**
- **Fichiers concernés :** `src/pages/FactureEditor.jsx` (`status`, `save`, autosave), `src/App.jsx` (`saveFacture`), `backend/src/routes/factures.ts` (`POST /api/factures`), `backend/src/domain/issuance.ts`.
- **Preuve : Confirmé.** `FactureEditor.jsx:41` initialise `status` à `impayé`. Dès qu'un client et une ligne valide existent, l'effet lignes 161–170 lance `save()` après deux secondes. Le backend traduit ce statut en `OVERDUE`, puis lignes 297–299 appelle `issueFactureIfNeeded` pour toute facture non `DRAFT`.
- **Impact :** une saisie encore incomplète devient un document légal immuable avec artefact PDF. L'utilisateur ne peut ensuite corriger que par avoir ; l'UI peut continuer à croire le document éditable car `isIssued` dépend de l'objet `existing` initial.
- **Scénario :** l'utilisateur saisit la première ligne, s'arrête trois secondes pour rechercher une information ; la facture est enregistrée `OVERDUE`, émise et figée avant saisie des autres lignes, de la TVA ou de l'échéance.
- **Recommandation :** toute création/autosave doit forcer `DRAFT`. Introduire une action backend explicite `issue/send`, avec validation et confirmation ; ne jamais déduire l'émission d'un statut envoyé par l'éditeur.
- **Effort :** M.
- **Dépendances :** TECH-009 (machine d'état), TECH-011 (émission idempotente), stratégie de tests métier.

### TECH-003 — La devise du PDF est toujours l'euro, même pour une QR-facture CHF

- **Sévérité : Haute**
- **Catégorie : PDF / devise / conformité suisse**
- **Fichiers concernés :** `pdf-service/format_fr.py`, `pdf-service/context.py`, `backend/src/services/pdfService.ts`, `backend/src/countries/ch.ts`, `backend/prisma/schema.prisma` (`defaultCurrency`).
- **Preuve : Confirmé.** Tous les appels de `context.py` utilisent `format_money()` sans symbole ; `format_fr.py:27` vaut `symbol="€"`. Le payload PDF ne transmet pas une devise de formatage. En parallèle, `ch.ts:130` émet `CHF`, sauf si `defaultCurrency === "EUR"`.
- **Impact :** une facture peut afficher `1 000,00 €` dans les lignes/totaux et demander `CHF 1 000.00` dans sa section paiement. C'est ambigu pour le débiteur, les rapprochements et la valeur probante du document.
- **Scénario :** un utilisateur suisse conserve la devise CHF attendue ; le QR est scanné pour 1 000 CHF mais le corps facture 1 000 €. Le client conteste ou paie une devise différente.
- **Recommandation :** ajouter `currency` au contrat PDF commun, le valider sur un ensemble autorisé, formater tous les montants avec le même code/symbole et refuser un QR lorsque la devise du document n'est ni CHF ni EUR.
- **Effort :** M.
- **Dépendances :** TECH-004 ; migration éventuelle si la devise doit être figée par document plutôt que lue du profil.

### TECH-004 — Le QR suisse disparaît silencieusement et son contrat est incomplet

- **Sévérité : Haute**
- **Catégorie : QR-facture suisse / fiabilité**
- **Fichiers concernés :** `backend/src/countries/ch.ts`, `backend/src/domain/issuance.ts`, `backend/src/services/pdfService.ts`, `pdf-service/qr_section.py`, `pdf-service/context.py`, tests `countries.test.ts` et `test_qr_section.py`.
- **Preuve : Confirmé.** `paymentSection()` retourne `null` sans erreur si IBAN, nom, localité ou montant sont inadéquats. `qr_bill_svg()` attrape toute exception et retourne `None`; le PDF sort sans QR. `validateForIssue()` contrôle l'adresse et la TVA, mais pas l'existence d'une section QR. Un pays débiteur inconnu devient `CH`. QRR est supporté ; SCOR n'est pas implémenté ; un IBAN classique produit volontairement un QR sans référence.
- **Impact :** l'utilisateur ne sait pas pourquoi le QR est absent. Une adresse étrangère non reconnue peut être étiquetée CH. L'émission peut figer définitivement un PDF sans section paiement.
- **Scénario :** profil suisse avec QR-IBAN mal saisi mais adresse valide : la facture passe la validation d'émission, `paymentSection` vaut `null`, puis l'artefact immuable est créé sans QR. Corriger l'IBAN ensuite ne change pas l'ancien PDF.
- **Recommandation :** introduire un validateur QR explicite renvoyant codes d'erreur, rendre le QR obligatoire si l'option suisse est activée, bloquer l'émission en cas d'échec de `qrbill`, gérer les pays inconnus comme erreur/absence de débiteur, documenter QRR/SCOR et tester des fixtures SIX réelles.
- **Effort :** M.
- **Dépendances :** TECH-003 et tests de conformité PDF.

### TECH-005 — SSRF et lecture de ressources locales via le logo WeasyPrint

- **Sévérité : Haute**
- **Catégorie : Sécurité / PDF / SSRF**
- **Fichiers concernés :** `backend/src/routes/documentSettings.ts`, `backend/src/services/pdfService.ts` (`buildDocExtras`), `pdf-service/templates/devis.html.j2`, `pdf-service/render.py`.
- **Preuve : Confirmé pour la capacité, exploitation finale probable.** `logoImage` accepte toute chaîne. Elle est copiée dans le payload puis rendue dans `<img src="{{ logo }}">`. `HTML(...).write_pdf()` utilise le fetcher WeasyPrint par défaut, sans allowlist de schéma, taille, hôte ou egress.
- **Impact :** un utilisateur authentifié peut provoquer des requêtes depuis le réseau du service PDF vers des services internes, ou tenter de lire un `file://` accessible au container. Les ressources récupérées peuvent être incorporées au PDF ; les requêtes peuvent aussi servir de scan réseau/DoS.
- **Scénario :** `logoImage` est remplacé via `PUT /api/settings/documents` par une URL d'un service interne ou un fichier local image ; la génération d'aperçu force WeasyPrint à le charger depuis le container.
- **Recommandation :** n'accepter que des données image décodées et contrôlées ou un identifiant d'objet interne ; imposer type réel, dimensions et taille ; fournir un `url_fetcher` interdisant `http(s)`, `file`, redirections et adresses privées ; limiter l'egress du container.
- **Effort :** M.
- **Dépendances :** évolution du stockage de TECH-014/TECH-024.

### TECH-006 — Le fallback email de production simule un succès et divulgue le contenu dans les logs

- **Sévérité : Haute**
- **Catégorie : Email / confidentialité / intégrité**
- **Fichiers concernés :** `backend/src/services/mailer.ts` (`ConsoleMailer`, `createMailer`), `docker-compose.yml`, `.env.example`, `backend/src/domain/sendDocument.ts`, routes auth/reset.
- **Preuve : Confirmé.** Sans clé Resend/Postmark, même en production, `createMailer()` retourne `ConsoleMailer`. Celui-ci imprime From, To, Cc, sujet et corps, puis retourne `{id:null}`. `sendDocumentEmail()` enregistre alors `status: "sent"`. Compose autorise les clés vides par défaut.
- **Impact :** devis/factures et resets ne sont pas livrés, mais l'application les annonce envoyés. Les logs contiennent PII, messages, montants, liens publics de documents et liens de réinitialisation de mot de passe.
- **Scénario :** un VPS démarre sans clé provider ; l'utilisateur clique « Envoyer ». Le client ne reçoit rien, le document passe pour envoyé, et un opérateur ayant accès aux logs peut ouvrir le lien public ou le reset.
- **Recommandation :** faire échouer le démarrage en production sans provider valide ; réserver `ConsoleMailer` au développement explicite ; ne jamais logger le corps/token ; ajouter un health/readiness check de configuration et un smoke test provider.
- **Effort :** S.
- **Dépendances :** TECH-001, TECH-007, configuration Compose TECH-019.

### TECH-007 — Envois non idempotents et rotation destructrice des liens publics

- **Sévérité : Haute**
- **Catégorie : Email / concurrence / liens publics**
- **Fichiers concernés :** `backend/src/routes/devis.ts` (`/:id/send`), `backend/src/routes/factures.ts`, `backend/src/domain/sendDocument.ts`, `backend/src/domain/reminders.ts`, modèles `EmailMessage` et documents.
- **Preuve : Confirmé.** Chaque envoi génère un nouveau token et remplace `publicTokenHash` avant l'appel provider, invalidant tous les liens précédents. Aucun idempotency key n'est accepté ou stocké. Le provider est appelé avant `EmailMessage.create` et avant l'événement. Les providers HTTP n'ont ni timeout ni retry contrôlé.
- **Impact :** double clic, timeout réseau ou panne DB après acceptation provider créent des doublons. Un second envoi ou une relance rend le premier lien reçu inutilisable. Le système ne peut pas distinguer « provider a accepté » de « requête à retenter ».
- **Scénario :** Resend accepte l'email, puis la DB échoue ; le frontend voit un échec et réessaie. Deux emails arrivent, mais seul le lien du dernier fonctionne.
- **Recommandation :** idempotency key unique par intention d'envoi, transaction de réservation avant provider, outbox/worker, conservation de tokens publics versionnés ou lien stable révocable, timeouts et politique de retry avec statuts `queued/sending/sent/failed/unknown`.
- **Effort :** L.
- **Dépendances :** TECH-001 et TECH-006 ; peut réutiliser pg-boss déjà présent.

### TECH-008 — Les avoirs peuvent dépasser la facture et leur création n'est pas atomique

- **Sévérité : Haute**
- **Catégorie : Logique financière / transactions**
- **Fichiers concernés :** `backend/src/routes/factures.ts` (`POST /:id/avoir`), `backend/src/domain/issuance.ts`, relation `relatedFactureId` dans Prisma.
- **Preuve : Confirmé.** La route vérifie seulement que l'avoir courant n'excède pas `original.amountCts`; elle ne somme pas les avoirs existants. Création, émission PDF et éventuelle annulation de l'original sont des opérations séparées.
- **Impact :** plusieurs avoirs partiels peuvent créditer plus que le montant facturé. Une panne de rendu après création laisse un avoir incohérent ; un retry peut en créer un autre.
- **Scénario :** facture 1 000 CHF : deux requêtes successives créent chacune un avoir de 700 CHF, toutes deux valides isolément, soit 1 400 CHF crédités.
- **Recommandation :** transaction sérialisée/verrou de la facture, calcul du reliquat dans la transaction, contrainte/invariant applicatif testé, clé d'idempotence et statut brouillon jusqu'à émission réussie.
- **Effort :** M.
- **Dépendances :** TECH-011 et machine de statut TECH-009.

### TECH-009 — Les statuts ne sont pas une machine d'état et le paiement n'est qu'un drapeau

- **Sévérité : Haute**
- **Catégorie : Logique métier / paiements**
- **Fichiers concernés :** `backend/src/domain/status.ts`, `backend/src/routes/factures.ts` (`/:id/status`, `/bulk/status`), `backend/src/routes/devis.ts` (`/bulk/status`), `PaymentModal.jsx`, schéma Prisma.
- **Preuve : Confirmé.** Le parseur vérifie l'appartenance à un ensemble, pas les transitions. Une facture émise peut passer librement entre SENT, PAID, OVERDUE et CANCELLED ; `paidAt`/`paymentMethod` peuvent rester en contradiction. Les devis acceptés/refusés peuvent changer par bulk update. Aucun modèle `Payment` n'existe : pas de montant payé, devise, transaction externe, remboursement, acompte ou paiement partiel.
- **Impact :** historique comptable incohérent, facture payée remise en retard, doubles paiements impossibles à rapprocher et absence de piste d'audit fiable.
- **Scénario :** deux opérateurs marquent la même facture payée puis envoyée ; le dernier update gagne, mais `paidAt` peut subsister alors que le statut est SENT.
- **Recommandation :** politique centrale de transitions, commandes métier explicites, version optimiste, événement dans la même transaction ; créer `Payment` avant d'annoncer paiements partiels/acomptes et dériver le statut du solde.
- **Effort :** L.
- **Dépendances :** TECH-002, TECH-008 et stratégie de tests.

### TECH-010 — L'inscription « fermée » est contournable et l'email non vérifié n'empêche pas l'accès

- **Sévérité : Haute**
- **Catégorie : Authentification / contrôle d'accès produit**
- **Fichiers concernés :** `src/App.jsx`, `src/pages/RegisterClosed.jsx`, `src/pages/RegisterPage.jsx`, `src/utils/api.js`, `backend/src/routes/auth.ts`.
- **Preuve : Confirmé.** Le frontend remplace la page d'inscription par `RegisterClosed`, mais `POST /api/auth/register` reste public et crée immédiatement une session. Le login et `authenticate` ne contrôlent jamais `emailVerified`. Google exige un email vérifié, contrairement au mot de passe.
- **Impact :** toute personne connaissant l'API peut créer et utiliser un compte malgré la fermeture commerciale. Les adresses non vérifiées peuvent consommer PDF/IA/email et servir au spam ou à l'abus de stockage.
- **Scénario :** un script POSTe directement le schéma d'inscription, reçoit le cookie de session et charge des pièces jointes/génère des PDF sans passer par la page fermée ni valider l'adresse.
- **Recommandation :** feature flag/backend deny-by-default pour l'inscription, invitation ou entitlement de paiement ; session restreinte tant que l'email n'est pas vérifié ; quotas et rate limits tenant.
- **Effort :** S à M.
- **Dépendances :** modèle d'abonnement futur ; TECH-014/TECH-015 pour les quotas.

### TECH-011 — L'émission annoncée idempotente ne l'est pas sous concurrence et le snapshot est incomplet

- **Sévérité : Moyenne**
- **Catégorie : Concurrence / immuabilité**
- **Fichiers concernés :** `backend/src/domain/issuance.ts`, migration `20260708130000_facture_immutability_avoirs`, `backend/prisma/schema.prisma`.
- **Preuve : Confirmé.** Deux appels lisent `issuedAt=null`, rendent chacun un PDF, puis tentent `FactureArtifact.create`; l'un échoue sur l'unicité. Le snapshot omet notamment l'unité des lignes, `qrIban`, la devise et une grande partie des réglages. Le trigger d'immuabilité précède des champs ajoutés plus tard (`issueDate`, `dueMode`, `dueDays`, métriques publiques) et ne les couvre pas tous.
- **Impact :** erreurs 500/409 sous double envoi, calcul et CPU doublés, preuve métier partielle si l'on doit reconstruire le contexte exact d'émission.
- **Scénario :** double clic sur envoyer : deux rendus coûteux partent, une transaction échoue après l'autre ; le frontend peut proposer un retry et déclencher TECH-007.
- **Recommandation :** verrou/compare-and-swap sur un état `ISSUING`, rendre hors transaction après réservation, finaliser de façon idempotente ; versionner un snapshot complet et tester le trigger à chaque migration.
- **Effort :** M.
- **Dépendances :** TECH-002 et TECH-007.

### TECH-012 — Numérotation robuste à petite échelle mais fragile sous rafale

- **Sévérité : Moyenne**
- **Catégorie : Numérotation / concurrence**
- **Fichiers concernés :** `backend/src/utils/documentNumbers.ts`, routes devis/factures, uniques `(userId, number)` du schéma.
- **Preuve : Confirmé.** Le code lit le dernier numéro, tente la création et retry trois fois sur collision. L'unicité tenant protège les doublons, mais il n'y a ni séquence par tenant ni compteur verrouillé.
- **Impact :** une rafale de plus de trois créations concurrentes peut retourner 409 ; tris lexicographiques et préfixes historiques compliquent l'évolution. Des trous sont normaux mais doivent être assumés juridiquement.
- **Scénario :** import ou conversion bulk lance plusieurs créations du même tenant ; toutes proposent le même numéro, puis certaines épuisent les trois retries.
- **Recommandation :** table `DocumentCounter(userId, type, year)` incrémentée atomiquement dans la transaction de création, sans réutilisation de numéro.
- **Effort :** M.
- **Dépendances :** migration et tests concurrents.

### TECH-013 — Réglages PDF stockés, exposés et propagés de façon divergente

- **Sévérité : Moyenne**
- **Catégorie : Contrat frontend/backend/PDF / legacy**
- **Fichiers concernés :** `DocumentSettings` dans Prisma, `backend/src/routes/documentSettings.ts`, `src/utils/documentSettings.js`, `src/components/DocPdfSettings.jsx`, `src/pages/Apparence.jsx`, `backend/src/services/pdfService.ts`, template Jinja.
- **Preuve : Confirmé.** Prisma contient de nombreux champs (`pdfTypography`, `pdfMargin`, `tableStyle`, `footerStyle`, `headerNotes`, `showNotes`, `showSignature`, colonnes détaillées, etc.) que la route actuelle n'accepte plus et que `buildDocExtras`/le template n'utilisent pas. `DocPdfSettings.jsx` expose des options plus larges mais n'est pas relié au chemin actuel. `showColumnNumber` est l'unique contrôle de colonne actif.
- **Impact :** dette de données, options anciennes sans effet, attentes utilisateur trompeuses et difficulté à garantir que preview et final ont le même contrat.
- **Scénario :** un enregistrement historique possède `showColumnUnit=false` ou `headerNotes`; le PDF final affiche quand même la colonne/unité ou ignore la note.
- **Recommandation :** définir un DTO PDF versionné minimal, supprimer ou migrer les champs non supportés, générer les schémas frontend/backend depuis ce contrat et tester chaque option visible.
- **Effort :** M.
- **Dépendances :** architecture cible du pipeline documentaire.

### TECH-014 — Uploads validés par MIME déclaré et stockés sans quota dans PostgreSQL

- **Sévérité : Moyenne**
- **Catégorie : Upload / stockage / DoS**
- **Fichiers concernés :** `backend/src/routes/devis.ts` (`attachments`), modèle `DevisAttachment`, `nginx.conf`, `AttachmentsPanel.jsx`.
- **Preuve : Confirmé.** Limite de 10 Mo par fichier et body Nginx 16 Mo, mais le MIME est celui fourni par le client ; pas de magic bytes, antivirus, quota tenant ni limite de nombre. Les octets sont en `BYTEA`. Le téléchargement ajoute `nosniff` et CSP sandbox, ce qui réduit le risque navigateur.
- **Impact :** un compte peut gonfler rapidement base, WAL et sauvegardes ; un fichier peut être déguisé. Les coûts de restauration et indisponibilités augmentent.
- **Scénario :** compte créé via TECH-010 envoie des milliers de fichiers de 10 Mo, remplissant le volume PostgreSQL et les backups.
- **Recommandation :** quota tenant/global, limite de nombre, détection réelle du type, noms normalisés, scan asynchrone ; déplacer les blobs vers R2/S3 avec clés privées et URLs courtes signées.
- **Effort :** M à L.
- **Dépendances :** TECH-005 et TECH-024.

### TECH-015 — PDF synchrone, aperçu fréquent et limite de concurrence locale

- **Sévérité : Moyenne**
- **Catégorie : Performance / disponibilité**
- **Fichiers concernés :** `src/components/LivePdfPreview.jsx`, `src/utils/serverPdf.js`, `backend/src/app.ts`, `backend/src/services/pdfService.ts`, `pdf-service/app.py`, Docker Compose.
- **Preuve : Confirmé.** Chaque aperçu traverse Fastify/FastAPI et exécute WeasyPrint dans la requête HTTP. Timeout backend 15 s, mais pas de queue ni limite de workers/CPU. Le rate limit PDF est une `Map` en mémoire non nettoyée, par processus, 30/min. FastAPI utilise un handler synchrone et le container n'a pas de limites de ressources.
- **Impact :** quelques utilisateurs avec live preview peuvent saturer CPU/mémoire et dégrader login/API sur le même VPS. Plusieurs replicas n'appliqueraient pas une limite globale.
- **Scénario :** dix onglets génèrent un aperçu à chaque modification ; des dizaines de WeasyPrint concurrents font swapper le VPS et provoquent des 502.
- **Recommandation :** debounce plus long et annulation effective, cache par hash du payload, sémaphore/worker PDF avec limite de concurrence, files pour rendus finaux lourds, métriques durée/taille/échec.
- **Effort :** M.
- **Dépendances :** peut réutiliser pg-boss ; TECH-011.

### TECH-016 — Listes non paginées et état frontend monolithique

- **Sévérité : Moyenne**
- **Catégorie : Frontend / API / scalabilité**
- **Fichiers concernés :** `src/App.jsx`, `Dashboard.jsx`, `DocList.jsx`, `Clients.jsx`, `backend/src/routes/clients.ts`, `devis.ts`, `factures.ts`.
- **Preuve : Confirmé.** `loadAll()` charge clients, devis, factures avec toutes leurs lignes et réglages après login. Les trois endpoints `findMany` n'ont ni `take/skip/cursor`. `App.jsx` conserve tout en état local et passe de nombreux callbacks ; aucun Zustand n'est présent. Les statistiques dashboard sont calculées côté navigateur.
- **Impact :** temps de login, mémoire, payload et requêtes DB croissent linéairement ; chaque mise à jour rematérialise des tableaux volumineux. Impossible de servir durablement un tenant avec des milliers de documents.
- **Scénario :** après plusieurs années, un indépendant avec 10 000 factures télécharge toutes les lignes et clients à chaque reconnexion.
- **Recommandation :** pagination cursor, filtres/tri serveur, endpoints dashboard agrégés, cache de requêtes côté client ; découper `App` en contexte auth + couche query, sans imposer Zustand si une bibliothèque de requêtes suffit.
- **Effort :** L.
- **Dépendances :** contrats API versionnés et tests.

### TECH-017 — Autosave sans version, erreurs silencieuses et risque de perte/écrasement

- **Sévérité : Moyenne**
- **Catégorie : Frontend / résilience**
- **Fichiers concernés :** `DevisEditor.jsx`, `FactureEditor.jsx`, `EditorShared.jsx`, `src/App.jsx`, `src/pages/Settings.jsx`, `ServicePicker.jsx`.
- **Preuve : Confirmé.** Autosave par timer sans `AbortController`, séquence de requête, version document ou `beforeunload`. Deux saves peuvent se chevaucher et la dernière réponse arrivée n'est pas nécessairement la dernière saisie. Plusieurs appels `.catch(() => {})` masquent TVA, services, relances et mémorisation. `App.addClient/updateClient` peut retourner un objet non persisté après erreur.
- **Impact :** modifications perdues, UI indiquant un succès faux, valeurs TVA par défaut utilisées sans avertissement et écrasement de changements concurrents.
- **Scénario :** requête A lente puis requête B rapide ; B enregistre la dernière saisie, A termine ensuite et remplace les lignes par un état antérieur.
- **Recommandation :** version optimiste `updatedAt/version`, file d'autosave mono-document, annulation/numéro de séquence, état `dirty/saving/error/saved`, garde de navigation et erreurs visibles avec retry.
- **Effort :** M.
- **Dépendances :** TECH-002 et refonte API TECH-016.

### TECH-018 — Tool registry IA partiellement legacy et contrats financiers incohérents

- **Sévérité : Moyenne**
- **Catégorie : IA / code mort / fiabilité**
- **Fichiers concernés :** `backend/src/routes/ai.ts`, `routes/tools.ts`, `tools/definitions/analyzeDashboard.ts`, `createInvoiceFromQuote.ts`, `generatePdf.ts`, `createQuote.ts`, `draftDevis.ts`, `src/pages/Assistant.jsx`.
- **Preuve : Confirmé.** L'Assistant actif n'utilise que `/api/ai/draft-devis` et les brouillons. Le registre expose néanmoins 11 tools par `/api/tools`. Plusieurs utilisent les anciens champs Prisma `amount` au lieu de `amountCts`, des statuts français au lieu des enums et des montants flottants en euros ; `ToolContext.prisma` est `any`, donc TypeScript ne détecte pas ces erreurs. Les tools « write » ne finalisent pas les actions, mais produisent des `pendingAction` sans endpoint de confirmation.
- **Impact :** surfaces API cassées ou trompeuses ; future connexion d'un LLM au registre risquerait des décisions sur métriques fausses et des payloads incompatibles. Le prompt `draftDevis` impose des euros même pour un compte suisse.
- **Scénario :** appel de `analyze_dashboard` : Prisma reçoit `select: {amount:true}` inexistant et échoue à l'exécution ; `create_invoice_from_quote` recherche le statut `accepté` alors que la base stocke `ACCEPTED`.
- **Recommandation :** désenregistrer les tools non actifs, typer Prisma, réécrire uniquement ceux prévus au produit sur les DTO cents/enums/devise ; conserver le modèle actuel « brouillon validé, aucune action irréversible ». Ajouter consentement explicite avant toute future écriture/envoi.
- **Effort :** M.
- **Dépendances :** modèle paiement/statuts et contrat devise.

### TECH-019 — Variables documentées mais non transmises par Docker Compose

- **Sévérité : Moyenne**
- **Catégorie : Configuration / déploiement**
- **Fichiers concernés :** `.env.example`, `backend/src/config.ts`, `docker-compose.yml`.
- **Preuve : Confirmé.** Compose ne transmet pas `COMMERCIAL_EMAIL_ADDRESS`, `RESEND_WEBHOOK_SECRET`, `POSTMARK_WEBHOOK_TOKEN`, `REMINDERS_WORKER_ENABLED`, `REMINDERS_CRON`, `SESSION_TTL_DAYS`, ni les paramètres de rate/timeout PDF. Les valeurs présentes dans `.env` ne seront donc pas visibles dans le container backend.
- **Impact :** webhooks répondent 503, worker de relance reste désactivé, identité email dérivée d'un fallback, TTL et limites utilisent des défauts malgré la configuration opérateur.
- **Scénario :** l'exploitant configure les secrets webhook dans `.env`, déploie, puis aucune timeline de livraison ne remonte parce que Compose ne les injecte pas.
- **Recommandation :** inventaire automatique des variables lues/transmises, `env_file` contrôlé ou mapping exhaustif, validation de configuration au démarrage et test Compose en CI.
- **Effort :** S.
- **Dépendances :** TECH-006/007 et relances.

### TECH-020 — Images et orchestration insuffisamment durcies

- **Sévérité : Moyenne**
- **Catégorie : Docker / sécurité opérationnelle**
- **Fichiers concernés :** trois Dockerfiles, `docker-compose.yml`.
- **Preuve : Confirmé.** Services applicatifs tournent sans `USER` non-root. Backend embarque dépendances de développement et Prisma CLI dans une image mono-stage. `nginx:alpine` et `ollama/ollama:latest` ne sont pas figés par version/digest. Seul PostgreSQL a un healthcheck ; backend/PDF/frontend n'en ont pas. Pas de limites CPU/mémoire, rotation logs ou réseaux dédiés.
- **Impact :** blast radius accru en cas de RCE/SSRF, builds non reproductibles, redémarrages prématurés et épuisement disque/mémoire.
- **Scénario :** une mise à jour implicite de `ollama:latest` modifie le comportement ou la consommation mémoire au prochain redeploy ; le VPS devient indisponible.
- **Recommandation :** multi-stage backend, utilisateur non-root, versions/digests fixés avec cadence d'upgrade, health/readiness, limites ressources, logs bornés et réseau interne explicite.
- **Effort :** M.
- **Dépendances :** observabilité TECH-027.

### TECH-021 — Sauvegardes sur le même VPS, sans preuve de restauration ni copie hors site

- **Sévérité : Haute**
- **Catégorie : Continuité / données**
- **Fichiers concernés :** `scripts/backup-postgres.sh`, `docker-compose.yml`, `docs/backups.md`.
- **Preuve : Confirmé pour l'architecture ; exécution non vérifiable.** Le script crée des dumps custom atomiques et garde 14 fichiers, mais le volume `postgres_backups` est sur le même hôte. La documentation demande une copie hors site et un test mensuel ; aucun job ni preuve automatisée ne les réalise.
- **Impact :** perte totale en cas de disque/VPS compromis ; RPO jusqu'à 24 h ; sauvegardes potentiellement inutilisables si jamais restaurées. Les blobs PDF/pièces jointes gonflent les dumps.
- **Scénario :** panne disque ou suppression du VPS détruit à la fois PostgreSQL et le volume de backup.
- **Recommandation :** copie chiffrée quotidienne hors fournisseur/hôte, rétention multi-horizon, alerte de fraîcheur, restauration automatisée hebdomadaire vers une base jetable et runbook de rollback migration.
- **Effort :** M.
- **Dépendances :** TECH-024 et gouvernance déploiement.

### TECH-022 — Headers et cache insuffisants pour des documents sensibles

- **Sévérité : Moyenne**
- **Catégorie : Nginx / navigateur / confidentialité**
- **Fichiers concernés :** `nginx.conf`, routes `backend/src/routes/public.ts`, pages `src/public/PublicDocument.jsx`.
- **Preuve : Confirmé.** Nginx ajoute X-Frame-Options, nosniff et Referrer-Policy, mais pas CSP, HSTS ni Permissions-Policy. `X-XSS-Protection` est obsolète. Les réponses publiques document/PDF n'imposent pas `Cache-Control: private, no-store`. TLS/Cloudflare et leurs headers sont non vérifiables.
- **Impact :** impact d'une XSS augmenté, contenu de documents potentiellement conservé dans caches navigateur/proxy, politique TLS dépendante d'un composant externe non audité.
- **Scénario :** un PDF public consulté sur un poste partagé reste dans le cache ; un autre utilisateur du poste le retrouve.
- **Recommandation :** CSP restrictive testée, HSTS au point TLS, Permissions-Policy, `no-store` sur auth/public docs/PDF, suppression X-XSS-Protection ; vérifier Cloudflare et mode TLS strict manuellement.
- **Effort :** S à M.
- **Dépendances :** test navigateur/CSP et inventaire des ressources.

### TECH-023 — Le multi-tenant est « un utilisateur = un tenant » et plusieurs champs métier restent libres

- **Sévérité : Moyenne**
- **Catégorie : Modèle de données / évolutivité**
- **Fichiers concernés :** `backend/prisma/schema.prisma`, migrations de dates/statuts.
- **Preuve : Confirmé.** Aucun modèle Organization/Membership ; toutes les ressources portent `userId`. `defaultCurrency`, `vatRegime`, types d'événements/email/reminder et modes de dates restent des strings ou JSON. Documents conservent à la fois `date` texte et `issueDate` DateTime, `due` texte et `dueDate/dueMode` structurés. Suppression User cascade clients, documents, artefacts et journaux.
- **Impact :** équipes et transfert de propriété difficiles, données incohérentes par chemins legacy, suppression potentielle de documents légalement conservables. Les contraintes applicatives ne protègent pas les écritures SQL/legacy.
- **Scénario :** ajout futur d'un collaborateur nécessite de dupliquer/requalifier toutes les contraintes `userId`; une suppression administrative cascade l'historique de facturation.
- **Recommandation :** conserver le modèle actuel pour V1 solo, mais introduire `Organization` avant les équipes ; ajouter enums/checks ciblés et plan de retrait des champs texte ; politique de rétention/soft-delete pour documents émis.
- **Effort :** L, progressif.
- **Dépendances :** produit équipe et exigences légales à valider.

### TECH-024 — Artefacts PDF et pièces jointes alourdissent la base transactionnelle

- **Sévérité : Moyenne**
- **Catégorie : Stockage / performance**
- **Fichiers concernés :** modèles `FactureArtifact`, `DevisArtifact`, `DevisAttachment`, service PDF, backups.
- **Preuve : Confirmé.** Tous les octets sont en PostgreSQL `BYTEA`. Aucun client Cloudflare R2/S3, bucket, URL signée ou tâche de nettoyage n'existe.
- **Impact :** base, WAL, réplication et dumps grossissent avec les fichiers ; backup/restore ralentissent ; mémoire backend contient les PDF entiers et pièces jointes base64.
- **Scénario :** les documents et pièces jointes dominent la taille DB, rendant le test de restauration et les migrations plus longs que la fenêtre de maintenance.
- **Recommandation :** garder les métadonnées/hash/ownership en DB, placer les octets sur R2 privé avec clés immuables et chiffrement, téléchargement via backend ou URL signée courte ; migration progressive vérifiée par hash.
- **Effort :** L.
- **Dépendances :** TECH-005, TECH-014 et TECH-021.

### TECH-025 — Tests utiles mais absence de tests d'intégration DB et de parcours critiques

- **Sévérité : Haute**
- **Catégorie : Tests / qualité**
- **Fichiers concernés :** `.github/workflows/ci.yml`, tests backend/frontend/Python, configuration Vitest.
- **Preuve : Confirmé.** Le CI migre un PostgreSQL vide, compile et lance des tests, mais les tests routes utilisent majoritairement des Prisma mocks. Le frontend n'a ni jsdom complet ni E2E. Aucun test ne détecte le drift schéma/migrations, l'autosave→émission, les concurrences de numérotation/émission, les avoirs cumulés, l'idempotence email, la devise CHF du PDF ou un rendu bout en bout avec DB réelle.
- **Impact :** TECH-001 et TECH-002 passent le CI. Les garanties tenant sont testées sur certains endpoints mais pas comme matrice systématique.
- **Scénario :** une PR ajoute un modèle Prisma sans migration correcte ; `prisma migrate deploy` réussit sur les migrations existantes et les mocks acceptent le nouveau delegate.
- **Recommandation :** priorité : drift migration, isolation inter-tenant DB réelle, création brouillon/émission, cents/TVA/arrondis, conversion concurrente, avoir cumulatif, QR CHF, email idempotent, public tokens, puis Playwright sur parcours devis→facture→envoi.
- **Effort :** L étalé.
- **Dépendances :** corriger d'abord les blockers pour fixer les invariants attendus.

### TECH-026 — Gouvernance dépendances incomplète et JWT legacy

- **Sévérité : Moyenne**
- **Catégorie : Dépendances / supply chain**
- **Fichiers concernés :** `package.json`, `backend/package.json`, locks npm, `pdf-service/requirements.txt`, CI, `backend/.env.example`, tests/types JWT.
- **Preuve : Confirmé.** Les locks npm existent et Python est épinglé exactement. Le CI audite seulement les dépendances backend ; aucune étape d'audit frontend ou Python, SBOM, Dependabot/Renovate ou vérification d'images. `@fastify/jwt`, `JWT_SECRET` d'exemple et les augmentations de type/tests sont legacy : le runtime utilise les sessions. L'audit npm live n'a pas été exécutable dans cet environnement, qui interdit l'envoi de métadonnées du dépôt privé à npmjs.org.
- **Impact :** vulnérabilités frontend/Python/images non détectées, confusion opérationnelle sur JWT, dépendances mortes maintenues inutilement. L'état exact des CVE au 12/07/2026 reste **non vérifiable** ici.
- **Scénario :** un opérateur croit que `JWT_SECRET` protège les sessions alors qu'il est ignoré ; une alerte Python n'est jamais remontée par CI.
- **Recommandation :** retirer JWT après adaptation des tests/types, ajouter audit/scanner approuvé en CI sans exposer le dépôt, SBOM et cadence mensuelle ; ne pas faire de mise à jour majeure automatique.
- **Effort :** S à M.
- **Dépendances :** politique sécurité de la chaîne CI.

### TECH-027 — Observabilité insuffisante pour distinguer panne métier, provider et configuration

- **Sévérité : Moyenne**
- **Catégorie : Observabilité / exploitation**
- **Fichiers concernés :** `backend/src/app.ts`, `requestContext.ts`, `server.ts`, Compose, services PDF/email/IA.
- **Preuve : Confirmé.** Request IDs et redaction existent, Sentry est optionnel, mais pas de métriques, traces inter-services, alerte, dashboard ou health profond DB/PDF/provider. `/health` backend retourne toujours `ok` sans dépendances. Logs Docker non bornés.
- **Impact :** difficile de détecter taux de QR absents, emails console, drift migration, saturation PDF, backup ancien ou latence Ollama avant les plaintes clients.
- **Scénario :** le PDF-service est indisponible : `/health` backend reste vert, le frontend est servi, seuls les utilisateurs rencontrent des 502.
- **Recommandation :** readiness DB + migrations, checks séparés PDF/email config, métriques RED, taux de rendu QR, jobs/backups, logs structurés bornés et alertes simples VPS.
- **Effort :** M.
- **Dépendances :** TECH-019/020/021.

### TECH-028 — Webhook Postmark accepte un secret en query et corrèle sur un identifiant non unique

- **Sévérité : Moyenne**
- **Catégorie : Webhooks / secrets / intégrité**
- **Fichiers concernés :** `backend/src/routes/webhooks.ts`, modèle `EmailMessage`, migration email.
- **Preuve : Confirmé.** Le token Postmark est accepté dans `?token=`, donc susceptible d'apparaître dans logs/proxies. La corrélation fait `findFirst({providerId})`, mais `providerId` n'a ni unique ni index dédié. Resend bénéficie d'une signature Svix et la déduplication événement est bien conçue — sous réserve de TECH-001.
- **Impact :** fuite de secret par URL, lookup lent à grande échelle et mauvaise corrélation théorique en cas de collision/provider multiple.
- **Scénario :** URL webhook complète journalisée par Cloudflare/Nginx/support ; le token partagé est réutilisable jusqu'à rotation.
- **Recommandation :** header uniquement, rotation, stocker `provider + providerId` avec unique/index, vérifier type/doc tenant et journaliser les rejets sans secret.
- **Effort :** S.
- **Dépendances :** migration et TECH-019.

### TECH-029 — Le profil professionnel complet est conservé en `localStorage`

- **Sévérité : Moyenne**
- **Catégorie : Frontend / confidentialité**
- **Fichiers concernés :** `src/App.jsx`, `DevisEditor.jsx`, `FactureEditor.jsx`, `src/utils/documentSettings.js`.
- **Preuve : Confirmé.** `App` sérialise `userPayload` dans `otabill_user`; ce payload contient adresse, téléphone, IBAN, BIC, TVA et identité email. Les réglages documents, dont le logo, sont aussi cachés localement. Le token de session reste heureusement HttpOnly.
- **Impact :** toute XSS, extension navigateur ou utilisateur local du profil peut lire les données bancaires/professionnelles. L'absence de CSP (TECH-022) amplifie le risque.
- **Scénario :** une dépendance frontend compromise lit `localStorage.otabill_user` et exfiltre IBAN/adresse sans avoir besoin d'accéder au cookie.
- **Recommandation :** ne stocker localement qu'un sous-ensemble non sensible ou rien ; garder les données en mémoire/cache de requête, recharger depuis `/auth/me`, CSP et revue XSS.
- **Effort :** S.
- **Dépendances :** TECH-016/022.

### TECH-030 — Le dépôt embarque une masse de prototypes et composants morts

- **Sévérité : Faible**
- **Catégorie : Dette / maintenance / performance build**
- **Fichiers concernés :** `OtaBill Design System/` (~50 Mo), `devisai-mvp.jsx`, `RegisterPage.jsx`, `Services.jsx`, `DocPdfSettings.jsx`, `DevisQuickActions.jsx`, `InvoiceQuickActions.jsx`, `usePersistedState.js`, `src/data/mock.js`, anciens ADR/audits.
- **Preuve : Confirmé par imports/recherche.** Ces pages/composants ne sont pas référencés par le runtime actuel ou ne fournissent qu'un petit résidu (`COLORS` depuis `mock.js`). Le build frontend prend le dépôt racine comme contexte, même si l'image finale ne conserve que `dist`.
- **Impact :** recherche et onboarding difficiles, risque de corriger le mauvais chemin, contexte Docker plus lourd, documentation contradictoire (ADR jsPDF historique vs moteur actif).
- **Scénario :** un développeur modifie `DocPdfSettings.jsx` pour une option qui n'est jamais rendue et croit avoir corrigé le produit.
- **Recommandation :** après couverture de tests, supprimer/archiver hors runtime, conserver les ADR avec bannière claire, réduire le contexte Docker via `.dockerignore`.
- **Effort :** S à M.
- **Dépendances :** après stabilisation, aucune priorité production.

## D. Dette technique

### Dette active et dangereuse

- Migration `DocumentEvent` hors chemin, autosave émetteur, devise PDF figée euro, QR silencieux.
- Emails console considérés comme envoyés, absence d'idempotence/outbox, liens publics rotatifs.
- Avoirs cumulatifs non contrôlés, statuts sans transitions, absence d'entité paiement.
- WeasyPrint non sandboxé pour les ressources externes.
- Configuration Compose divergente, backups uniquement locaux, absence de tests DB bout en bout.

### Dette acceptable pour une V1

- Monolithe Fastify et service PDF séparé ; aucun besoin démontré de microservices supplémentaires.
- Un utilisateur comme tenant tant que le produit ne promet pas équipes/cabinets multi-utilisateurs.
- Rate limiting local et génération PDF synchrone pour un pilote très borné, à condition de quotas et d'une limite de concurrence.
- Stockage temporaire des artefacts en DB à petit volume, si sauvegarde hors site et plan de migration définis.

### Dette cosmétique

- Composants volumineux et styles locaux tant que les parcours critiques sont couverts.
- Nommage historique français/anglais dans les DTO de présentation.
- Documentation/ADR répétitive et `X-XSS-Protection` obsolète.

### Code legacy pouvant être supprimé après vérification

- Dépendance et types `@fastify/jwt`, variable `JWT_SECRET` et setup JWT des tests.
- `RegisterPage.jsx` si l'inscription future est réimplémentée avec entitlement.
- `Services.jsx`, `DocPdfSettings.jsx`, quick actions non importées, `usePersistedState.js`, `devisai-mvp.jsx`.
- Champs `DocumentSettings` non supportés après migration de données.
- Outils IA non reliés au produit (`analyze_dashboard`, anciens create/convert/generate PDF) tant qu'ils ne sont pas réécrits.
- Prototypes et scraps du Design System hors du package runtime.

## E. Plan d'action priorisé

### 1. Blocage production

| Ordre | Action | Bénéfice / risque évité | Effort | Modules |
|---:|---|---|---:|---|
| 1 | Réparer et auditer la migration `DocumentEvent`, ajouter le drift CI | Évite panne systémique et divergence DB | M | Prisma, Docker, CI |
| 2 | Forcer toute création/autosave facture en DRAFT ; endpoint d'émission explicite | Évite émission légale incomplète | M | FactureEditor, routes, issuance |
| 3 | Unifier devise du document/PDF/QR et rendre les erreurs QR bloquantes/visibles | Évite facture contradictoire ou sans QR | M | Country pack, pdfService, Python |
| 4 | Interdire ConsoleMailer en production et valider provider au démarrage | Évite faux envoi et fuite de tokens | S | mailer, config, Compose |
| 5 | Bloquer les URL arbitraires de logo et sandboxer le fetcher WeasyPrint | Ferme SSRF/lecture locale | M | settings, PDF Python, réseau |
| 6 | Mettre une copie backup hors site et tester une restauration | Évite perte totale | M | Ops/Compose/backups |

### 2. Avant les premiers clients payants

| Ordre | Action | Bénéfice / risque évité | Effort | Modules |
|---:|---|---|---:|---|
| 7 | Idempotence/outbox email et liens publics stables/versionnés | Évite doublons et liens morts | L | sendDocument, EmailMessage, pg-boss |
| 8 | Machine d'état et modèle Payment minimal | Évite états/paiements incohérents | L | domaine, Prisma, UI |
| 9 | Transaction d'avoir avec reliquat cumulé | Évite sur-crédit et données orphelines | M | facture routes/domain |
| 10 | Fermer l'inscription côté backend + exiger vérification email | Évite contournement et abus | S/M | auth, entitlement |
| 11 | Tests DB réels : tenant, émission, avoir, conversion, email, QR CHF | Rend les invariants régressions-détectables | L | CI/tests |
| 12 | Injecter/valider toutes les variables Compose, health/readiness | Évite configuration silencieusement ignorée | S/M | config/Compose |
| 13 | Timeouts providers email, limite de concurrence PDF, quotas uploads/IA | Évite saturation et requêtes pendantes | M | infra/services |
| 14 | Headers CSP/HSTS/no-store et retrait PII de localStorage | Réduit XSS/cache/PII | M | Nginx/frontend |

### 3. Dans les trois prochains mois

| Ordre | Action | Bénéfice / risque évité | Effort | Modules |
|---:|---|---|---:|---|
| 15 | Pagination cursor + dashboard agrégé | Scalabilité données et UX | L | API/App/Dashboard |
| 16 | DTO PDF versionné et nettoyage DocumentSettings | Supprime options fantômes | M | frontend/backend/Python |
| 17 | Version optimiste et file d'autosave | Évite écrasements | M | éditeurs/API |
| 18 | Compteur atomique de numérotation | Résiste aux imports/rafales | M | Prisma/domain |
| 19 | Migrer blobs vers R2 privé | Réduit base/WAL/backups | L | stockage, migrations |
| 20 | Durcir images/containers et observabilité | Reproductibilité et diagnostic | M | Docker/ops |
| 21 | Nettoyer tools IA, typer Prisma et rendre devise-aware | Fiabilité IA | M | tools/AI |

### 4. Améliorations futures

- Organization/Membership seulement lorsque l'offre équipe est décidée.
- Workers dédiés PDF/email si la charge le justifie ; conserver PostgreSQL/pg-boss avant d'ajouter un broker.
- Import/export et paiements provider avec webhooks idempotents.
- Design system consolidé et suppression des prototypes.
- SCOR dans la QR-facture si le besoin bancaire/client est confirmé.

## F. Quick wins

1. Faire échouer le boot production si aucune clé mail n'est présente.
2. Transmettre dans Compose les variables déjà documentées.
3. Forcer le statut `DRAFT` côté backend à la création d'une facture provenant d'un autosave.
4. Ajouter un check CI qui compare migrations et schéma Prisma.
5. Refuser `logoImage` hors data URI image contrôlée en attendant R2.
6. Ajouter `Cache-Control: private, no-store` aux documents publics et PDF.
7. Retirer le token Postmark de la query string.
8. Ne plus persister IBAN/BIC/adresse dans `localStorage`.
9. Ajouter un timeout `AbortController` aux providers email.
10. Ajouter une alerte UI structurée expliquant précisément pourquoi le QR n'est pas généré.

## G. Proposition d'architecture cible

### Cible réaliste : monolithe modulaire + workers contrôlés

Conserver les quatre unités actuelles : SPA, API Fastify, PostgreSQL, renderer PDF. Le changement principal est la séparation des **cas d'usage** et des **adaptateurs**, pas la multiplication des services.

```mermaid
flowchart TB
    UI["React : formulaires + query cache"] --> API["Fastify : validation DTO + auth"]
    API --> UC["Application use cases"]
    UC --> POL["Policies : statuts, TVA, devise, QR, numérotation"]
    UC --> DB[("Prisma / PostgreSQL")]
    UC --> OUT["Outbox PostgreSQL / pg-boss"]
    OUT --> EW["Worker email idempotent"]
    OUT --> PW["Worker/rendeur PDF à concurrence bornée"]
    PW --> OBJ["R2 privé : artefacts et pièces jointes"]
    EW --> PROVIDER["Resend/Postmark"]
    API --> PUB["Public documents : token versionné + no-store"]
```

### Évolution progressive

1. **Invariants** : services `CreateDraftInvoice`, `IssueInvoice`, `SendDocument`, `CreateCreditNote`, `RecordPayment`, chacun transactionnel et testé.
2. **Contrats** : DTO versionnés pour document/PDF, devise et réglages ; validation Fastify/Zod partagée ou générée, sans faire de Prisma le contrat frontend.
3. **Outbox** : réserver en DB, exécuter via pg-boss, finaliser de façon idempotente. Aucun appel provider dans une transaction longue.
4. **Stockage** : introduire une interface `ObjectStorage`; migrer les blobs progressivement vers R2 et vérifier les hashes.
5. **Frontend** : couche query/cache et pagination ; autosave séquencé avec version optimiste ; règles financières affichées mais toujours revalidées par l'API.
6. **IA** : accès lecture à des DTO minimisés ; sorties strictement validées ; brouillons seulement. Toute action sensible passe par le même cas d'usage et une confirmation explicite.

## H. Stratégie de tests

### Ordre recommandé

1. **Migrations** : base PostgreSQL vide puis `migrate deploy`, `prisma migrate diff --exit-code`, présence de chaque modèle, upgrade depuis une sauvegarde représentative.
2. **Isolation tenant** : matrice sur chaque GET/PUT/PATCH/DELETE/send/pdf/attachment/timeline ; un utilisateur B ne lit ni ne modifie l'objet de A.
3. **Cycle facture** : autosave crée DRAFT ; émission explicite unique ; immutabilité ; transition refusée ; concurrence de deux émissions.
4. **Argent/TVA** : centimes, millièmes, taux CH 8,1 %, arrondis limites, remise/acompte quand implémentés, devise figée.
5. **QR suisse** : IBAN valide/invalide, QR-IBAN+QRR, IBAN classique, CHF/EUR, adresse structurée/étrangère, montant nul/max, erreur `qrbill`, comparaison visuelle/scan fixture.
6. **Conversion/numérotation** : deux conversions concurrentes, rafale de numéros, unicité tenant, devis déjà converti.
7. **Avoir/paiement** : reliquat cumulé, retry idempotent, paiement partiel, remboursement, statut dérivé.
8. **Email** : absence de provider bloque le boot, timeout ambigu, outbox retry, même idempotency key, liens stables, webhook rejoué.
9. **Public** : token hashé, rotation/révocation maîtrisée, acceptation concurrente, PDF figé, cache no-store.
10. **E2E navigateur** : inscription autorisée/invitée, devis→facture→émission→envoi, erreurs autosave, responsive et accessibilité clavier.

### Pyramide proposée

- Tests unitaires purs pour argent, TVA, dates, statuts, QR et identité email.
- Tests d'intégration contre PostgreSQL éphémère pour transactions/ownership/migrations.
- Contract tests backend↔PDF sur JSON versionné et snapshots textuels/visuels du PDF.
- Petit nombre de Playwright E2E sur les parcours générateurs de revenu et les erreurs.
- Tests de charge ciblés WeasyPrint, listes et envois ; pas de suite de performance générale prématurée.

## I. Checklist de mise en production

### Avant chaque déploiement

- [ ] CI verte : build frontend/backend, tests Python, intégration DB, drift Prisma, audits de dépendances approuvés.
- [ ] Migration relue : sauvegarde fraîche, impact/lock estimé, rollback ou roll-forward documenté, aucun seed automatique.
- [ ] Restauration du dernier backup testée ; copie hors site fraîche et chiffrée.
- [ ] Aucun `ConsoleMailer` possible ; domaine email vérifié ; SPF, DKIM et DMARC contrôlés ; smoke test vers une boîte réelle.
- [ ] Variables Compose comparées à `config.ts`; aucun secret par défaut ; webhooks signés testés.
- [ ] Facture créée en DRAFT ; émission, QR CHF/EUR et PDF final testés sur fixtures suisses.
- [ ] QR scanné avec un lecteur bancaire ; IBAN/référence/montant/devise/adresses concordent avec le corps PDF.
- [ ] Tests d'isolation inter-tenant et liens publics exécutés.
- [ ] Health/readiness DB/PDF configurés ; alertes email/PDF/backups actives.
- [ ] Images épinglées, non-root, ressources/logs bornés ; espace disque DB/backups vérifié.
- [ ] CSP/HSTS/no-store vérifiés au point TLS Cloudflare/Nginx.
- [ ] Plan de déploiement progressif et commande de rollback communiqués ; fenêtre de surveillance définie.

### Après déploiement

- [ ] `prisma migrate status` confirme toutes les migrations, dont `DocumentEvent`.
- [ ] Smoke test login, création brouillon, aperçu, émission, téléchargement, envoi, lien public et webhook.
- [ ] Vérifier logs sans PII/token et absence de boucle de retry.
- [ ] Vérifier latence/erreurs CPU-mémoire du PDF et taille de la file email.
- [ ] Vérifier fraîcheur backup suivant et métriques disque/WAL.

## Inventaire des tests existants

- **Backend unitaires/domaines :** money, TVA, pays, dates, unités, statuts legacy, email identity, public documents, événements, rappels.
- **Backend routes sur mocks :** auth session/Google/reset, admin, tenant/sécurité, documents publics, envoi, webhooks, attachments, immutabilité.
- **Frontend Vitest :** TVA, unités, routage, email, QR helper, contrat preview PDF et rendu statique d'éditeurs.
- **PDF pytest :** contexte, rendu, QR, totaux TVA.
- **CI réel :** migration sur PostgreSQL vide, mais pas de requêtes métier Prisma réelles après migration.
- **Absents :** E2E navigateur, tests API+DB complets, tests de migration upgrade, concurrence, charge, fournisseur email réel et scan bancaire QR automatisé.

## Points nécessitant une vérification manuelle

- État réel des migrations et éventuelle création manuelle de `DocumentEvent` en production.
- Mode TLS Cloudflare, HSTS, règles WAF/cache, origine VPS et exposition réseau effective.
- Secrets réellement injectés, provider email choisi, domaine/SPF/DKIM/DMARC et journaux existants.
- Activation et exécution du worker de relances ; état des jobs pg-boss.
- Existence, fraîcheur et restauration des backups hors site.
- Vulnérabilités courantes exactes des dépendances au jour du déploiement ; le scan live externe n'a pas été autorisé pendant cet audit.
- Contenu/rétention de la base réelle, volumes de blobs, conformité légale suisse validée par un spécialiste et scans QR bancaires sur PDF imprimés.

## Conclusion

OtaBill ne doit pas être reconstruit : ses fondations de sécurité tenant, d'argent en centimes, de Country Packs et de PDF serveur sont réutilisables. Il doit en revanche être **stabilisé avant toute acquisition payante**. Les premières corrections ne sont pas cosmétiques : elles portent sur la présence des tables, le moment légal d'émission, l'unicité de la devise/QR et la preuve réelle d'envoi. Une fois ces invariants couverts par des tests PostgreSQL et E2E, le refactor progressif vers des cas d'usage transactionnels permettra d'évoluer sans réécriture.
