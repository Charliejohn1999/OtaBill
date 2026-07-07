# OtaBill — Audit produit, UX, technique et sécurité

**Date** : juillet 2026
**Périmètre** : totalité du repo (frontend React, backend Fastify, pdf-service WeasyPrint, infra Docker, docs)
**Méthode** : lecture exhaustive du code, du schéma de données, de la configuration d'infra et de la documentation interne. Pas d'exécution en production ni de captures d'écran live (session d'audit sans navigateur sur l'app déployée) — les constats UI s'appuient sur le code des écrans et le Design System.
**Ton demandé** : sévère. Ce rapport l'est. Les points forts sont mentionnés, mais l'essentiel du document liste ce qui empêche OtaBill d'être un produit de premier plan.

---

## 0. Synthèse exécutive

### Scores par domaine

| Domaine | Score /10 | Verdict en une phrase |
|---|---|---|
| Vision & positionnement produit | 4 | Produit techniquement réel mais positionnement France/Suisse ambigu, pas de modèle économique actif, inscription fermée. |
| UX | 5,5 | Des fondations soignées (toasts, loaders, éditeurs) mais pas d'URLs, pas d'undo, pas d'autosave, et des parcours critiques absents (envoi, relance). |
| UI | 6,5 | Direction artistique réelle et cohérente, mais 590 blocs de styles inline, CSS dupliqué par page, DS non appliqué aux écrans métier. |
| Fonctionnel | 4 | Le cœur devis→facture→PDF fonctionne, mais il manque les 4 fonctions qui font vendre un outil de facturation : envoi email, relances, paiement en ligne, conformité. |
| IA | 4 | 11 outils IA définis, 2 réellement branchés. Ollama/Hermes 3 auto-hébergé = plafond de qualité bas et latence de 10-120 s sans streaming. |
| Technique | 5,5 | Backend propre et testé (13 fichiers de tests, multi-tenant vérifié), mais zéro test frontend, pas de pagination, 3 moteurs PDF, données chargées intégralement en mémoire. |
| SEO | 1,5 | SPA sans SSR, sans meta description, sans sitemap, sans robots.txt, sans URLs. Référencement quasi inexistant par construction. |
| Conversion | 2 | L'inscription est volontairement bloquée (`RegisterClosed`). Le funnel s'arrête à l'étape 2. Pas d'essai gratuit, pas de pricing, pas de preuve sociale réelle. |
| Sécurité | 5,5 | Bonnes bases (cookie HttpOnly, origin guard, rate limiting, tests de sécurité) mais pas de reset de mot de passe, suspension non appliquée aux sessions actives, mot de passe 6 caractères, pas de CSP frontend. |

### Les 12 problèmes les plus graves (par ordre de gravité business)

| # | Problème | Impact | Section |
|---|---|---|---|
| 1 | **Inscription fermée** (`RegisterClosed`) : le produit ne peut acquérir aucun utilisateur | Croissance = 0 par design | §9 |
| 2 | **Aucun envoi d'email** : impossible d'envoyer un devis ou une facture depuis l'app | Le job-to-be-done n°1 n'est pas couvert ; l'utilisateur repasse par Gmail | §5 |
| 3 | **Aucune relance automatique** : la fonctionnalité qui justifie l'abonnement chez tous les concurrents | Pas de « aha moment », pas de rétention | §5 |
| 4 | **Non-conformité facturation FR/CH** : factures supprimables, pas de Factur-X (réforme e-invoicing FR sept. 2026 !), pas de QR-facture suisse, TVA 20 % codée en dur | Risque légal pour les utilisateurs, produit invendable en 2027 | §5, §10 |
| 5 | **Pas d'URLs** : le routing est un `useState`, pas de deep links, bouton retour cassé, aucun partage possible | UX dégradée + SEO nul + support impossible (« envoie-moi le lien ») | §3, §8 |
| 6 | **Pas de paiement en ligne** (Stripe/lien de paiement) | Les concurrents US en font le cœur du produit ; c'est aussi un flux de revenus (commission) | §2, §5 |
| 7 | **Pas de reset de mot de passe** : un utilisateur qui oublie son mot de passe perd son compte | Churn définitif, tickets support | §10 |
| 8 | **Bug de prod : nginx `client_max_body_size 1m`** vs upload de pièces jointes 10 Mo (corps 15 Mo) → toute PJ > ~750 Ko échoue en 413 derrière nginx | Fonctionnalité pièces jointes cassée en production | §7 |
| 9 | **Suspension non appliquée aux sessions actives** : un compte suspendu garde l'accès jusqu'à 30 jours | Contrôle admin illusoire | §10 |
| 10 | **Tout le tenant chargé en mémoire au login** (tous les clients + devis + factures + lignes), aucune pagination API | Mur de scalabilité dès quelques centaines de documents | §7 |
| 11 | **Trois moteurs PDF coexistent** (jsPDF client, WeasyPrint serveur, pdfRender/pdfRaster) avec deux ADR contradictoires | Dette d'entretien x3, incohérences visuelles entre aperçu et rendu final | §7 |
| 12 | **IA locale Ollama sans streaming** : 10-120 s d'attente, messages « Otarie réfléchit… » en boucle | L'argument différenciant du produit (« Devis & Factures IA ») est son point faible vécu | §6 |

### Ce qui est bien (à préserver)

- Isolation multi-tenant systématique (`userId` sur chaque requête Prisma) **et testée** (`tenant.test.ts`, `security.test.ts`).
- Cookie de session HttpOnly + SameSite=Lax + origin guard sur les méthodes mutantes + rate limiting auth/IA/PDF : au-dessus de la moyenne des MVP.
- Numérotation `D-/F-{année}-{NNNN}` avec contrainte unique `(userId, number)` et retry sur collision.
- pdf-service WeasyPrint isolé, testé, avec fixtures : la bonne architecture cible pour le PDF.
- Mémoire de prestations (`LineSuggestion` avec min/max/moyenne/historique de prix) : une vraie bonne idée produit, rare chez les concurrents.
- Recherche entreprise via registres officiels (registre suisse UID en SOAP + source FR) : différenciant, bien fait (cache, timeout, rate limit).
- Un Design System documenté, une mascotte, une identité — la matière première d'une marque existe.

---

## 1. Compréhension du produit

### 1.1 Ce que le produit est aujourd'hui

**OtaBill** est un SaaS de devis et facturation pour freelances et petites entreprises, avec un assistant IA (« Otarie IA ») capable de générer des brouillons de devis à partir d'une description en langage naturel.

| Dimension | État constaté |
|---|---|
| **Cible** | Freelances / micro-entreprises. Indices contradictoires : mentions légales françaises (art. 293 B du CGI, SIRET, médiateur de la consommation, AGA) **et** intégration du registre suisse UID, seed avec adresse à Lausanne, devise CHF supportée. |
| **Proposition de valeur** | « Devis & factures IA » (titre de l'app). Créer un devis en décrivant la mission, le convertir en facture, générer un PDF soigné. |
| **Fonctionnalités** | Auth (email + Google OAuth), CRUD clients avec recherche registre officiel, devis (statuts brouillon/envoyé/accepté/refusé), conversion devis→facture 1:1, factures (statuts + suivi paiement), pièces jointes sur devis, PDF hautement personnalisable (~50 réglages), mémoire de prestations, dashboard KPI, suivi financier, recherche globale, brouillons IA, panneau admin avec audit log. |
| **Parcours principal** | Login → Dashboard → Nouveau devis (éditeur avec aperçu PDF live) → statut « accepté » → conversion en facture → marquage payé manuel. L'envoi au client se fait **hors du produit** (téléchargement PDF puis email personnel). |
| **Modèle économique** | Inexistant à ce jour. L'inscription est fermée « tant que le paiement Stripe n'est pas branché » (commentaire dans `App.jsx`). Aucun pricing, aucun plan, aucune page tarifs fonctionnelle. |
| **Stack** | React 19 SPA (JSX, pas de TS côté front), Vite 6, Fastify 5 + TS strict, Prisma 6/PostgreSQL 16, WeasyPrint (Python) pour le PDF serveur, jsPDF côté client (legacy), Ollama/Hermes 3 pour l'IA, Docker Compose mono-serveur, Nginx. |
| **Vision produit** | Non documentée. Aucun document de vision, de personas, de pricing ou de roadmap dans `docs/`. |

### 1.2 Informations manquantes (à fournir pour affiner l'audit)

Ces éléments n'existent nulle part dans le repo et conditionnent des choix structurants :

1. **Marché prioritaire : France ou Suisse ?** Les règles TVA, les mentions légales, la conformité (Factur-X vs QR-facture), la devise et même la langue des concurrents diffèrent radicalement. Le code fait actuellement un mélange des deux qui n'est conforme à aucun.
2. **Persona précis** : freelance tech ? artisan ? profession libérale ? agence 2-5 personnes ? Le ton de l'UI (mascotte, « Otarie réfléchit… ») et les presets de l'assistant (site vitrine WordPress, SEO mensuel) suggèrent freelance web/créa, mais rien ne le formalise.
3. **Pricing envisagé** : freemium, essai gratuit, abonnement unique ? Ça détermine tout l'audit conversion.
4. **Métriques actuelles** : nombre d'utilisateurs réels, volume de documents, taux d'activation. Aucun analytics n'est intégré (ni PostHog, ni Plausible, ni même un compteur).
5. **Statut légal de l'éditeur** et hébergement des données (le RGPD exige de le dire aux utilisateurs ; aucune politique de confidentialité, CGU ou mentions légales n'existe).
6. **Pourquoi Ollama auto-hébergé ?** Coût, souveraineté, ou expérimentation ? La réponse change toute la stratégie IA (§6).

---

## 2. Benchmark concurrentiel

> Benchmark établi sur la connaissance du marché début 2026. Les concurrents évoluent vite : à re-vérifier trimestriellement.

### 2.1 Cartographie

| Segment | Acteurs |
|---|---|
| **France — facturation freelance** | Freebe, Abby, Indy, Facture.net, Henrri, Facturation.pro, Mon-Expert-en-Gestion |
| **France — TPE/PME gestion** | Pennylane, Tiime, Axonaut, Sellsy, Evoliz, Zervant |
| **Suisse** | Bexio, Magic Heidi, smallinvoice, CashCtrl, Klara, Atlanto, Banana |
| **US/international (souvent 3-5 ans d'avance)** | FreshBooks, Wave, Zoho Invoice/Books, QuickBooks, Bonsai, HoneyBook, Harvest, Invoice Ninja, Stripe Invoicing, Square Invoices |
| **Inspirations UX hors secteur** | Stripe, Linear, Notion, Superhuman, Revolut, Alan, Vercel, Figma |

### 2.2 Concurrents directs — analyse

| Concurrent | Forces | Faiblesses | À reprendre | À éviter |
|---|---|---|---|---|
| **Freebe** (FR, freelances) | Pensé micro-entrepreneur de bout en bout : déclaration URSSAF calculée, relances auto, signature de devis en ligne, suivi du seuil de TVA | Design vieillissant, verrouillé micro-entreprise, peu d'API | Le **suivi des seuils** (TVA, plafonds micro) avec alertes ; la signature de devis en ligne | Le côté mono-statut juridique qui bloque l'évolution du client |
| **Abby** (FR) | Croissance rapide, mobile app soignée, compta micro + facturation + livre des recettes, onboarding excellent | Profondeur comptable limitée | L'**onboarding par étapes gamifié** et l'app mobile | — |
| **Indy** (FR) | Automatisation comptable par connexion bancaire, catégorisation IA des transactions, énorme traction | La facturation y est secondaire | La **connexion bancaire** comme source de vérité du « payé » (rapprochement auto facture↔virement) | Vouloir faire la compta complète tout de suite |
| **Pennylane** (FR, scale-up) | Plateforme compta + facturation + achats, immatriculée PDP pour la réforme e-invoicing, API sérieuse, design pro | Complexe pour un freelance seul, cher | Le **positionnement conformité 2026** (PDP/Factur-X) comme argument de vente ; la qualité d'API | La densité d'interface pour ta cible solo |
| **Tiime** (FR) | Freemium généreux (facturation gratuite), app mobile remarquable, compte pro intégré | Modèle dépendant de l'expert-comptable | Le **freemium facturation** comme moteur d'acquisition | — |
| **Sellsy / Axonaut** (FR, TPE) | CRM + facturation + trésorerie intégrés, pipelines de vente | Usines à gaz pour un solo, UX datée | L'idée du **pipeline devis** (vue kanban prospect→signé) | L'empilement de modules mal intégrés |
| **Henrri / Facture.net** (FR, gratuits) | Gratuité totale = acquisition massive | Produits figés, monétisation faible, UX 2015 | Rien sur le produit ; retenir que **le gratuit existe déjà** : OtaBill ne peut pas se différencier par le prix seul | Le modèle « gratuit sans produit vivant » |
| **Bexio** (CH) | Standard de fait suisse, QR-facture native, liens e-banking, réseau fiduciaires | Cher (dès ~35 CHF/mois), UX lourde | La **QR-facture** irréprochable et le réseau de fiduciaires comme canal | La tarification par modules qui frustre |
| **Magic Heidi** (CH, freelances) | Fait exactement une chose : factures suisses QR en 30 secondes, mobile-first, TVA suisse correcte | Périmètre volontairement minuscule | La **vitesse de création** (facture en <30 s) comme métrique produit | — |
| **FreshBooks** (US/CA) | Référence UX depuis 15 ans : envoi + suivi d'ouverture d'email, relances auto, time-tracking→facture, paiement par carte dans la facture | Cher, pas localisé FR/CH | Le **cycle complet envoi→vu→payé→relancé** visible sur chaque facture (timeline d'événements) | — |
| **Wave** (US) | Gratuit, monétisé par les paiements (2,9 % + 60¢) : des millions d'utilisateurs | Support faible, US-only pour les paiements | Le **modèle économique par les paiements** plutôt que par l'abonnement | Le support sacrifié |
| **Zoho Invoice** (global) | Gratuit, portail client complet (le client voit ses factures, paie, télécharge), multi-devise, templates | Écosystème Zoho envahissant | Le **portail client** — personne ne le fait bien en FR/CH pour les freelances | — |
| **Bonsai** (US, freelances) | Contrats + propositions + facturation + banking dans un flux unique ; templates juridiques signables | Qualité inégale, US-centric | Le **flux proposition→contrat signé→acompte payé** en une seule expérience | Le « tout-en-un » qui fait tout à moitié |
| **HoneyBook** (US, créatifs) | Pipeline visuel de projets, fichiers intelligents (brochure+devis+contrat+paiement dans un seul doc interactif), automatisations no-code | Cher, très nichée mariage/événementiel | Les **smart files** : le devis comme page web interactive et non comme PDF mort | — |
| **Stripe Invoicing** | La facture est un lien de paiement ; hosted invoice page parfaite ; API exemplaire | Pas un outil de gestion, pas de conformité FR | La **facture-lien** payable en un clic ; la doc API comme produit | — |
| **Invoice Ninja** (open source) | Auto-hébergeable, white-label, 40+ passerelles de paiement | UX moyenne | La **flexibilité des passerelles** | — |

### 2.3 Leçons des produits à UX exemplaire (hors secteur)

| Produit | Leçon applicable à OtaBill |
|---|---|
| **Linear** | Vitesse perçue : optimistic UI partout, palette de commandes ⌘K, raccourcis clavier sur chaque action de liste. Un éditeur de devis devrait se piloter au clavier (ajouter ligne = Entrée, dupliquer = ⌘D). |
| **Stripe** | La confiance passe par la précision typographique des chiffres (tabular nums partout), les états de chargement squelettes, et une doc irréprochable. Les montants d'OtaBill utilisent `toLocaleString` sans tabular-nums ni alignement systématique à droite. |
| **Notion** | Templates au premier lancement : ne jamais laisser un utilisateur devant un écran vide. Le dashboard vide d'OtaBill devrait proposer « Créer votre premier devis en 30 s » avec données d'exemple effaçables. |
| **Superhuman** | Onboarding humain + raccourcis. La métrique « temps jusqu'à la première facture envoyée » devrait être LA métrique d'activation. |
| **Revolut** | Le mobile n'est pas une adaptation, c'est le produit. Une facture se crée depuis la file d'attente du supermarché. |
| **Alan** | Le ton chaleureux + mascotte fonctionne **si** le produit est irréprochable dessous ; sinon la mascotte devient un pansement. L'Otarie est un bon actif de marque, mais elle masque aujourd'hui des attentes de 60 s sur l'IA. |
| **Vercel** | La landing page démontre le produit au lieu de le décrire. La landing OtaBill (parallaxe montagnes) est belle mais ne montre pas un devis en train d'être créé. |
| **Figma** | Le multijoueur a tué les concurrents solo. À terme : devis co-édité, commenté par le client en ligne (cf. vision §12). |

### 2.4 Synthèse : la fenêtre stratégique

Le marché FR est saturé de facturation générique **mais** la réforme e-invoicing (Factur-X obligatoire, PDP — grandes entreprises sept. 2026, PME sept. 2027) rebat toutes les cartes : des millions de TPE devront changer d'outil. Le marché CH n'a pas de « Freebe suisse » moderne à part Magic Heidi (volontairement minimal). **OtaBill est assis sur les deux opportunités sans en saisir aucune** : ni Factur-X, ni QR-facture, ni PDP. C'est le point stratégique n°1 de cet audit : choisir un marché et être conforme avant d'être joli.

---

## 3. Audit UX

### 3.1 Navigation et architecture

| Constat | Gravité | Détail & correction |
|---|---|---|
| **Pas de routing URL** | ⛔ Critique | `route` est un `useState` dans `App.jsx`. Conséquences : bouton retour du navigateur = sortie de l'app ; F5 = retour au dashboard ; impossible de partager/bookmarker « la facture F-2026-0042 » ; impossible d'ouvrir deux documents dans deux onglets ; le support ne peut pas dire « envoie-moi ton lien ». **Correction** : react-router (ou TanStack Router) avec routes `/devis/:id`, `/factures/:id`, `/clients/:id`, `/reglages/...`. C'est un prérequis à presque tout le reste (SEO, emails avec lien profond, portail client). Exemple de référence : Linear, où chaque objet a une URL courte copiable. |
| **Sidebar auto-réduite en mode éditeur** | ✅ Bon | Le rail qui se replie à l'entrée de l'éditeur et se restaure à la sortie est un détail soigné. |
| **Deux entrées « Devis » et « Factures » pour le même écran `DocList`** | ⚠️ Moyen | Acceptable, mais le composant reçoit 14 props et les deux listes se partagent la même logique par `kind` — signe qu'un onglet unique « Documents » avec filtre serait plus simple. |
| **Pas de palette de commandes** | ⚠️ Moyen | Il existe un `SearchPanel`, mais pas de ⌘K global « chercher OU agir » (créer devis, aller aux réglages…). Standard 2026. |
| **Titres de pages gérés par un dictionnaire `TITLES`** | ℹ️ Mineur | Fonctionne, mais `document.title` n'est jamais mis à jour — tous les onglets s'appellent « OtaBill — Devis & Factures IA ». |

### 3.2 Temps pour accomplir les tâches clés (estimation sur lecture des flux)

| Tâche | Aujourd'hui | Meilleur concurrent | Cible |
|---|---|---|---|
| Créer un devis simple (client existant) | ~8-12 clics + saisie | Magic Heidi : ~30 s | 4 clics / <60 s |
| Créer un devis client nouveau | + modal client (12 champs affichés) | Abby : SIREN → tout auto-rempli | La recherche registre existe déjà : la mettre **en premier** dans la modal, saisie manuelle en repli |
| Envoyer le devis au client | **Impossible dans l'app** (télécharger PDF → messagerie perso) | FreshBooks : 1 clic, tracking d'ouverture | 1 clic + statut « vu » |
| Relancer une facture impayée | **Impossible** (aucune fonctionnalité) | Freebe : automatique J+3/J+10/J+30 | Automatique par défaut |
| Marquer une facture payée | 2-3 clics (menu statut + modal paiement) | Indy : automatique via banque | OK à court terme ; rapprochement bancaire à terme |
| Retrouver un document ancien | Recherche globale OK, mais la liste charge **tout** puis filtre côté client | — | Pagination serveur + filtres persistés dans l'URL |

### 3.3 Feedback, états, erreurs

- **Toasts** : un seul toast global, dont la tonalité est déduite de `toastMsg?.startsWith("Erreur")` (`App.jsx:365`). Fragile (un message d'erreur ne commençant pas par « Erreur » s'affiche en vert) et limité : pas de file, pas d'action « Annuler ». **Correction** : passer à un système `toast({ tone, action })` (sonner ou équivalent maison) avec undo sur suppression.
- **Pas d'undo nulle part.** Les suppressions passent par des modales de confirmation (bien), mais le pattern moderne (Linear, Gmail) est : action immédiate + toast « Annuler » pendant 5 s. Moins de friction, même sécurité.
- **Pas d'autosave dans les éditeurs.** Un devis en cours de rédaction est perdu sur fermeture d'onglet/crash. Les éditeurs étant l'endroit où l'utilisateur passe le plus de temps, c'est le premier endroit où en mettre (brouillon local + `beforeunload`).
- **États de chargement** : `AppLoader` global au boot (bien), mais le chargement initial rate silencieusement — `loadAll()` catch l'erreur en `console.error` et l'app s'affiche **vide** comme si l'utilisateur n'avait aucune donnée. Un utilisateur avec un backend momentanément indisponible croit avoir tout perdu. ⛔ **Correction** : état d'erreur explicite avec bouton réessayer.
- **États vides** : à vérifier écran par écran, mais aucun composant `EmptyState` partagé n'existe dans `components/`. Chaque liste gère (ou pas) son vide localement.
- **Erreurs API** : les messages backend sont bien en français et propagés (`api.js` extrait `data.error` et `fieldErrors`) — bon. Mais côté éditeurs, plusieurs `catch` avalent l'erreur ou la renvoient à un simple toast sans contexte de champ.

### 3.4 Onboarding

- **Inexistant.** Après login : dashboard. Aucun guidage « complétez votre profil entreprise » (pourtant le backend **exige** 8 champs profil via `validateProfessionalProfile` avant de pouvoir modifier son profil — l'utilisateur le découvre en erreur 422), aucune checklist, aucune donnée d'exemple, aucun tour.
- Le blocage 422 sur `PUT /auth/me` est un piège UX : un utilisateur Google fraîchement inscrit a un profil vide, et **toute** modification de profil échoue tant que les 8 champs obligatoires ne sont pas remplis d'un coup. Il faut un mode « profil incomplet » guidé, pas une validation-couperet.
- **Correction** : checklist d'activation persistante (profil ✓, premier client ✓, premier devis ✓, premier envoi ✓) — pattern Abby/Notion — avec la métrique « % d'utilisateurs ayant envoyé un document en J+1 ».

### 3.5 Accessibilité

| Constat | Gravité |
|---|---|
| ~60 attributs `aria-*` sur toute l'app, concentrés sur la landing et quelques composants ; les écrans métier (Dashboard, éditeurs, listes) en sont presque dépourvus | ⛔ |
| Beaucoup de contrôles custom en `div onClick` / CSS maison (segments, chips, dropdowns de statut) sans rôle, sans gestion clavier documentée — Radix n'est utilisé que sur une partie des primitives | ⛔ |
| `outline`/`:focus-visible` : 3 occurrences dans `index.css`, rien dans `p1-lists.css` — la navigation clavier est probablement invisible sur la majorité des écrans | ⚠️ |
| Aucune vérification de contraste automatisée ; le thème sombre par défaut avec textes `--text-subtle` sur fonds translucides est un terrain classique d'échecs WCAG AA | ⚠️ |
| Aucun test axe/lighthouse en CI | ⚠️ |

**Correction** : audit axe-core sur les 6 écrans principaux, migration des contrôles interactifs vers les primitives Radix déjà présentes dans le projet, règle CI Lighthouse a11y ≥ 90. Référence : Stripe Dashboard, entièrement pilotable au clavier.

### 3.6 Responsive & mobile

- Une `MobileTabBar` existe (bien), mais les éditeurs de devis/facture avec aperçu PDF côte à côte sont intrinsèquement desktop. Aucun media query stratégique n'apparaît dans les éditeurs pour un mode mobile « formulaire seul, aperçu en modal ».
- Le cas d'usage mobile n°1 (consulter « qui ne m'a pas payé » + relancer en 2 taps) n'existe pas puisque les relances n'existent pas.
- Verdict : responsive « défensif » (ça ne casse pas) plutôt que « conçu » (ça sert un usage). Revolut/Abby montrent la cible.

### 3.7 Dark mode

- Implémenté via `data-theme` + variables CSS, par défaut **sombre**. Correct techniquement.
- Point discutable : le défaut sombre pour un outil de gestion visé freelances non-tech est un choix d'esthète, pas d'usage — la plupart des concurrents ouvrent en clair. Recommandation : `prefers-color-scheme` comme défaut, toggle persisté (déjà persisté ✓).
- Le PDF, lui, est toujours clair — l'aperçu PDF dans une UI sombre crée un contraste violent ; prévoir un fond intermédiaire autour de l'aperçu.

### 3.8 Charge cognitive et frictions diverses

- **~50 réglages PDF** (`DocumentSettings` : 40+ colonnes) exposés à l'utilisateur. C'est un aveu d'indécision design transformé en travail pour l'utilisateur. Les meilleurs produits offrent 3-5 thèmes finis + logo + couleur. Garder la puissance en « réglages avancés » repliés, mais le chemin par défaut doit être : choisir un thème, terminé.
- **Doubles statuts linguistiques** (`envoyée`/`envoyé`, `payée`/`payé` tous deux valides côté API, ~5 variantes testées côté front avec des `Set` recopiés dans 3 fichiers) : source de bugs de filtrage/KPI et signal d'un modèle de données flou (§7).
- **Modal client : 12+ champs** affichés d'emblée. La recherche registre (excellente) devrait être l'écran 1, le formulaire manuel l'écran 2.
- Le champ conditions de paiement est du **texte libre** (« 30 % à la commande… ») jamais interprété : l'échéance n'est pas calculée (documenté comme dette dans `business-rules.md`). L'utilisateur saisit deux fois la même information (texte + dueDate manuelle).

---

## 4. Audit UI

### 4.1 Vue d'ensemble

L'intention visuelle est réelle : glassmorphism discret, dégradés de marque, hero cards, mascotte, motion. Le problème n'est pas le goût, c'est **l'industrialisation** : le style vit dans des chaînes de caractères CSS par page et 590 blocs `style={{}}`, pas dans le Design System pourtant présent dans le repo.

| Critère | Note /10 | Commentaire |
|---|---|---|
| Hiérarchie visuelle | 7 | Les heros de page et cards structurent bien ; densité correcte. |
| Typographie | 7 | Geist + Geist Mono, échelle cohérente, letter-spacing négatif maîtrisé. Manque : `font-variant-numeric: tabular-nums` sur **tous** les montants et tableaux (essentiel facturation). |
| Couleur | 6 | Tokens sémantiques définis (`--brand`, `--text-body`…) mais gradients codés en dur dans les pages (`Dashboard.jsx:67-71` : `#16B57F`, `#F0506A`… en littéral, en contradiction directe avec la convention n°3 du CLAUDE.md). |
| Espacements/alignements | 6 | `--gap`/`--pad` utilisés, mais chaque page redéfinit ses classes (`.card`, `.seg`, `.icBtn` réécrits dans `PANELS_CSS`, `AIQ_CSS`…) : dérives d'alignement garanties dans le temps. |
| Icônes | 7 | Lucide + `Icons.jsx` maison : cohérent. Deux sources d'icônes = à surveiller. |
| Illustrations/marque | 8 | Mascotte Otarie, lockups, landing avec parallaxe : au-dessus du marché. |
| Consistance inter-écrans | 4 | Chaque page embarque son propre CSS-in-string. Les boutons, chips, segments existent en 3-4 variantes légèrement différentes. |
| Sentiment premium | 6 | Landing : oui. App : presque — trahie par les incohérences de composants et l'absence de skeleton loaders. |

### 4.2 Problèmes structurels

1. **Le Design System n'est pas consommé.** `OtaBill Design System/` (tokens, composants, ui_kits) coexiste avec `src/data/theme.js` (legacy), `src/styles/p0-foundations.css`, `src/styles/p1-lists.css` **et** les constantes CSS par page. Quatre sources de vérité. La doc elle-même l'admet (« P1+ pas encore migrées »). Tant que la migration n'est pas finie, chaque nouvel écran augmente la dette. **Correction** : geler toute nouvelle page tant que Button/Card/Badge/Input/Table ne sont pas des composants uniques importés partout ; supprimer `theme.js`.
2. **590 `style={{}}`** : pas de purge, pas de réutilisabilité, pas de theming fiable, diffs illisibles. Tailwind est installé (`tailwind.config.js`, shadcn configuré via `components.json`) mais visiblement peu utilisé dans les pages. Choisir : soit Tailwind + shadcn partout, soit CSS modules du DS — pas les trois.
3. **CTA** : le bouton principal gradient est réussi, mais on trouve des CTA concurrents de même poids sur un même écran (hero dashboard + quick actions). Règle : un seul CTA primaire par écran.
4. **Tableaux financiers** : pas d'alignement droit systématique des montants, pas de tabular-nums, pas de total en pied de liste visible en permanence. Référence : Stripe (chaque table de montants est alignée, monospacée, sommée).
5. **Prototypes livrés en production** : `public/prototypes/refonte/*` (JSX + HTML complet de la refonte) est servi statiquement à quiconque devine l'URL. Bloat + fuite de travail design. À sortir du build.

---

## 5. Audit fonctionnel

### 5.1 Fonctionnalités existantes — évaluation

| Fonctionnalité | Utilité | Qualité | Améliorations prioritaires |
|---|---|---|---|
| Auth email + Google | Indispensable | Bonne (state cookie OAuth, comptes liés) | Reset mot de passe (absent ⛔), vérification email, 2FA |
| Clients + registres FR/CH | Forte, différenciante | Bonne | Mettre la recherche registre en entrée de flux ; champs adresse complets sur PDF |
| Devis (CRUD, statuts, subtitle, PJ) | Cœur | Correcte | Duplication de devis (absente !), versions/révisions, validité avec expiration auto |
| Conversion devis→facture | Cœur | Bonne (1:1 garanti en base) | Factures d'acompte (30 % à la commande est dans le seed mais impossible à facturer !), factures partielles, situation |
| Factures (statuts, paiement) | Cœur | Moyenne | Statuts normalisés, échéance calculée, **envoi**, avoir/note de crédit (absent — légalement nécessaire pour annuler), récurrence |
| PDF (WeasyPrint + ~50 réglages) | Forte | Bonne techniquement, sur-configurable | 3-5 thèmes finis ; Factur-X ; QR-facture CH ; numérotation visible des pages |
| Mémoire de prestations | Forte, originale | Bonne | La transformer en « catalogue » éditable + suggestions IA de prix marché |
| Dashboard + Suivi financier | Moyenne | Correcte | KPI faux si statuts hétérogènes (cf. `Set` de variantes) ; ajouter prévisionnel de trésorerie |
| Assistant IA (draft devis, lignes) | Différenciant en promesse | Faible en vécu (latence, pas de streaming) | §6 |
| Recherche globale | Moyenne | Correcte | Indexation numéro+libellés de lignes ; ⌘K |
| Admin (stats, users, suspension, audit log) | Interne | Bonne (testée) | Appliquer la suspension aux sessions (§10) |
| Pièces jointes devis | Moyenne | Cassée en prod (nginx 1 Mo, §7) | Réparer ; étendre aux factures (justificatifs) |

**Simplifications possibles** : fusionner les 2 pages listes en une (filtre), réduire les réglages PDF exposés, normaliser les statuts en enum unique, supprimer le moteur jsPDF client (2 000+ lignes mortes dès que la preview passe par pdf-service).

**Automatisations manquantes évidentes** : échéance calculée depuis les conditions, passage auto « envoyé→impayé » à J+1 du terme (aujourd'hui déduit à l'affichage seulement), relances, récurrence, numérotation de l'exercice avec verrouillage.

### 5.2 Catalogue d'idées (par catégorie, avec scoring)

Légende — **Diff.** : 🟢 facile (<1 sem) / 🟡 moyen (1-4 sem) / 🔴 lourd (>1 mois). **Impact** : 💰💰💰 fort. **Prio** : P0 (bloquant marché) → P3. **V** : MVP ou Avancé.

#### Facturation (le socle)

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Envoi de facture/devis par email depuis l'app (copie à soi, message par défaut) | Boucle le job principal | 🟡 | 💰💰💰 | **P0** | MVP |
| Statut « vu » (pixel/lien de tracking d'ouverture) | Le freelance sait quand relancer | 🟡 | 💰💰 | P1 | MVP |
| Avoirs / notes de crédit | Obligation légale pour corriger | 🟡 | 💰💰💰 | **P0** | MVP |
| Factures d'acompte et de solde liées au devis | Cas réel n°1 des presta longues | 🟡 | 💰💰💰 | P1 | MVP |
| Factures récurrentes (abonnements, forfaits mensuels) | Revenu récurrent du freelance = rétention de l'outil | 🟡 | 💰💰💰 | P1 | MVP |
| Duplication d'un devis/facture | Gain de temps évident, quasi gratuit | 🟢 | 💰💰 | **P0** | MVP |
| Échéance calculée depuis les conditions (à réception, 30 j, 30 j fin de mois) | Supprime une double saisie et les erreurs | 🟢 | 💰💰 | **P0** | MVP |
| Verrouillage des factures émises (immutabilité + avoir pour corriger) | Conformité FR | 🟡 | 💰💰💰 | **P0** | MVP |
| Factur-X / e-invoicing (réforme FR 2026-2027), raccordement PDP | Fenêtre stratégique majeure | 🔴 | 💰💰💰 | **P0** (si FR) | MVP |
| QR-facture suisse (Swiss QR bill) | Indispensable en CH depuis 2020 | 🟡 | 💰💰💰 | **P0** (si CH) | MVP |
| Multi-TVA par ligne (taux 0/2,1/5,5/10/20 FR ; 2,6/3,8/8,1 CH) | Aujourd'hui : 20 % en dur par détection de chaîne | 🟡 | 💰💰💰 | **P0** | MVP |
| Remises (ligne et globale, % et montant) | Basique attendu | 🟢 | 💰💰 | P1 | MVP |
| Multi-devise réelle (taux du jour, montant devise + contre-valeur) | Freelances à clients étrangers | 🟡 | 💰 | P2 | Avancé |
| Bons de commande / bulletins de livraison | Artisans, e-commerce | 🟡 | 💰 | P3 | Avancé |
| Pénalités de retard auto (taux légal + indemnité 40 €) | Conformité mentions + dissuasion | 🟢 | 💰 | P2 | MVP |

#### Relances & recouvrement

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Relances email automatiques (J-3 avant échéance, J+3, J+10, J+30, ton croissant) | LA feature qui vend l'abonnement | 🟡 | 💰💰💰 | **P0** | MVP |
| Séquences personnalisables par client | Ménager les bons clients | 🟢 (après relances) | 💰💰 | P1 | Avancé |
| Rédaction IA du message de relance selon l'historique | Différenciant naturel avec Otarie | 🟢 | 💰💰 | P1 | MVP |
| Tableau « impayés » avec âge de la créance (aging report 30/60/90) | Pilotage cash | 🟢 | 💰💰 | P1 | MVP |
| Escalade recouvrement (partenaire type Rubypayeur/GCollect) | Monétisation par apport d'affaires | 🟡 | 💰 | P3 | Avancé |
| Relance SMS/WhatsApp | Taux de lecture supérieur | 🟡 | 💰 | P3 | Avancé |

#### Paiement

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Lien de paiement Stripe sur chaque facture (CB, virement, Apple Pay) | Paiement 2× plus rapide ; revenu par commission | 🟡 | 💰💰💰 | **P0** | MVP |
| Page facture hébergée (le client voit, télécharge, paie — sans compte) | Prérequis du lien de paiement, remplace le PDF-pièce-jointe | 🟡 | 💰💰💰 | **P0** | MVP |
| Acompte payable en ligne à l'acceptation du devis | Ferme la vente immédiatement | 🟡 | 💰💰💰 | P1 | Avancé |
| Rapprochement bancaire (open banking : Bridge/Powens/GoCardless) → « payé » auto | Supprime le pointage manuel | 🔴 | 💰💰💰 | P1 | Avancé |
| Prélèvement SEPA récurrent (GoCardless) | Pour les forfaits mensuels | 🟡 | 💰💰 | P2 | Avancé |
| TWINT (CH) | Standard de paiement suisse | 🟡 | 💰💰 (CH) | P1 si CH | Avancé |

#### Devis & signature

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Acceptation en ligne du devis (page hébergée + case + signature dessinée + horodatage + IP) | Supprime l'impression/scan ; accélère la signature | 🟡 | 💰💰💰 | **P0** | MVP |
| Expiration automatique des devis (validité 30 j → statut « expiré » + relance) | Crée l'urgence, nettoie le pipe | 🟢 | 💰💰 | P1 | MVP |
| Options/variantes dans le devis (lignes cochables par le client) | Upsell intégré — pattern HoneyBook | 🔴 | 💰💰 | P2 | Avancé |
| Versions de devis (v1, v2 après négo, historique) | Traçabilité des négociations | 🟡 | 💰 | P2 | Avancé |
| Signature qualifiée (eIDAS via prestataire) pour les gros contrats | Marchés B2B exigeants | 🔴 | 💰 | P3 | Avancé |

#### Clients & CRM

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Timeline par client (devis, factures, emails, paiements, notes) | Vue à 360° avant un appel | 🟡 | 💰💰 | P1 | MVP |
| Notes et tags sur client | Basique attendu | 🟢 | 💰 | P1 | MVP |
| Santé client : CA cumulé, délai moyen de paiement, taux d'acceptation | Détecter les mauvais payeurs | 🟢 | 💰💰 | P1 | MVP |
| Pipeline prospects (kanban : contact → devis → signé) | Remplace le Trello d'à côté | 🟡 | 💰💰 | P2 | Avancé |
| Import CSV/vCard de clients | Migration depuis l'ancien outil = activation | 🟢 | 💰💰 | P1 | MVP |
| Portail client (historique docs, paiements, infos à jour) | Différenciant FR/CH — Zoho le prouve | 🔴 | 💰💰 | P2 | Avancé |
| Multi-contacts par client (compta + décideur) | Envoyer la facture à la bonne boîte | 🟢 | 💰 | P2 | MVP |

#### Emails

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Infrastructure email transactionnelle (Resend/Postmark, domaine dédié, DKIM) | Prérequis de tout le reste | 🟡 | 💰💰💰 | **P0** | MVP |
| Templates d'email par type (devis, facture, relance N) éditables | Ton personnel conservé | 🟢 | 💰💰 | P1 | MVP |
| Envoi « au nom de » avec reply-to freelance, puis domaine personnalisé | Délivrabilité + image pro | 🟡 | 💰💰 | P1→P2 | MVP→Av. |
| BCC automatique vers une adresse compta | Habitude installée des indépendants | 🟢 | 💰 | P2 | MVP |
| Historique des emails envoyés par document (envoyé/ouvert/cliqué) | Preuve en litige + timing de relance | 🟡 | 💰💰 | P1 | MVP |

#### Dépenses, banque, comptabilité (extension naturelle)

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Saisie de dépenses avec photo de justificatif + OCR | Ouvre le « vrai » P&L du freelance | 🔴 | 💰💰 | P2 | Avancé |
| Livre des recettes auto (obligation micro-BNC/BIC) | Conformité micro FR gratuite à produire | 🟢 (dérivé des factures) | 💰💰 | P1 si FR | MVP |
| Estimation URSSAF / charges en temps réel | Le « combien il me reste vraiment » — force de Freebe/Indy | 🟡 | 💰💰💰 | P1 si FR | Avancé |
| Suivi seuil de franchise TVA avec alerte à 80 % | Évite une catastrophe fiscale à l'utilisateur | 🟢 | 💰💰 | P1 si FR | MVP |
| Export comptable (FEC, CSV expert-comptable, Pennylane/Tiime bridge) | Le comptable devient prescripteur | 🟡 | 💰💰 | P1 | MVP |
| Décompte TVA CH (méthode taux de la dette fiscale nette) | Équivalent suisse | 🟡 | 💰💰 (CH) | P1 si CH | Avancé |

#### Dashboard, reporting, analytics

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Prévisionnel de trésorerie (encaissements attendus par échéance) | Question n°1 du freelance : « je tiens jusqu'à quand ? » | 🟡 | 💰💰 | P1 | MVP |
| Comparaison N vs N-1, objectif annuel de CA paramétrable | Motivation + pilotage | 🟢 | 💰 | P2 | MVP |
| Répartition CA par client (dépendance économique > 40 % = alerte) | Conseil à valeur ajoutée | 🟢 | 💰 | P2 | MVP |
| Délai moyen de paiement global et par client | Pilote les relances | 🟢 | 💰💰 | P1 | MVP |
| Rapport mensuel PDF/email automatique (« votre mois ») | Rétention par email — pattern Revolut | 🟡 | 💰💰 | P2 | Avancé |
| Export Excel/CSV de toutes les listes | Demande récurrente universelle | 🟢 | 💰💰 | P1 | MVP |

#### Notifications & automatisation

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Centre de notifications in-app (devis accepté, facture vue, paiement reçu) | Boucle d'engagement | 🟡 | 💰💰 | P1 | MVP |
| Notifications email/push configurables | Ramène dans le produit | 🟡 | 💰💰 | P1 | MVP |
| Règles no-code « quand X alors Y » (devis accepté → facture d'acompte + email) | Pattern HoneyBook, différenciant fort | 🔴 | 💰💰 | P3 | Avancé |
| Digest hebdo « à faire » (devis sans réponse 7 j, factures à relancer) | Proactivité = valeur perçue | 🟢 | 💰💰 | P1 | MVP |

#### Documents, templates, personnalisation

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| 3-5 thèmes PDF finis, prévisualisables, au lieu de 50 réglages | Résultat premium sans effort | 🟡 | 💰💰 | P1 | MVP |
| Bibliothèque de CGV types par métier (dev, design, conseil, artisan) | Lève un blocage juridique réel | 🟢 | 💰💰 | P2 | MVP |
| Templates de devis complets réutilisables (pas seulement des lignes) | Devis récurrents en 10 s | 🟢 | 💰💰 | P1 | MVP |
| Papier à en-tête personnalisé (marges, fond) | Marque du freelance | 🟡 | 💰 | P3 | Avancé |
| Pièces jointes sur factures + CGV auto-annexées au PDF | Complétude contractuelle | 🟢 | 💰 | P2 | MVP |

#### Équipe & collaboration

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Multi-utilisateurs par compte (assistant·e, associé) avec rôles | Débloque le segment agences 2-10 | 🔴 | 💰💰 | P2 | Avancé |
| Accès expert-comptable en lecture seule | Canal d'acquisition B2B2C | 🟡 | 💰💰 | P2 | Avancé |
| Commentaires internes sur documents | Coordination légère | 🟢 | 💰 | P3 | Avancé |

#### API, intégrations, marketplace

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| API publique + clés API + docs (style Stripe) | Ouvre les intégrations et le segment tech | 🔴 | 💰💰 | P2 | Avancé |
| Webhooks sortants (facture.payée, devis.accepté) | Prérequis Zapier/Make | 🟡 | 💰💰 | P2 | Avancé |
| Zapier/Make officiels | Longue traîne d'automatisations sans dev | 🟡 | 💰 | P3 | Avancé |
| Import depuis concurrents (Freebe, Abby, Henrri : CSV) | Réduit le coût de switch entrant | 🟡 | 💰💰 | P1 (au lancement) | MVP |
| Intégration calendrier/time-tracking (Google Cal, Toggl) → lignes de facture | Facturation au temps | 🔴 | 💰 | P3 | Avancé |

#### Mobile & offline

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| PWA installable (manifest + service worker + cache lecture) | 80 % du bénéfice d'une app native pour 5 % du coût | 🟡 | 💰💰 | P1 | MVP |
| Création de facture optimisée mobile (3 écrans max) | Facturer depuis le chantier/le train | 🟡 | 💰💰 | P1 | MVP |
| Notifications push (paiement reçu 🎉) | Le moment de joie du produit | 🟡 | 💰💰 | P2 | Avancé |
| Mode offline avec file de synchronisation | Artisans en zone blanche | 🔴 | 💰 | P3 | Avancé |
| Scan de carte de visite → client (OCR) | Salon pro, networking | 🟡 | 💰 | P3 | Avancé |

#### Sécurité & conformité (fonctionnel)

| Idée | Bénéfice | Diff. | Impact | Prio | V |
|---|---|---|---|---|---|
| Reset de mot de passe par email | Hygiène minimale | 🟢 | 💰💰💰 | **P0** | MVP |
| Vérification d'email à l'inscription | Délivrabilité + anti-abus | 🟢 | 💰💰 | P1 | MVP |
| 2FA TOTP | Données financières = attentes élevées | 🟡 | 💰 | P2 | MVP |
| Export RGPD complet + suppression de compte en self-service | Obligation légale | 🟡 | 💰💰 | P1 | MVP |
| Journal d'activité utilisateur (connexions, exports) | Confiance + forensics | 🟢 | 💰 | P2 | Avancé |

*(L'audit IA §6 ajoute ~40 idées supplémentaires ; la vision §12 en ajoute une vingtaine de plus long terme.)*

---

## 6. Audit IA

### 6.1 État des lieux — sévère

- **11 outils enregistrés dans le registre (`tools/index.ts`), 2 exposés** (`draft_devis` via `/ai/draft-devis`, suggestions de lignes via `/ai/line`). `createQuote`, `improveQuote`, `estimatePrice`, `createInvoiceFromQuote`, `createClient`, `findClient`, `searchDocuments`, `generateEmail`, `analyzeDashboard`, `generatePdf` sont du code mort ou quasi. L'infrastructure d'agent existe, l'agent n'existe pas.
- **Ollama/Hermes 3 auto-hébergé, appel unique non-streamé, timeout 120 s, `num_predict: 1400`.** Conséquences vécues : 10 à 120 secondes d'attente derrière des messages rotatifs (« Otarie réfléchit… »), qualité de génération d'un modèle 8B local sur des tâches de structuration tarifaire, et un serveur GPU/CPU à opérer soi-même. Le produit s'appelle « Devis & Factures IA » : c'est aujourd'hui sa partie la plus faible.
- **Pas de conversation.** L'« Assistant » est un formulaire prompt→brouillon, sans suivi (« ajoute une ligne de maintenance », « baisse le total à 3 000 € »). Le tool registry permettrait un vrai agent multi-tours ; rien ne l'utilise.
- **Pas de contexte utilisateur dans la génération.** Le draft ignore la mémoire de prestations (`LineSuggestion` : les vrais prix pratiqués par l'utilisateur !) alors que c'est l'or du produit. Un devis généré devrait s'appuyer d'abord sur les prix historiques de l'utilisateur, ensuite sur le modèle.

**Recommandation structurante** : passer sur une API LLM hébergée (avec streaming) pour la qualité et la latence, en gardant Ollama en option « souveraineté » si c'est un argument commercial assumé. Sans streaming ni multi-tours, l'IA restera une démo.

### 6.2 Idées IA (Product Manager IA)

#### Génération & rédaction

| Idée | Détail | Prio |
|---|---|---|
| Devis conversationnel multi-tours | « Ajoute la maintenance », « passe en 3 lots » — l'agent modifie le brouillon en place | P1 |
| Prix suggérés depuis l'historique perso | `LineSuggestion` (min/max/moyenne) injecté dans le prompt ; « tu factures d'habitude 450 €/j » | **P0 IA** — quasi gratuit et différenciant |
| Rédaction des descriptions de lignes | Une ligne « logo » → description pro de 2 phrases | P1 (existe en partie via `/ai/line`) |
| Emails générés : envoi de devis, relances graduées, remerciement de paiement | Ton configurable (cordial→ferme) ; l'outil `generateEmail` existe déjà, non branché | P1 |
| Traduction du devis (EN/DE/IT) | Clients internationaux ; le suisse a besoin de DE/IT nativement | P2 |
| CGV générées par métier + pays | Avec disclaimer juridique | P2 |
| Réponse à appel d'offres → devis structuré | Coller le brief du client, obtenir lots et chiffrage | P2 |

#### Lecture & extraction (OCR/document intelligence)

| Idée | Détail | Prio |
|---|---|---|
| Email client collé → devis pré-rempli | Extraction du besoin, du budget évoqué, du nom | P1 |
| OCR de justificatifs de dépenses (photo → montant, TVA, catégorie) | Socle du module dépenses | P2 |
| Import d'anciennes factures PDF (concurrent) → historique reconstruit | Migration sans friction = acquisition | P2 |
| Lecture des virements reçus (relevé PDF/CSV) → rapprochement proposé | Avant l'open banking | P2 |
| Carte de visite / signature d'email → fiche client | Complète la recherche registre | P3 |

#### Analyse, prédiction, détection

| Idée | Détail | Prio |
|---|---|---|
| Détection d'anomalies avant envoi | « Total ≠ somme des lignes », « TVA incohérente avec ton régime », « client sans adresse = facture non conforme », « prix 3× sous ton habitude » | P1 — la confiance, argument n°1 |
| Score de risque de retard de paiement par client | Basé sur l'historique des délais | P2 |
| Prédiction de trésorerie (encaissements probables pondérés) | Version IA du prévisionnel | P2 |
| Suggestion du meilleur moment de relance | Jour/heure selon les ouvertures passées | P3 |
| Analyse du taux d'acceptation par niveau de prix | « Tes devis > 5 000 € signent 2× moins : propose des lots » | P2 |
| Alerte dépendance client / saisonnalité | Coaching business proactif | P3 |
| Benchmark de prix anonymisé inter-utilisateurs (« les devs facturent 500-650 €/j dans ta région ») | Effet réseau de données — personne ne l'a en FR/CH | P2, différenciant majeur |

#### Copilote & automatisation

| Idée | Détail | Prio |
|---|---|---|
| Brancher les 9 outils dormants en agent unique (« Otarie, facture la maintenance de mars à Dupont ») | L'infra existe déjà | P1 |
| Relances entièrement déléguées (« gère mes impayés ») avec approbation | IA + workflow | P2 |
| Réponses aux questions data (« combien m'a rapporté Durand en 2025 ? ») | `analyzeDashboard`/`searchDocuments` déjà écrits | P1 |
| Assistant de closing : détecte devis « envoyé » sans réponse > 7 j et propose l'action | Digest hebdo intelligent | P1 |
| Catégorisation auto des prestations (taxonomie du catalogue) | Nettoie la mémoire de prestations | P3 |

---

## 7. Audit technique

### 7.1 Architecture — points forts

- Séparation nette SPA / API / pdf-service / DB ; le pdf-service Python isolé avec fixtures et tests est une bonne décision (le PDF est le livrable du produit, il mérite un service).
- Backend TS strict, JSON Schema sur les corps de requête avec `additionalProperties: false` quasi partout, erreurs Prisma centralisées (`prismaError`), logs pino avec request-id propagé en header : sérieux.
- 13 fichiers de tests backend ciblant les bons sujets : tenant isolation, sécurité, sessions, admin, numérotation, OAuth. C'est rare à ce stade et ça vaut de l'or.

### 7.2 Problèmes majeurs

| # | Problème | Preuve | Correction |
|---|---|---|---|
| 1 | **Incohérence nginx/backend sur les uploads** : `client_max_body_size 1m` (`nginx.conf:28`) alors que la route PJ accepte 15 Mo (`devis.ts:104`). En prod, toute PJ > ~750 Ko (base64 +33 %) reçoit un 413 nginx, jamais le message propre du backend | `nginx.conf` vs `devis.ts` | `client_max_body_size 16m;` scoped à la location des attachments (ou passer l'upload en multipart + presigned storage) |
| 2 | **Aucune pagination** : `GET /devis`, `/factures`, `/clients` renvoient tout, avec lignes et client inclus ; le front charge les 3 listes au boot dans le state React et filtre en mémoire | `App.jsx:95-112`, routes | Pagination cursor + chargement à la demande par écran ; c'est un chantier front (state par page) autant que back |
| 3 | **Trois moteurs PDF** : `src/utils/generatePdf.js` (jsPDF, « supersédé » mais toujours livré avec ses polices Manrope embarquées en JS), pdf-service WeasyPrint, plus `pdfRender/pdfRaster/bulkPdf` côté client. Deux ADR se contredisent (001 : client-side ; 002 : serveur) | `docs/decisions/` | Trancher (WeasyPrint), supprimer jsPDF + fonts (gain de bundle massif), régénérer l'aperçu via `/preview-pdf` avec debounce |
| 4 | **Statuts en chaînes libres avec variantes de genre** : `VALID_FACTURE_STATUSES = ["brouillon","envoyée","envoyé","payée","payé","impayé"]` ; le front teste jusqu'à 5 variantes (`paye`,`paid`,`réglée`…) dans 3 fichiers | `factures.ts:41`, `Dashboard.jsx:37-79` | Enum Prisma (`DRAFT/SENT/PAID/OVERDUE/CANCELLED`) + migration de données + libellés FR au rendu uniquement |
| 5 | **`date`/`due` stockés en `String`** sur Devis/Facture (le `dueDate DateTime` coexiste) : tri/filtre SQL par date impossible proprement, double source de vérité | `schema.prisma:241,294` | Migrer vers `DateTime` ; champ texte seulement pour les conditions |
| 6 | **Frontend sans types ni tests ni lint en CI** : JSX pur, aucun test unitaire/E2E, la CI ne fait que `npm run build` | `.github/workflows/ci.yml` | ESLint + vitest sur les utils (dashboardStats, documentSettings) + 3 parcours Playwright (login, créer devis, convertir) ; migration TS progressive des utils |
| 7 | **Erreur de chargement initiale silencieuse** : échec de `loadAll()` → app vide sans message | `App.jsx:107-111` | État d'erreur + retry |
| 8 | **PJ stockées en `Bytes` dans PostgreSQL** : backups DB gonflés, mémoire (le fichier transite en base64 dans le JSON) | `schema.prisma:263` | Acceptable < 1 000 users ; prévoir S3/R2 + URL signées avant d'étendre aux factures |
| 9 | **Caches/état en mémoire process** (rate limit PDF `Map`, cache registre) : perdus au restart, faux avec 2 replicas | `app.ts:43` | OK mono-instance ; documenter la contrainte, Redis le jour du scale-out |
| 10 | **Pas d'observabilité** : aucun Sentry/uptime/APM/métriques ; les erreurs front n'existent nulle part | — | Sentry front+back (1 h de travail, ROI immédiat), UptimeRobot, dashboards pino→Loki plus tard |
| 11 | **Prisma sans pooling documenté ni stratégie de migration à chaud** ; docker-compose mono-serveur sans backups automatisés du volume Postgres | `docker-compose.yml` | `pg_dump` quotidien chiffré vers stockage externe + test de restauration ; c'est un produit de facturation : perdre la base = tuer les clients |
| 12 | Divers : `devisai-mvp.jsx` mort à la racine ; prototypes dans `public/` ; `localStorage.otabill_user` non nettoyé pour l'IBAN ; recherche `like` inutilisée (`search.ts:18`) ; Google Fonts en runtime (perf + RGPD) | — | Nettoyage 1 journée |

### 7.3 Préparation à la croissance (ordre de bataille)

1. **Maintenant (fondation)** : pagination API, enums de statuts, dates typées, backups automatisés + restauration testée, Sentry.
2. **Avant 1 000 utilisateurs** : stockage objet pour les fichiers, Redis (sessions de rate-limit, cache registre), file de jobs (BullMQ) pour emails/relances/PDF lourds, environnement de staging, migration TS du front.
3. **Avant 10 000** : découpage lecture/écriture DB si besoin, CDN devant le front, multi-instance backend (stateless déjà presque acquis), SLO + alerting.

---

## 8. Audit SEO

Verdict : **le SEO n'existe pas**, et l'architecture actuelle l'empêche structurellement.

| Constat | Preuve | Correction |
|---|---|---|
| SPA client-only : la landing est rendue en JS dans le même bundle que l'app, servie uniquement à l'état non-authentifié de la racine | `App.jsx:130-139` | Extraire le site marketing en site statique/SSR (Astro ou Next) sur `otabill.com`, app sur `app.otabill.com`. Non négociable pour exister sur Google |
| Une seule balise : `<title>` ; pas de meta description, pas d'Open Graph, pas de Twitter card, pas de canonical | `index.html` | Métas complètes + OG image de marque (la mascotte s'y prête) |
| Pas de `robots.txt`, pas de `sitemap.xml` | `public/` | Ajouter avec le site marketing |
| Aucune donnée structurée (schema.org `SoftwareApplication`, `FAQPage`, `Offer`) | — | Sur le site marketing |
| Pas d'URLs → pas de pages → pas de mots-clés | §3.1 | Pages piliers : « logiciel devis facture freelance », « facture auto-entrepreneur », « QR-facture suisse », « Factur-X 2026 » (requête en explosion cette année !), comparateurs « OtaBill vs Freebe/Abby », modèles gratuits de facture/devis (aimants à trafic prouvés — c'est ainsi que Zervant et Facture.net acquièrent) |
| Google Fonts chargées en runtime depuis fonts.googleapis.com : latence LCP + transfert d'IP hors consentement (jurisprudence RGPD allemande) | `index.html:8-10` | Self-host des woff2 (`@fontsource/geist`), `font-display: swap` |
| Poids : bundle unique avec jsPDF + polices Manrope encodées JS + pdfjs + recharts + framer-motion ; images landing en PNG lourds mélangés à du webp | `package.json`, `public/landing/` | Code-splitting par route (dépend du router), suppression jsPDF (§7), conversion AVIF/WebP + `srcset` |
| Core Web Vitals : non mesurables ici, mais tout ce qui précède les condamne (LCP fonts+PNG, TBT bundle) | — | Budget Lighthouse en CI ≥ 90 sur le site marketing |

**Stratégie de contenu recommandée** (là où se gagnent les freelances) : générateur de factures gratuit sans compte (top acquisition), guides fiscaux par statut, calculateur de TJM, kit réforme e-invoicing 2026-2027. Le blog technique ne sert à rien pour cette cible ; les outils gratuits, si.

---

## 9. Audit conversion

Le funnel actuel : **Landing → (Inscription fermée)**. Fin de l'audit — presque.

| Étape | État | Problèmes | Correction |
|---|---|---|---|
| Landing | Belle (parallaxe, motion premium) | Ne **montre** pas le produit en action ; pas de pricing ; témoignages/preuve sociale absents ou non vérifiables ; un seul CTA qui mène à… | Vidéo/GIF du parcours « devis en 60 s » au-dessus de la ligne de flottaison ; pricing public (la cacher = perdre les comparateurs) ; compteurs honnêtes (« 1 240 factures générées ») |
| Inscription | **Fermée** (`RegisterClosed`) en attendant Stripe | Chaque visiteur acquis aujourd'hui est perdu ; pire : il a vu le produit et se souviendra qu'il était fermé | Waitlist avec email + accès progressif a minima ; mieux : essai gratuit sans CB (le paiement Stripe peut attendre, pas l'acquisition) |
| Onboarding | Aucun (§3.4) | Time-to-value non mesuré, probablement > 10 min à cause du profil obligatoire 8 champs | Checklist d'activation ; pré-remplissage par recherche SIRET/UID du **propre** compte de l'utilisateur (la feature existe pour les clients !) |
| Activation | Non instrumentée | Aucun analytics produit | PostHog self-host ou Plausible + 5 événements : signup, profil complété, 1er devis, 1er envoi, 1er paiement reçu |
| Rétention | Aucun mécanisme | Pas d'email lifecycle, pas de digest, pas de notification | Digest hebdo + relances = les deux boucles qui ramènent l'utilisateur |
| Referral | Aucun | — | « Document généré avec OtaBill » en pied de PDF existe déjà (`footerText` par défaut) : en faire un lien UTM cliquable dans la version email/page hébergée — c'est le canal viral naturel du secteur (chaque facture est vue par un prospect B2B) |
| Pricing | Inexistant | — | Recommandation : gratuit ≤ N documents/mois avec pied de page OtaBill, Pro ~9-12 €/mois (relances, IA, personnalisation), commission optionnelle sur paiement en ligne. S'aligner sous Freebe (~12 €) au lancement |

**Où tu perds des utilisateurs aujourd'hui, dans l'ordre** : 1) inscription fermée (100 % de perte), 2) absence de reset mot de passe (perte définitive au premier oubli), 3) profil-couperet 422, 4) impossibilité d'envoyer un document (retour à l'ancien outil), 5) attente IA 60 s+ (abandon de la feature différenciante).

---

## 10. Audit sécurité

### 10.1 Points solides (au-dessus de la moyenne)

- Session en cookie **HttpOnly + SameSite=Lax + Secure (prod)**, pas de token en localStorage (le code a même une migration qui purge l'ancien `otabill_token`) ✅
- **Origin guard** sur toutes les méthodes mutantes `/api/*` + CORS strict avec interdiction de `*` en prod (`config.ts:21`) — mitigation CSRF correcte ✅
- Rate limiting : auth 10/min/IP, IA 20/min/user, PDF 30/min ✅
- bcrypt cost 12 ; message d'erreur de login indistinct (pas d'énumération d'emails au login) ✅
- Multi-tenant filtré par `userId` sur chaque requête et **testé** (`tenant.test.ts`, `security.test.ts`) ✅
- Upload : liste blanche MIME excluant SVG/HTML (XSS stocké), `nosniff`, CSP sandbox sur la livraison des PJ, taille bornée ✅
- OAuth Google : `state` en cookie HttpOnly avec TTL, refus des emails non vérifiés ✅
- Admin séparé (`requireAdmin` relit le rôle en base), audit log ✅
- JSON Schema `additionalProperties: false` : pas de mass assignment ✅

### 10.2 Failles et manques (par gravité)

| # | Constat | Gravité | Détail / correction |
|---|---|---|---|
| 1 | **Pas de reset de mot de passe** | ⛔ Haute (dispo/churn) | Aucune route reset. Flow token à usage unique + email (dépend de l'infra email P0) |
| 2 | **Suspension non appliquée aux sessions actives** | ⛔ Haute | `authenticate` (`app.ts:98-127`) ne vérifie que le JWT : un utilisateur `SUSPENDED` conserve l'accès jusqu'à 30 j (session glissante = potentiellement indéfiniment s'il reste actif !). Vérifier `status` dans `authenticate` (cache 60 s si souci de perf) ou introduire des sessions révocables en DB |
| 3 | **JWT sans révocation** : logout = suppression du cookie côté client, le token reste valide ; pas de rotation de secret possible sans déconnecter tout le monde | ⚠️ Moyenne | Table `Session` (id opaque en cookie, révocable) — plus simple et plus sûr que le JWT ici ; le JWT n'apporte rien en mono-service |
| 4 | **Mot de passe min 6 caractères**, pas de vérification de compromission ni de complexité | ⚠️ Moyenne | Min 8 + zxcvbn ou check HIBP ; 2FA TOTP ensuite |
| 5 | **Pas d'énumération au login, mais au register si** : `409 « Cet email est déjà utilisé »` sans rate-limit dédié à l'énumération | ℹ️ Faible | Acceptable (tout le monde fait ça), mais le rate limit IP 10/min aide déjà — garder |
| 6 | **Pas de CSP sur le frontend** ; `X-XSS-Protection` est un header déprécié (peut créer des vulnérabilités sur vieux navigateurs) | ⚠️ Moyenne | CSP stricte (`default-src 'self'` + nonce pour les styles inline — encore un argument contre les 590 `style={{}}`), retirer X-XSS-Protection, ajouter `Permissions-Policy` |
| 7 | **Pas de HSTS ni de redirection HTTPS dans nginx** (listen 80 uniquement ; si TLS est terminé ailleurs, ce n'est documenté nulle part) | ⚠️ Moyenne | Documenter la terminaison TLS ; ajouter HSTS au bon étage |
| 8 | **Seed committée avec données personnelles réelles** : nom complet, adresse à Lausanne, IBAN plausible `FR76 3000 4009 6400 0007 6591 344`, et mots de passe par défaut (`otabill2026`, `demo123456`) dans le code | ⚠️ Moyenne | Purger la seed (données fictives), vérifier qu'aucune instance de prod n'a ces comptes, considérer l'historique git comme compromis pour ces secrets |
| 9 | **RGPD** : pas de politique de confidentialité, pas d'export de données, pas de suppression de compte, Google Fonts (transfert IP), pas de registre de traitements ; les factures contiennent des données personnelles de tiers (les clients des utilisateurs) — responsabilité de sous-traitant à formaliser | ⛔ Haute (légale) | DPA, page privacy, export/suppression self-service, self-host des fonts |
| 10 | **Sauvegardes** : aucune stratégie de backup dans le repo (volume Docker nu) | ⛔ Haute (dispo) | §7.3 — pg_dump quotidien + restauration testée |
| 11 | Injections : Prisma paramétrise tout (pas de raw SQL trouvé) ✅ ; XSS : React échappe par défaut, pas de `dangerouslySetInnerHTML` critique repéré ; à confirmer avec un scan | ℹ️ | Ajouter un scan SAST (Semgrep) en CI |
| 12 | **Immutabilité des factures** : n'importe quelle facture (même payée) est modifiable/supprimable → non-conformité FR (piste d'audit fiable) et falsifiabilité | ⛔ Haute (légale) | Verrouillage à l'émission + avoirs (§5) + hash chaîné des documents émis à terme |

---

## 11. Priorisation — roadmap

### Quick wins (< 2 h chacun)

- [ ] Corriger `client_max_body_size` nginx (bug PJ prod) — **le seul vrai bug bloquant trouvé, à faire aujourd'hui**
- [ ] Vérifier `status === "SUSPENDED"` dans `authenticate`
- [ ] État d'erreur + bouton réessayer quand `loadAll()` échoue
- [ ] Bouton « Dupliquer » sur devis et factures
- [ ] Échéance auto : « à réception » → date d'émission ; « 30 j » → +30 j
- [ ] `document.title` par écran
- [ ] Purger la seed (IBAN, mots de passe par défaut) ; retirer `devisai-mvp.jsx` et `public/prototypes/` du build
- [ ] Meta description + OG tags dans `index.html`
- [ ] `tabular-nums` + alignement droit sur tous les montants
- [ ] Passer le min mot de passe à 8 ; retirer `X-XSS-Protection`
- [ ] Sentry front + back

### 1 journée

- [ ] Self-host des polices (perf + RGPD)
- [ ] Enum de statuts unifiée (migration + suppression des `Set` de variantes front)
- [ ] Toast avec action « Annuler » (undo sur suppression)
- [ ] Digest « à faire » sur le dashboard (devis sans réponse > 7 j, factures échues) — sans email pour l'instant
- [ ] Analytics produit (Plausible/PostHog) + 5 événements d'activation
- [ ] Backups Postgres automatisés + restauration testée
- [ ] ESLint + premiers tests vitest sur les utils front

### 1 semaine

- [ ] **Routing URL complet** (react-router) — débloque SEO, deep links, emails
- [ ] **Infra email transactionnelle + envoi de devis/facture par email** (P0 absolu)
- [ ] Reset de mot de passe
- [ ] Avoirs + verrouillage des factures émises
- [ ] Multi-taux de TVA par ligne (fin du 20 % en dur)
- [ ] Pagination API + adaptation du state front
- [ ] Onboarding : checklist d'activation + fin du profil-couperet 422
- [ ] Rouvrir l'inscription (waitlist ou essai gratuit sans CB)

### 1 mois

- [ ] **Relances automatiques** (séquences J-3/J+3/J+10/J+30, templates éditables, IA pour le ton)
- [ ] **Page document hébergée** (devis acceptable en ligne avec signature ; facture consultable) + tracking « vu »
- [ ] **Lien de paiement Stripe** sur les factures
- [ ] Suppression du moteur jsPDF (aperçu via pdf-service) — un seul moteur PDF
- [ ] Site marketing séparé (Astro) : pricing, pages piliers SEO, générateur de facture gratuit
- [ ] Migration DS : Button/Card/Badge/Input/Table uniques, purge des CSS-in-string des 5 écrans principaux
- [ ] IA : streaming + injection des prix historiques dans le draft + détection d'anomalies avant envoi
- [ ] Playwright : 3 parcours E2E en CI

### Long terme (trimestre+)

- [ ] **Conformité e-invoicing FR** : Factur-X, raccordement PDP (si marché FR) — à démarrer maintenant côté étude, la fenêtre est 2026-2027
- [ ] **QR-facture suisse** (si marché CH)
- [ ] Factures récurrentes + acomptes/soldes
- [ ] Open banking (rapprochement auto des paiements)
- [ ] Portail client + multi-utilisateurs
- [ ] Livre des recettes + estimation URSSAF (FR) / décompte TVA (CH)
- [ ] API publique + webhooks
- [ ] PWA mobile + notifications push
- [ ] Agent Otarie multi-tours branché sur les 11 outils

---

## 12. Vision produit à 3 ans

**OtaBill 2029 : le copilote administratif des indépendants francophones — la première plateforme où l'on ne « fait » plus sa facturation : elle se fait.**

### Le pari

Tous les concurrents historiques (Freebe, Bexio, FreshBooks) sont des **formulaires améliorés** : l'utilisateur saisit, l'outil range. La génération suivante — et OtaBill a déjà la mascotte, le tool registry et le nom pour l'incarner — inverse le modèle : **l'outil agit, l'utilisateur approuve.**

### Les cinq piliers

1. **Zéro saisie.** Un email de client, un appel transcrit, un message WhatsApp → devis prêt à approuver, aux prix réels de l'utilisateur (historique + benchmark anonymisé du réseau OtaBill). La donnée de prix inter-freelances devient un moat : personne d'autre ne l'aura en FR/CH.
2. **Le document vivant.** Plus de PDF mort : chaque devis/facture est une page web signée, payable (CB, virement instantané, TWINT), commentable, traduite à la volée — le PDF (Factur-X/QR) n'est que l'export de conformité. Ce que HoneyBook a esquissé, appliqué au marché francophone avec la conformité en plus.
3. **Le cash s'encaisse tout seul.** Open banking + relances autonomes déléguées à Otarie (avec les garde-fous d'approbation) + escalade recouvrement intégrée. KPI public assumé : « nos utilisateurs sont payés en X jours contre 45 en moyenne nationale ». C'est le chiffre qui fait les campagnes marketing.
4. **La conformité comme produit.** PDP immatriculée (ou partenariat), archivage probant, livre des recettes, seuils de TVA, URSSAF/TVA CH pré-remplis. En 2027, « être conforme sans y penser » sera la première raison de changer d'outil pour des millions de TPE — le timing de cette réforme est une chance historique pour un entrant.
5. **Un réseau, pas un outil.** Portail client, annuaire inter-utilisateurs (un client OtaBill paie une facture OtaBill en 1 clic), accès experts-comptables/fiduciaires prescripteurs, API publique et marketplace d'intégrations. Chaque facture envoyée est vue par un prospect B2B : la boucle virale du secteur, enfin exploitée.

### Modèle économique cible

Freemium (documents illimités, pied de page OtaBill) → Pro ~12 €/mois (relances, IA, marque blanche, conformité avancée) → take rate sur les paiements encaissés (le vrai revenu qui scale, cf. Wave/Stripe) → offres fiduciaires/comptables en B2B2C.

### Ce que ça exige dès maintenant (sinon la vision est un slide)

Routing URL, infra email, page document hébergée, statuts propres, pagination, un seul moteur PDF, conformité TVA réelle, choix du marché prioritaire. Autrement dit : **la roadmap du §11 n'est pas une liste de corrections, c'est le chemin critique de la vision.**

---

*Fin de l'audit. Les fichiers et lignes cités renvoient à l'état du repo au commit `a594561`.*
