# OtaBill — Bible produit 2026-2031

**Statut** : document de référence produit, technique et business. Fait autorité sur les deux audits (`docs/audit/`) qui l'ont préparé — là où les audits constataient, ce document **décide**.
**Auteur simulé** : direction fondatrice (CEO + Head of Product + CTO), avec un contradicteur permanent (le VC sceptique) dont les objections sont conservées dans le texte.
**Contrainte cadre** : un seul développeur. Lancement commercial < 3 mois. Suisse romande d'abord, France ensuite, architecture multi-pays dès le premier jour.
**Règle d'or du document** : chaque décision est précédée des options envisagées et suivie de sa justification. Une décision sans alternative comparée n'a pas sa place ici.

---

## Table des décisions structurantes (résumé exécutif)

Les 20 décisions qui engagent l'entreprise. Le détail et les alternatives sont dans les sections référencées.

| # | Décision | Alternative rejetée | § |
|---|---|---|---|
| D1 | Mission : « rendre l'administratif des indépendants invisible » — pas « faire des factures » | Être un « outil de facturation avec IA » (feature, pas mission) | 1 |
| D2 | Client idéal : l'indépendant du savoir en Suisse romande, 60-200 k de CA, 2-15 clients actifs | « Tout le monde qui facture » | 2 |
| D3 | Le produit se vend sur **la boucle complète** (devis signé → facture → payé → relancé), pas sur l'éditeur de factures | Se différencier par le design du PDF | 1, 3 |
| D4 | V1 en 12 semaines avec guillotine stricte : 9 capacités, pas une de plus | V1 « complète » en 6 mois | 9, 14 |
| D5 | La page de document hébergée est **dans** la V1 (c'est l'organe viral et le tracking) | La reporter en V1.5 comme « nice to have » | 4, 9 |
| D6 | Architecture pays : **Country Packs** = stratégie + données versionnées, interface unique, zéro `if (country)` dans le cœur | Config JSON géante ; ou fork par pays | 7 |
| D7 | Argent en **centimes entiers** + code devise, arrondis = stratégie du pack pays | Decimal/float mélangés (état actuel) | 7 |
| D8 | Documents émis **immuables** : snapshot + PDF figé + hash ; correction = avoir | Édition libre avec historique | 6, 7 |
| D9 | Un seul moteur PDF : WeasyPrint (pdf-service), jsPDF supprimé | Maintenir l'aperçu client jsPDF « pour la vitesse » | 7 |
| D10 | Stack conservée et durcie (Fastify/Prisma/Postgres/React) — **pas de réécriture** | Réécriture Next.js/tRPC « propre » | 7 |
| D11 | Jobs asynchrones : **pg-boss sur Postgres** (pas de Redis en V1) | BullMQ + Redis (une pièce mobile de plus pour un solo) | 7 |
| D12 | Sessions en base (opaques, révocables) — abandon du JWT | Garder JWT + blocklist | 7 |
| D13 | IA : API LLM hébergée avec streaming ; Ollama abandonné comme moteur principal | GPU auto-hébergé « souverain » | 8 |
| D14 | L'IA V1 = 3 usages seulement : brief→devis aux prix réels, contrôle pré-envoi, rédaction d'emails | 12 assistants d'un coup | 8 |
| D15 | Hébergement : Infomaniak (Suisse) — la résidence des données devient un argument de vente | AWS/Hetzner (moins cher, argument perdu) | 7 |
| D16 | Pricing : Free étroit (3 docs/mois) / Solo 19 CHF / Studio 29 CHF ; annuel −2 mois | Essai 14 j sans free ; ou freemium large | 10 |
| D17 | Paiements : Stripe partout (cartes, TWINT, liens) + QR-facture native ; open banking pas avant V2 | Multi-PSP dès le début | 6, 10 |
| D18 | Acquisition V1 : générateur QR public gratuit + 100 premiers clients à la main + fiduciaires | Ads payantes au lancement | 11 |
| D19 | France : entrée en 2027 sur la vague e-invoicing, via partenariat PDP ; **jamais** PDP en propre | Lancement bi-pays simultané | 9 |
| D20 | Le moat visé : les **données** (prix pratiqués, délais de paiement, benchmark anonymisé) + le coût de sortie émotionnel (historique, automatisations configurées) | Le moat par les features (copiables en 6 mois) | 12 |

---

# 1. Le produit

## 1.1 Pourquoi OtaBill existe

**Le problème, formulé sans complaisance** : un indépendant passe 4 à 10 heures par mois sur son administratif de vente — rédiger des devis, les relancer, les transformer en factures, vérifier des mentions qu'il ne comprend pas, surveiller qui a payé, relancer qui n'a pas payé, préparer des exports pour sa fiduciaire. Ces heures sont prises sur du temps facturable (80-150 CHF/h) ou sur sa vie. Pire que le temps : **l'anxiété** — « suis-je conforme ? », « ai-je oublié de relancer ? », « vais-je passer le seuil TVA ? ». Les outils existants traitent le premier problème à moitié et le second pas du tout.

**La mission (D1)** : *rendre l'administratif de vente invisible.* Pas « plus rapide », pas « plus joli » : invisible. L'étoile polaire mesurable : **le temps mensuel passé dans l'outil doit baisser à mesure que la valeur produite monte.** C'est contre-intuitif pour un SaaS (tout le monde optimise l'engagement) et c'est exactement pour ça que c'est différenciant : OtaBill est réussi quand l'utilisateur n'y pense plus.

> **Objection du VC** : « un produit qu'on n'ouvre pas se résilie. » Réponse : on ne l'ouvre pas, mais on le *reçoit* — chaque paiement encaissé, chaque relance envoyée, chaque alerte de seuil est une notification qui porte la valeur. Le rituel de rétention n'est pas la session, c'est la preuve de travail livrée (cf. §12). Alan a démontré qu'un produit d'assurance qu'on ouvre 4 fois par an peut avoir un NPS de 60+ : la présence ne se mesure pas en sessions.

## 1.2 Pourquoi quelqu'un paierait tous les mois

La question honnête, parce que le gratuit existe (KLARA, Tiime, Henrri, Zoho). Personne ne paie pour « créer une facture » en 2026. On paie pour :

1. **Être payé plus vite** — relances automatiques + QR/lien de paiement + tracking « vu ». Si OtaBill fait gagner 10 jours de délai moyen sur 8 000 CHF de factures en cours, la valeur de trésorerie dépasse 100× l'abonnement. C'est LE calcul à mettre dans le marketing.
2. **Ne plus avoir peur** — conformité vérifiée avant chaque envoi, seuils surveillés, documents inaltérables. La peur fiscale est le moteur d'achat le plus sous-coté du secteur.
3. **Gagner les heures** — devis en 90 s aux prix réellement pratiqués, emails rédigés, échéances calculées.
4. **Paraître impeccable** — page de document au branding du freelance, PDF irréprochable, relances polies. L'indépendant vend sa crédibilité ; ses documents en font partie.

19-29 CHF/mois contre 4-10 h et 10 jours de trésorerie : le ROI se démontre en une phrase.

## 1.3 Pourquoi quitter les concurrents — les quatre duels

**Quitter Bexio** (le duel principal en Suisse) : Bexio est un mini-ERP à 35-129 CHF/mois pensé pour la PME avec fiduciaire, pas pour l'indépendant. L'utilisateur solo y paie des modules qu'il n'ouvre jamais, dans une interface dense héritée de 2015. Le pitch de conversion : *« Tu utilises 10 % de Bexio et tu le paies en entier. OtaBill fait ces 10 %-là — devis, factures QR, relances — mieux, plus vite, moins cher, et relance tes clients pendant que tu dors. »* Ce que Bexio fait mieux que nous et qu'on ne rattrapera pas en V1 : l'intégration e-banking profonde et le réseau de fiduciaires — on le neutralise par l'export propre + l'accès fiduciaire en lecture (V1.5) en attendant le rapprochement CAMT (V2).

**Quitter Freebe** (duel France 2027) : Freebe est verrouillé au statut de micro-entrepreneur français. Le jour où l'utilisateur passe en société — le moment où il gagne plus — Freebe le perd. Et Freebe n'a ni IA réelle ni ambition internationale. Pitch : *« L'outil qui te suit quand tu grandis : micro, société, clients suisses ou français, même compte. »* Ce que Freebe fait mieux : la déclaration URSSAF intégrée — on ne se bat pas là-dessus en V1 FR, on l'ajoute en V2-FR (c'est une feature, pas un moat).

**Quitter Indy** : Indy est un outil de *déclaration* (compta fiscale automatisée) où la facturation est un produit d'appel. Il regarde le passé (catégoriser ce qui est arrivé) ; OtaBill regarde l'avenir (faire signer, encaisser, prévoir). Les deux sont complémentaires — et c'est le pitch : *« Garde Indy pour ta déclaration si tu veux. OtaBill, c'est avant : vendre, facturer, être payé. »* Ne jamais attaquer Indy frontalement sur la fiscalité française : on y perdrait des années.

**Quitter Pennylane** : cas rare en direct (Pennylane vise la PME et le cabinet), mais le freelance qui y a été poussé par son comptable y subit une complexité dimensionnée pour un DAF. Pitch : *« Ton comptable adore Pennylane. Toi, tu as besoin de 90 secondes pour faire un devis. On exporte tout ce dont ton comptable a besoin. »* Ce que Pennylane fait mieux et qu'on ne copiera jamais : la profondeur comptable et le statut PDP en propre — on s'y connecte au lieu de le concurrencer.

## 1.4 Ce qu'OtaBill n'est pas (et ne sera pas)

Décisions négatives, aussi importantes que le reste : **pas** un outil de comptabilité en partie double, **pas** un gestionnaire de dépenses complet (V1-V2), **pas** un CRM lourd, **pas** un outil de gestion de projet/time-tracking, **pas** une néobanque, **pas** une marketplace de freelances. Chacun de ces territoires a un propriétaire mieux financé ; on s'y **intègre**, on ne s'y étend pas. La discipline du « non » est le seul luxe d'un fondateur solo.

---

# 2. La cible

## 2.1 Le client idéal (ICP) — portrait précis

**« Claire, 34 ans, designer indépendante à Lausanne. »**
- CA : 90-140 k CHF/an. 8-15 clients actifs, 2-4 devis par mois, 4-8 factures par mois.
- Assujettie TVA (ou proche du seuil de 100 k — dans les deux cas, la TVA l'angoisse).
- Vend du **sur-mesure** : chaque mission commence par un devis négocié. C'est le critère décisif — un devis à enjeu = de la valeur pour l'IA, la signature en ligne, le tracking.
- Outillage actuel : factures dans Word/Excel ou Bexio subi, relances dans Gmail avec culpabilité, suivi dans la tête.
- Achète en self-service, décide seule en une soirée, sensible au design (c'est son métier), parle de ses outils à ses pairs.

Déclinaisons du même ICP : développeur freelance, consultant, rédacteur, architecte d'intérieur, coach, vidéaste, agence de 1-3 personnes. Le dénominateur : **prestation intellectuelle sur devis, cycle de vente court, facturation régulière, solo ou quasi-solo.**

## 2.2 Qui ne doit PAS utiliser OtaBill (V1)

Dire non explicitement, y compris dans le marketing et l'onboarding — un mauvais client coûte plus qu'il ne rapporte (support, churn, bruit produit) :

| Profil | Pourquoi non | Où l'envoyer |
|---|---|---|
| PME > 10 personnes avec compta interne | Veut achats, stocks, analytique — le terrain de Bexio/Pennylane | Bexio |
| Commerce de détail / restauration | Caisse, tickets, stock : autre métier | Solutions de caisse |
| E-commerçant à volume | Facturation automatisée par la plateforme, 500 factures/mois | Intégrations natives boutique |
| Association | Dons, reçus fiscaux, cotisations — besoins spécifiques, paiera jamais | Outils associatifs |
| Professions médicales CH | TARMED/tarifs : verticale réglementée | Logiciels métier |
| Artisan BTP avec situations de chantier | Acomptes multiples, retenues de garantie, décennale — **V2**, pas V1 | (à capter en V2) |

L'artisan est le seul « non » temporaire : gros marché, vrais besoins compatibles, mais ses spécificités (situations, retenues) casseraient le focus V1.

## 2.3 Les profils à plus fort bouche-à-oreille

1. **Designers et développeurs** : sur-représentés dans les communautés (Slack/Discord romands, Twitter/LinkedIn), jugent les outils publiquement, leurs clients sont souvent eux-mêmes indépendants ou startups → chaque document envoyé est vu par un prospect qualifié.
2. **Coachs/formateurs** : grandes audiences par métier, prescription naturelle.
3. **Fiduciaires** (canal, pas cible) : une fiduciaire romande qui recommande OtaBill à ses clients indépendants en amène 10-50. L'export propre est notre produit *pour elles*.

---

# 3. Le positionnement

**En une phrase** : OtaBill est le copilote de facturation des indépendants — devis signé, facture payée, conformité réglée, sans y penser.

**En un paragraphe** : OtaBill s'occupe de tout ce qui se passe entre « j'ai un client intéressé » et « l'argent est sur mon compte ». Décris ta mission, Otarie prépare le devis à tes prix ; ton client le signe en ligne ; la facture part au format exigé par ton pays — QR-facture en Suisse, bientôt Factur-X en France — ; les retardataires sont relancés poliment et automatiquement ; et tu es prévenu avant chaque risque : mention manquante, seuil TVA qui approche, client qui commence à payer lentement. Conçu en Suisse romande, hébergé en Suisse, au prix d'un déjeuner par mois.

**Le slogan** : **« Facturez. C'est tout. »** *(variante CH : « La facturation, en pilote automatique. »)*

**Pitch 30 secondes (oral, événement)** : « Tu es indépendant ? Alors tu perds une journée par mois entre les devis, les factures et les relances que tu n'oses pas envoyer. OtaBill fait ça pour toi : tu décris la mission, il sort le devis à tes prix habituels, ton client signe en ligne, la facture QR part toute seule, et si le client traîne, c'est le logiciel qui relance — poliment, pas toi. Dix-neuf francs par mois, et la première facture est en ligne dans les dix minutes. »

**Elevator pitch (investisseur, 60 s)** : « 600 000 indépendants en Suisse, 3 millions en France, et entre le mini-ERP à 40 balles (Bexio) et l'app minimaliste (Magic Heidi), personne ne fait bien la seule chose qui compte pour eux : la boucle devis→signature→facture→encaissement. On la ferme entièrement, avec une IA qui connaît les prix réels de l'utilisateur — une donnée que personne d'autre n'a. On lance en Suisse romande où la conformité est simple et l'ARPU élevé ; on entre en France en 2027 quand la facturation électronique obligatoire forcera trois millions de TPE à choisir un outil dans l'année. Le moat, à terme : la plus grande base de données de prix et de délais de paiement des indépendants francophones. »

**La landing page (structure au pixel près, cf. §11 pour le trafic)** :
1. **Hero** — Titre : « Devis signé. Facture payée. Sans y penser. » Sous-titre : « Le copilote de facturation des indépendants suisses. QR-facture, relances automatiques, IA qui connaît vos prix. » CTA unique : *Créer mon premier devis — gratuit*. Visuel : le produit **en train de faire** — une capture animée réelle : brief tapé → devis qui se construit en streaming → QR-facture. (Règle Vercel : montrer, jamais décrire.)
2. **Bande de réassurance** : Hébergé en Suisse 🇨🇭 · Conforme TVA CH & QR-facture · Export fiduciaire · Vos données vous suivent si vous partez.
3. **Les trois moments** (un GIF chacun) : *90 secondes pour un devis pro* / *Vos clients paient 2× plus vite* / *Otarie surveille, vous dormez*.
4. **La preuve par les chiffres** : « Nos utilisateurs sont payés en 14 jours en médiane » (dès que la donnée existe — avant : compteur honnête de documents émis).
5. **Preuve sociale locale** : 5 indépendants romands, nom + photo + métier + une phrase concrète. Jamais de logos flous.
6. **Pricing complet sur la page** (3 colonnes, cf. §10). Le cacher = perdre les comparateurs et la confiance.
7. **FAQ anti-objection** : « Et si je quitte ? » (export total en un clic — l'assumer *augmente* la conversion), « Mes données ? » (Suisse, chiffrées, jamais revendues — le benchmark est anonymisé et opt-in), « C'est légal, ces relances automatiques ? », « Bexio → OtaBill, comment ? » (import guidé).
8. Footer : statut système, changelog public (règle Linear : le changelog crée le désir et prouve la vie).

---

# 4. L'expérience utilisateur — tous les parcours

Principe de conception transverse, avant le détail : **chaque parcours a un « moment de vérité » unique** (l'instant où l'utilisateur décide que le produit tient sa promesse) et tout le parcours est ordonné pour y arriver le plus vite possible. Les références : Superhuman (onboarding comme produit), Linear (vitesse perçue), Stripe (confiance par la précision), Alan (chaleur + clarté).

## 4.1 « Je découvre OtaBill » → inscription

- **Canaux d'entrée** (§11) : générateur QR gratuit, bouche-à-oreille, pied de page d'une facture reçue, contenu SEO.
- **Inscription** : email + mot de passe **ou** Google (existant ✓). Un seul champ de plus : « Vous facturez principalement en : 🇨🇭 Suisse / 🇫🇷 France » — cette réponse instancie le Country Pack et personnalise *tout* ce qui suit. Aucune autre question. Pas de CB.
- **Moment de vérité** : arriver dans le produit en < 30 secondes avec un environnement qui parle déjà sa langue fiscale.
- **Anti-pattern à bannir** (constaté dans l'existant) : le profil-couperet qui exige 8 champs avant toute action. La complétude du profil se construit en contexte (au moment d'émettre, pas avant d'essayer).

## 4.2 Onboarding (objectif : premier document envoyé en < 10 min)

Séquence en 3 temps, chacun optionnel mais fortement guidé :
1. **« Qui êtes-vous ? »** — saisie du n° IDE/UID (ou SIREN) → le registre remplit tout : raison sociale, adresse, forme juridique. (La brique registre existe déjà pour les clients — on la retourne vers l'utilisateur : le plus gros quick-win d'onboarding du produit.) Repli manuel en 5 champs.
2. **« Votre TVA, en trois questions humaines »** — « CA annuel prévu ? » / « Déjà assujetti ? » / (FR) « Micro ou société ? » → le régime est déduit, la mention légale configurée, expliquée en une phrase : *« Vous êtes sous le seuil de 100 000 CHF : vos factures ne mentionnent pas de TVA. On vous prévient si vous approchez. »* Le soulagement fiscal est le premier « wow ».
3. **« Votre premier devis »** — deux portes : *Décrire la mission* (IA) ou *Essayer avec un exemple* (données fictives effaçables, règle Notion : jamais d'écran vide).
- Une **checklist persistante** (coin bas gauche, discrète) : profil ✓ · IBAN/QR-IBAN ✓ · logo ✓ · 1er client ✓ · 1er envoi ✓. Complétée = 1 mois de Pro offert.
- **Métrique d'activation unique de l'entreprise** : % d'inscrits ayant **envoyé** un document à un vrai destinataire sous 7 jours. Tout l'onboarding est jugé sur elle.

## 4.3 Premier client

- Entrée : champ unique « Nom ou n° d'entreprise » → recherche registre (UID/SIREN) en premier, création manuelle en repli. 3 champs suffisent pour commencer (nom, email, pays) ; le reste se complète au fil de l'eau ou depuis le registre.
- Micro-interaction : la fiche client affiche immédiatement ce qu'on sait faire pour lui (« Créer un devis », « Importer ses anciens documents »).

## 4.4 Premier devis (moment de vérité produit n°1 : < 90 s)

- Porte A — **brief IA** : textarea « Décrivez la mission comme à un ami ». Streaming visible : les lignes apparaissent une à une, **avec les prix tirés de l'historique de l'utilisateur** dès qu'il en a (badge « votre tarif habituel : 480 CHF/j »), sinon des fourchettes prudentes marquées comme telles. L'utilisateur ajuste en place — chaque champ du résultat est éditable, le devis IA n'est jamais un bloc à prendre ou à laisser.
- Porte B — **éditeur direct**, pilotable au clavier : `Entrée` = nouvelle ligne, autocomplete du catalogue avec dernier prix, `⌘D` dupliquer, `⌘Entrée` = aperçu. Aperçu PDF live à droite (acquis de l'existant, à conserver), avec la section paiement du pays visible dès le devis (« ce que verra votre client »).
- Autosave permanent (badge « brouillon enregistré il y a 3 s »). Fermer l'onglet ne perd rien, jamais.
- Sortie du parcours : bouton unique **« Envoyer »** — pas « Sauvegarder » (nuance décisive : le succès est l'envoi, pas l'archivage).

## 4.5 Premier envoi & signature

- L'envoi ouvre un panneau : destinataire (pré-rempli), objet + message rédigés par Otarie (ton configuré une fois pour toutes : chaleureux / neutre / formel), aperçu exact de l'email. Un clic.
- Le client reçoit un email sobre au nom de l'utilisateur avec un bouton → **page de document hébergée** : le devis en pleine page, au branding du freelance, avec *Accepter et signer* (case + signature tracée + horodatage + IP) et *Télécharger le PDF*. Sans compte, mobile-parfait — c'est l'écran vu par le monde extérieur, donc le plus soigné du produit (règle Stripe hosted invoice).
- Côté utilisateur : la **timeline du document** s'anime — envoyé 14:02 → ouvert 16:47 (« 2 fois ») → signé mardi 09:12. Notification : « 🎉 Claire Dupont a accepté votre devis (4 800 CHF). Facturer un acompte ? »

## 4.6 Première facture

- Depuis un devis accepté : proposition contextuelle à un choix — « Totalité maintenant » / « Acompte de 30 % » (paramétrable) / « Plus tard ». Jamais un formulaire vierge quand le contexte existe.
- À l'émission : **contrôle pré-envoi** d'Otarie (3-6 vérifications affichées avec ✓/⚠ : totaux, TVA vs régime, mentions du pays, adresse client, échéance) — l'écran qui matérialise « conformité réglée ». Puis la facture est **figée** : le PDF émis (QR-facture incluse) est stocké, hashé, inaltérable. Toute correction = avoir, proposé en un clic avec explication pédagogique (« pourquoi je ne peux pas juste modifier ? → c'est la loi, et c'est ce qui rend vos documents opposables »). La contrainte légale est *vendue* comme une protection.

## 4.7 Premier paiement (moment de joie — il appartient à OtaBill)

- Le client paie par QR (scan e-banking) ou lien Stripe/TWINT sur la page hébergée.
- V1 (sans rapprochement bancaire) : marquage manuel assisté — l'écran « Encaissements » liste les factures en attente, un clic « payée le… » ; les paiements Stripe se marquent seuls (webhook).
- La confirmation est célébrée : notification push/email « 4 800 CHF encaissés — payé en 9 jours ✨ », micro-confetti sobre in-app. Revolut a compris que l'argent qui arrive est une émotion ; les outils de facturation l'ignorent tous.

## 4.8 Première relance (le produit tient sa promesse la nuit)

- Par défaut dès la V1 : séquence douce **activée** (opt-out par client, pas opt-in global) — J-3 avant échéance (« petit rappel amical »), J+3, J+10, J+30, ton progressif, rédaction Otarie, **approbation requise à partir du palier ferme** en V1 (la délégation totale se gagne, cf. §8).
- L'utilisateur découvre la feature par sa preuve : email hebdo « Otarie a relancé 2 factures cette semaine ; 1 200 CHF encaissés suite à relance ». C'est le moment où l'abonnement se justifie tout seul.

## 4.9 Premier rapport & premier « insight »

- Pas de « module reporting » : le dashboard répond à une question (« où en est mon argent ? », §5.3) et le **digest hebdo email** fait le reste : à encaisser, en retard, devis muets, action recommandée. Un insight proactif par mois maximum (« Client X paie de plus en plus lentement : 12 j → 31 j ») — la rareté fait la valeur.

## 4.10 Première recommandation (la boucle virale)

- Trois surfaces virales intégrées, aucune agressive : la **page de document** (« Propulsé par OtaBill » discret, cliquable — chaque devis envoyé est une démo vue par un prospect B2B qualifié) ; le **bilan annuel partageable** (« mon année d'indépendant » — CA, top client, délai moyen, joliment anonymisable, pattern Spotify Wrapped) ; le **parrainage** simple (1 mois offert des deux côtés, pas de programme complexe en V1).

## 4.11 Premier renouvellement → client fidèle 3 ans

- Le renouvellement annuel est précédé d'un email de **preuve de travail** : « Cette année, OtaBill a émis 47 documents, envoyé 31 relances, encaissé 96 400 CHF pour vous, et vous a évité 2 dépassements de mentions. » On renouvelle un employé qui a fait ses preuves, pas un abonnement.
- Année 2-3 : la valeur composée s'installe — historique de prix qui rend l'IA plus juste, automatisations configurées, clients habitués au portail, archives légales. Le coût de sortie est réel mais **jamais artificiel** : l'export complet reste à un clic (§12 explique pourquoi cette générosité est la meilleure rétention).

---

# 5. Les écrans

## 5.0 Système transverse (s'applique à tous les écrans)

| Règle | Détail | Référence |
|---|---|---|
| Un CTA primaire par écran | Gradient de marque, unique ; tout le reste est secondaire ou tertiaire | Stripe |
| Chiffres irréprochables | `tabular-nums`, alignés à droite, formats locaux (1'234.50 CHF / 1 234,50 €), jamais d'arrondi visible faux | Stripe |
| États vides = invitation | Illustration Otarie discrète + une phrase + une action. Composant `EmptyState` unique | Notion |
| Erreurs = quoi/pourquoi/quoi faire | Erreur de champ au champ ; erreur système en bandeau avec retry ; jamais d'écran vide silencieux | — |
| Vitesse perçue | Optimistic UI sur les statuts, skeletons < 200 ms, transitions 150-200 ms, jamais > 300 ms | Linear |
| Undo > confirmation | Action réversible = toast « Annuler » 5 s ; modale seulement pour l'irréversible (émission, avoir) | Linear/Gmail |
| Clavier | `⌘K` palette globale (chercher + agir), raccourcis d'éditeur documentés dans l'UI | Linear/Raycast |
| Responsive | Desktop = création ; mobile (PWA) = consulter, relancer, encaisser, créer simple. L'éditeur complet reste desktop, assumé | Revolut pour le mobile |
| Dark mode | Défaut = préférence système ; contraste AA garanti sur les deux thèmes ; aperçu PDF sur fond neutre | — |
| Design system | Composants uniques (Button/Card/Input/Table/Badge/EmptyState) issus du DS existant ; zéro style inline nouveau ; purge progressive de l'existant | — |

## 5.1 Écran — Tableau de bord (« Où en est mon argent ? »)

- **Utilisateur/moment** : ouverture quotidienne/hebdo, 20 secondes de scan.
- **Contenu, dans l'ordre de lecture** : ① 4 chiffres — *Encaissé ce mois* / *En attente* / *En retard* (rouge, cliquable → impayés) / *Prévu sous 30 j* ; ② zone **« À faire »** générée (devis muets > 7 j, factures échues, brouillons oubliés, action en un clic sur chaque item) ; ③ activité récente (timeline compacte) ; ④ graphique encaissements 6 mois (un seul, sobre).
- **CTA primaire** : « Nouveau devis ». **Vide** : mode démo proposé + checklist d'activation. **Erreur** : bandeau « Données momentanément indisponibles — Réessayer » (jamais l'app vide actuelle).
- **Mobile** : les 4 chiffres + « À faire », rien d'autre.
- Ce qu'on **retire** de l'existant : le hero décoratif géant, les graphiques multiples, tout ce qui ne déclenche pas une décision.

## 5.2 Écran — Éditeur de document (devis/facture/avoir unifiés)

- **Objectif** : produire un document juste en < 90 s. C'est l'écran où se gagne le produit.
- **Layout** : gauche = formulaire (client → lignes → conditions), droite = aperçu PDF live (fidèle au rendu final, même moteur). Sidebar repliée (acquis existant ✓).
- **Lignes** : autocomplete catalogue avec dernier prix affiché, `Entrée` nouvelle ligne, drag pour réordonner, TVA par ligne (préréglée par le pack pays, dérogeable), sous-totaux par taux visibles.
- **Barre du bas fixe** : total TTC énorme (tabular), état d'autosave, bouton **Envoyer** (primaire) / Aperçu / ⋯.
- **Micro-interactions** : le total « roule » vers sa nouvelle valeur ; la ligne créée par IA arrive en fondu avec badge Otarie ; l'échéance se recalcule visiblement quand on change les conditions.
- **États** : brouillon (tout éditable) / émis (lecture seule + bandeau « Document émis le… — créer un avoir pour corriger ») ; conflit d'édition impossible (mono-user V1).
- **Mobile** : formulaire seul, aperçu en plein écran sur demande ; création rapide 3 étapes (client → lignes → envoyer).

## 5.3 Écran — Envoi (panneau latéral)

- Destinataire(s) (multi-contacts du client), objet + corps rédigés (ton mémorisé), pièce PDF attachée + lien page hébergée, case « m'envoyer une copie ».
- CTA : « Envoyer maintenant ». Micro-interaction : l'email part avec une animation d'envol discrète ; la timeline du document s'incrémente en temps réel.
- Erreur (bounce, domaine invalide) : notification différée avec correction proposée.

## 5.4 Page publique — Document hébergé (l'écran le plus soigné du produit)

- **Utilisateur** : le client du client, sans compte, souvent mobile.
- **Contenu** : logo + nom du freelance (branding = le sien, OtaBill discret en pied), document en pleine page HTML (pas un PDF embed), boutons : *Accepter et signer* (devis) / *Payer* (facture : QR affiché + lien Stripe/TWINT) / *Télécharger PDF* / *Poser une question* (mailto V1).
- **Signature** : case légale + tracé + nom → confirmation avec récapitulatif horodaté envoyé aux deux parties.
- **États** : expiré (« ce devis a expiré — demander une mise à jour »), payé (« réglée le… merci ! »), avoir lié visible.
- **Performance** : rendu serveur statique, < 1 s, aucun JS lourd — cette page est aussi notre SEO indirect et notre carte de visite.

## 5.5 Écran — Documents (liste unifiée devis + factures + avoirs)

- Un seul écran, onglets par type + filtres (statut, client, période) **persistés dans l'URL** (partageable, retour navigateur correct).
- Table dense : n° / client / montant (droite, tabular) / statut (badge unique par enum, fini les 5 orthographes) / échéance relative (« +12 j » rouge) / timeline miniature (● envoyé ● vu ● payé).
- Actions ligne : ouvrir, dupliquer, relancer, encaisser. Bulk : relance groupée, export ZIP.
- Vide : « Aucun devis pour l'instant — créez le premier en 90 secondes » + CTA.

## 5.6 Écran — Impayés (« Aging »)

- **Objectif** : une décision — qui relancer, qui escalader.
- Colonnes 0-30 / 31-60 / 61-90 / 90+ jours avec total exposé par tranche ; par ligne : ce qu'Otarie a déjà fait (« 2 relances, ouvertes ») et la prochaine action planifiée ; bouton « Relancer maintenant » avec message prêt.
- Vide : « Personne ne vous doit d'argent. 🎉 » — le meilleur état vide du produit.

## 5.7 Écran — Client (fiche 360°)

- En-tête : santé du client en 3 chiffres (CA cumulé, délai moyen de paiement avec tendance, taux d'acceptation des devis).
- Timeline unifiée (documents, emails, paiements, notes) ; réglage des relances pour CE client (ton/opt-out) ; multi-contacts.
- CTA : « Nouveau devis pour [nom] ».

## 5.8 Écran — Encaissements

- Liste des factures envoyées avec ce qui est attendu ; marquage payé en un clic (date + moyen pré-remplis intelligemment) ; paiements Stripe rapprochés seuls ; V2 : import CAMT → propositions de rapprochement à valider (pattern Xero, « un clic pour confirmer »).

## 5.9 Écran — Otarie (l'assistant)

- Pas un chat vide : un champ (« Décrivez une mission, collez un email client, posez une question sur vos chiffres ») + les brouillons IA récents + les contrôles pré-envoi passés.
- Streaming systématique, résultat toujours éditable, bouton « → En faire un devis ».
- On ne met PAS l'IA dans un onglet-gadget : elle vit aussi dans l'éditeur (suggérer, compléter) et dans l'envoi (rédiger). L'onglet n'est que la porte d'entrée des briefs.

## 5.10 Écran — Réglages

- Sections : Profil & entreprise (avec re-recherche registre) / TVA & conformité (régime, seuils, ce que ça change — pédagogique) / Paiement (IBAN/QR-IBAN, Stripe connect, conditions par défaut) / Documents (choix parmi **4 thèmes finis** + logo + couleur — les ~50 réglages actuels passent en « Avancé » replié, puis meurent) / Relances (séquence, ton) / Emails / Équipe (V2) / Abonnement / Export & données (export complet, suppression de compte — visibles, pas cachés).

## 5.11 Écrans — Auth & système

- Login/inscription : minimal, Google en premier, erreurs humaines. Reset mot de passe (email). Vérification d'email non bloquante mais requise avant le premier envoi (anti-abus + délivrabilité).
- Page 404/erreur : Otarie perdue + lien retour + request-id copiable pour le support.

---

# 6. Architecture fonctionnelle

## 6.1 Modules et navigation (V1)

```
OtaBill
├── Tableau de bord        (chiffres + à faire)
├── Documents              (devis · factures · avoirs — liste unifiée)
│     └── Éditeur / Vue document / Envoi / Timeline
├── Impayés                (aging + relances)
├── Encaissements          (paiements, marquage, Stripe)
├── Clients                (liste, fiche 360°, import)
├── Otarie                 (briefs IA, brouillons, contrôles)
├── Réglages               (profil, TVA, paiement, thèmes, relances, données)
└── [Admin interne]        (existant, conservé)
```
Sept entrées de navigation, pas plus. Ce qui disparaît par rapport à l'existant : « Suivi financier » (absorbé par Dashboard + Impayés), « Services » (devient l'autocomplete du catalogue dans l'éditeur), « Apparence » (absorbé par Réglages > Documents).

## 6.2 Objets métier et relations

```
Tenant ─┬─ users (1..n, V1: 1)          Tenant porte : pays, devise, régime TVA,
        ├─ clients ─── contacts          numérotation, feature flags, profil paiement
        ├─ documents (kind: QUOTE|INVOICE|CREDIT_NOTE|DEPOSIT_INVOICE)
        │     ├─ lines (vatRateCode + vatRate figé)
        │     ├─ events (timeline : created, issued, sent, viewed, signed,
        │     │          reminded, paid, cancelled — source de vérité de l'historique)
        │     ├─ artifacts (PDF émis figé + hash)
        │     ├─ payments (montant, moyen, date, source: manual|stripe|camt)
        │     ├─ publicToken (page hébergée)
        │     └─ relatedDoc (avoir→facture, solde→acomptes, facture→devis)
        ├─ catalogItems (ex-LineSuggestion : libellé, prix stats, favoris)
        ├─ reminderPolicies (séquences) ── reminderRuns (exécutions)
        ├─ emailMessages (tout envoi : statut delivered/opened/bounced)
        ├─ aiDrafts / aiChecks (contrôles pré-envoi, résultats)
        └─ subscription (plan, Stripe customer)
```

Décisions de modèle :
- **`Document` unifié** avec `kind`, au lieu des tables jumelles Devis/Facture actuelles (dupliquées jusque dans les routes). Migration : les deux tables existantes fusionnent. Un avoir est un document de kind `CREDIT_NOTE` à montant négatif lié à sa facture.
- **`DocumentEvent` est la source de vérité de l'historique** (event sourcing léger, pas dogmatique) : la timeline UI, la piste d'audit FR et les stats en découlent sans table supplémentaire.
- **Le statut est dérivable des événements mais matérialisé** (colonne + recalcul sur événement) pour les requêtes. Machine à états stricte : `DRAFT → ISSUED → SENT → (VIEWED) → PAID | OVERDUE | CANCELLED` ; devis : `DRAFT → SENT → VIEWED → ACCEPTED | REFUSED | EXPIRED`. Transitions validées par le domaine, pas par les routes.

## 6.3 Permissions (V1 et préparation V2)

- V1 : un utilisateur = un tenant (propriétaire). Mais **toutes les requêtes passent déjà par `tenantId`** (renommage du `userId` actuel — sémantique, pas structurel : la discipline d'isolation existante est le meilleur acquis du code).
- Préparation V2 (agences, fiduciaires) : table `Membership(userId, tenantId, role: OWNER|EDITOR|VIEWER)` créée dès la V1 avec une seule ligne par tenant — coût marginal nul aujourd'hui, migration douloureuse évitée demain.
- Admin plateforme : rôle existant conservé, audit log conservé.

## 6.4 Cycle de vie complet d'un document (le flux qui définit le produit)

```
Brief (IA ou manuel) → DRAFT (autosave, éditable, supprimable)
  → [Contrôle pré-envoi Otarie] → ISSUE (numéro définitif, snapshot, PDF figé + hash)
  → SEND (email + page hébergée) → VIEWED (pixel/lien) 
  → devis : ACCEPTED (signature en ligne) ──→ propose facture (acompte/totalité)
  → facture : échéance calculée → reminders automatiques (policy du tenant)
  → PAID (manuel, webhook Stripe, V2: CAMT) → célébration + stats
  → correction éventuelle : CREDIT_NOTE liée (jamais de mutation de l'émis)
```

---

# 7. Architecture technique

## 7.0 Le débat préalable : réécrire ou durcir ?

Trois options ont été mises sur la table, parce que la tentation de la réécriture est le piège classique du fondateur-dev :

| Option | Pour | Contre | Verdict |
|---|---|---|---|
| A. Réécriture complète (Next.js + tRPC + nouveau schéma) | « Propre », SSR gratuit, types bout-en-bout | 2-3 mois sans valeur livrée, risque de tunnel, on perd les acquis testés (multi-tenant, sécurité de session, pdf-service) | ⛔ Rejeté. La réécriture est une dette émotionnelle déguisée en dette technique. |
| B. Statu quo + features par-dessus | Vitesse apparente | Chaque feature s'écrit sur des fondations fausses (statuts libres, dates String, Decimal/float) et devra être réécrite | ⛔ Rejeté. |
| **C. Durcissement dirigé** : garder la stack, refondre le **domaine** (statuts, argent, immutabilité, Country Packs) en 3-4 semaines, puis construire dessus | Conserve les acquis, chaque semaine livre du socle réutilisé ensuite | Discipline requise : refondre sans embellir | ✅ **Retenu (D10)**. |

Stack confirmée : **Fastify 5 + TypeScript strict / Prisma + PostgreSQL 16 / React 19 + Vite / pdf-service Python WeasyPrint**. Ce qui change : le front migre progressivement vers TS (nouveaux fichiers en `.tsx`, utils critiques d'abord), react-router entre, jsPDF sort, et le **domaine métier sort des routes** vers `backend/src/domain/` (les routes actuelles mélangent HTTP et règles — c'est le vrai chantier, pas le framework).

## 7.1 Country Packs (D6) — l'architecture anti-`if (country)`

**Options comparées** :
- *Config JSON géante* : déclaratif pur. Rejeté seul : les règles ont de la logique (arrondi 0,05, validation QRR mod-10, calcul de mentions conditionnelles) qu'un JSON ne porte pas sans inventer un DSL.
- *Héritage OO (classe FrancePays extends Pays)* : la logique partagée finit en super-classe fourre-tout. Rejeté.
- **Retenu : Strategy + données versionnées.** Une interface TypeScript unique, un module par pays qui la implémente, les *données* (taux, seuils, mentions) en base versionnées par date, la *logique* dans le module. Le cœur applicatif ne connaît que l'interface.

```ts
// backend/src/countries/types.ts — LE contrat. Le cœur n'importe que ceci.
export interface CountryPack {
  readonly code: "CH" | "FR";                      // extensible : "BE", "CA"
  readonly defaults: { currency: string; locale: string; documentLanguages: string[] };

  // Fiscalité — les taux viennent de la DB (VatRateSchedule), le pack les interprète
  vatRates(date: Date): Promise<VatRate[]>;
  resolveVatRegime(answers: OnboardingTaxAnswers): VatRegime;   // 3 questions → régime
  vatThresholds(regime: VatRegime): Threshold[];                // 100k CHF, seuils FR…

  // Monnaie
  rounding: RoundingStrategy;                       // CH: total à 0.05 optionnel

  // Conformité documentaire
  requiredMentions(doc: DocumentDraft, tenant: Tenant): Mention[];
  validateForIssue(doc: DocumentDraft, tenant: Tenant): IssueCheck[];  // le "contrôle pré-envoi"
  numberingPolicy(tenant: Tenant): NumberingPolicy; // continu sans trou (les deux)

  // Rendu
  paymentSection(doc: IssuedDocument): PaymentSectionSpec;  // CH: QR-bill ; FR: RIB/lien
  pdfTemplateOverrides(): TemplateOverrides;        // blocs Jinja2 spécifiques

  // Identité d'entreprise
  registryProvider(): RegistryProvider;             // UID (existe ✓) / SIRENE (existe ✓)
  companyIdLabel(): string;                         // "IDE/UID" / "SIREN"

  // Échange & exports
  exportFormats(): ExportFormat[];                  // CSV Banana/Crésus ; CSV ventes FR
  eInvoicing(): EInvoicingCapability;               // CH: none ; FR: facturx+pdp (flag)
}
```

**Règles d'application** :
1. Le dossier `backend/src/countries/{ch,fr}/` est le **seul** endroit du backend où le mot « France » ou « Suisse » a le droit d'exister. Une règle ESLint interdit `country ===` hors de ce dossier — l'architecture est *outillée*, pas seulement documentée.
2. Les **données fiscales vivent en base**, versionnées (`validFrom/validTo`) et seedées par migration : quand la Suisse change ses taux (elle l'a fait en 2024), c'est une ligne de données, pas un déploiement de code.
3. Le pack est résolu **une fois** par requête (`tenant.country → pack`) et injecté ; les documents émis **figent** le résultat (taux, mentions, section paiement) dans leur snapshot — un document ne dépend jamais du pack après émission.
4. Ajouter la Belgique = créer `countries/be/`, seeder ses taux, écrire ses fixtures de conformité. Zéro modification du cœur. Le test d'acceptation de l'architecture : *« la PR Belgique ne touche aucun fichier hors `countries/be/` et les seeds »*.

## 7.2 Schéma Prisma cible (extraits décisifs)

```prisma
enum Country { CH FR }
enum DocKind { QUOTE INVOICE CREDIT_NOTE DEPOSIT_INVOICE }
enum DocStatus { DRAFT ISSUED SENT VIEWED ACCEPTED REFUSED EXPIRED
                 PARTIALLY_PAID PAID OVERDUE CANCELLED }
enum EventType { CREATED ISSUED SENT VIEWED SIGNED REMINDED PAYMENT_RECORDED
                 CREDIT_NOTE_LINKED EXPIRED CANCELLED EMAIL_BOUNCED }

model Tenant {
  id          String   @id @default(cuid())
  country     Country
  currency    String                     // "CHF" | "EUR"
  locale      String                     // "fr-CH" | "fr-FR"
  legalName   String?
  legalForm   String?                    // EI, Sàrl, SASU… (libellés par pack)
  registryId  String?                    // UID ou SIREN — générique
  vatRegime   String                     // résolu par le pack (FRANCHISE_CH, ASSUJETTI_CH, FRANCHISE_293B…)
  vatId       String?
  numbering   Json                       // { quote: {prefix,resetYearly}, invoice: {...} }
  features    Json                       // { qrBill: true, facturx: false, ... }
  payment     Json                       // { iban?, qrIban?, refType: "QRR"|"SCOR"|"NONE", stripeAccountId? }
  memberships Membership[]               // V1 : 1 ligne (OWNER) — prêt pour V2
  // ... relations
}

model Membership {
  userId   String
  tenantId String
  role     MemberRole @default(OWNER)    // OWNER | EDITOR | VIEWER
  @@id([userId, tenantId])
}

model VatRateSchedule {
  id        String   @id @default(cuid())
  country   Country
  code      String                       // STANDARD | REDUCED | LODGING | ZERO | SUPER_REDUCED
  ratePpm   Int                          // 81000 = 8.1 % — entier, jamais de float
  validFrom DateTime
  validTo   DateTime?
  labels    Json                         // { "fr": "Taux normal", "de": "Normalsatz" }
  @@index([country, code, validFrom])
}

model Document {
  id           String    @id @default(cuid())
  tenantId     String
  kind         DocKind
  status       DocStatus @default(DRAFT)
  number       String?                   // null en DRAFT ; définitif à l'émission
  clientId     String
  currency     String
  totalNetCts  Int                       // TOUT en centimes entiers (D7)
  totalVatCts  Int
  totalCts     Int
  issueDate    DateTime?
  dueDate      DateTime?
  issuedAt     DateTime?                 // à partir de là : immuable (trigger DB en garde-fou)
  snapshot     Json?                     // émetteur, client, mentions, section paiement — figés
  publicToken  String?   @unique         // page hébergée (rotatif, révocable)
  relatedDocId String?                   // avoir→facture, solde→acompte, facture→devis
  lines        DocumentLine[]
  events       DocumentEvent[]
  payments     Payment[]
  artifact     DocumentArtifact?         // le PDF émis
  @@unique([tenantId, kind, number])
  @@index([tenantId, status, dueDate])
}

model DocumentLine {
  id           String  @id @default(cuid())
  documentId   String
  position     Int
  label        String
  description  String?
  quantityMilli Int                      // 1500 = 1,5 — entier aussi
  unit         String?
  unitPriceCts Int
  vatRateCode  String                    // référence le schedule…
  vatRatePpm   Int                       // …mais FIGE la valeur (un doc porte ses taux)
  totalCts     Int
}

model DocumentEvent {                    // source de vérité de l'historique + piste d'audit
  id         String    @id @default(cuid())
  documentId String
  type       EventType
  at         DateTime  @default(now())
  actor      String                      // "user:xxx" | "system:reminder" | "public:token"
  payload    Json?
  @@index([documentId, at])
}

model DocumentArtifact {                 // le PDF émis, jamais re-généré
  documentId String  @id
  storageKey String                      // objet S3-compatible (Infomaniak) — plus de Bytes en DB
  sha256     String
  sizeBytes  Int
  createdAt  DateTime @default(now())
}

model Payment {
  id         String   @id @default(cuid())
  documentId String
  amountCts  Int
  method     String                      // qr_transfer | stripe_card | twint | cash | other
  source     String                      // manual | stripe_webhook | camt (V2)
  paidAt     DateTime
}

model Session {                          // D12 — remplace le JWT
  id        String   @id                 // token opaque (random 256 bits)
  userId    String
  createdAt DateTime @default(now())
  expiresAt DateTime
  revokedAt DateTime?
  ip        String?
  userAgent String?
  @@index([userId])
}

model ReminderPolicy { /* séquence: [{offsetDays:-3,tone:"friendly"},{+3,...},{+10,...},{+30,"firm",requiresApproval:true}] */ }
model EmailMessage  { /* documentId?, to, template, providerId, status: queued|delivered|opened|bounced, events Json */ }
```

**Justifications des choix contestables** :
- *Entiers partout (centimes, milli-quantités, ppm)* : l'arithmétique monétaire en int est la seule qui ne ment jamais ; Decimal Prisma + `Number()` côté client (état actuel) garantit des divergences. Coût : des helpers `Money` (une journée). Stripe stocke en centimes ; ce n'est pas un hasard.
- *`snapshot` JSON plutôt que tables historisées* : un document émis est un fait, pas une projection — le JSON figé + le PDF + le hash suffisent légalement et simplifient tout. Les puristes voudraient de l'event sourcing complet : sur-ingénierie pour un solo.
- *PDF en stockage objet, plus en DB* : corrige la dérive actuelle (PJ en `Bytes`) avant qu'elle grossisse. Infomaniak fournit du S3-compatible au même endroit que l'hébergement.
- *Migration depuis l'existant* : script de fusion Devis/Factures → Document (kinds), statuts mappés vers l'enum, montants ×100 vers cts, `date` String parsées. Une migration douloureuse maintenant (peu de données réelles) contre une impossible dans un an.

## 7.3 Les autres décisions d'infrastructure

| Sujet | Options | Décision & justification |
|---|---|---|
| Jobs asynchrones (relances, emails, PDF, webhooks) | BullMQ+Redis / Temporal / **pg-boss** / cron naïf | **pg-boss (D11)** : file de jobs transactionnelle sur Postgres — zéro nouvelle pièce d'infra, retry/planification inclus, suffisant jusqu'à ~10⁵ jobs/jour. Redis viendra quand les chiffres l'exigeront, pas avant. Un solo dev meurt par le nombre de systèmes à opérer, pas par les IOPS. |
| Sessions | JWT actuel / JWT+blocklist / **sessions DB opaques** | **Sessions DB (D12)** : révocation réelle (logout, suspension, « déconnecter partout »), pas de secret à faire tourner, une lecture indexée par requête (négligeable). Le JWT n'apportait rien en mono-service — c'était de l'architecture par imitation. |
| Email | SES (pas cher, rugueux) / Postmark (délivrabilité culte) / **Resend** (DX) | **Postmark** pour le transactionnel critique (documents, relances — la délivrabilité EST le produit : une relance en spam = promesse cassée) ; le marketing/lifecycle peut vivre ailleurs. Décision inverse de l'intuition « DX d'abord » : ici la délivrabilité prime. Domaine dédié `mail.otabill.com`, DKIM/SPF/DMARC dès le premier jour. |
| Hébergement | AWS/GCP (surdimensionné) / Hetzner (imbattable prix) / **Infomaniak** (CH) | **Infomaniak (D15)** : VPS + Postgres managé + S3-compatible, données en Suisse — surcoût ~30-50 €/mois qui devient une **ligne de la landing page** (« hébergé en Suisse ») valant plus cher en conversion qu'en facture. Docker Compose conservé ; backups managés + pg_dump externe chiffré, restauration testée mensuellement (rituel calendrier). |
| Observabilité | Rien (actuel) / stack Grafana / **Sentry + Better Stack + PostHog** | Le trio SaaS léger : erreurs (Sentry front+back), uptime+logs (Better Stack), produit (PostHog EU). Coût < 50 €/mois, mise en place 1 jour. La stack self-hosted attendra une équipe. |
| Front | SPA actuelle / migration Next SSR | SPA conservée pour l'app ; **le site public (landing, générateur QR, pages document hébergées) devient un projet Astro séparé** avec SSR/statique — SEO et perf là où ils comptent, sans toucher l'app. Deux déploiements, une frontière nette. |
| API interne | REST actuel / tRPC / **REST + zod partagé** | Schémas zod dans un package partagé `packages/contracts` (monorepo léger npm workspaces) : validation backend ET types frontend dérivés, sans framework de plus. |
| i18n | — | Clés de traduction dès la V1 pour **PDF + emails + page publique** (fr-CH, fr-FR, de-CH ensuite) via un simple dictionnaire par locale dans les templates ; l'UI de l'app reste FR jusqu'à l'expansion alémanique (décision assumée : traduire l'UI avant d'avoir des utilisateurs germanophones serait du travail d'avance). Formats nombres/dates via `Intl` avec la locale du **document**, pas du navigateur. |
| Feature flags | LaunchDarkly etc. / **colonne `features` du tenant + constantes de release** | Deux niveaux maison : flags par tenant (JSON, pour les capacités pays/plan) + flags de release en env var. Un service de flags externe pour un solo est un gadget. |
| Migrations | — | Prisma Migrate, avec la règle **expand → migrate → contract** (jamais de migration destructive en un déploiement), et les seeds fiscaux (taux, seuils) versionnés comme des migrations de données. CI valide chaque migration sur base vierge (existant ✓) **et** sur un dump anonymisé de prod (à ajouter). |

## 7.4 PDF & templates (D9)

- **Un moteur** : pdf-service WeasyPrint. jsPDF, ses polices embarquées et `pdfRender/pdfRaster` sont supprimés (≈ −2 500 lignes et un bundle allégé). L'aperçu live de l'éditeur appelle `/preview-pdf` avec debounce 400 ms + cache par hash du payload — latence perçue équivalente, fidélité parfaite (l'aperçu EST le rendu).
- **Templates** : Jinja2 avec héritage — `base.html.j2` (structure, typographie) → `theme_{clair,encre,classique,marque}.j2` (4 thèmes finis, D-réglages actuels dépréciés) → blocs injectés par le Country Pack : `{% block payment_section %}` (QR-bill via lib `qrbill` / RIB+lien FR), `{% block legal_mentions %}`.
- **Factur-X ready** : la génération PDF/A-3 + XML CII est une extension du pdf-service (lib `factur-x`), derrière le flag `facturx` — développée en 2027, architecturée maintenant (le renderer reçoit déjà un payload structuré complet, il suffit d'un second serializer).
- **Artefacts** : à l'émission, le PDF est rendu une fois, stocké, hashé ; la page hébergée et les emails servent cet artefact. La preview reste dynamique. Règle absolue : **un document émis n'est jamais re-rendu** (un changement de template ne doit jamais altérer le passé).

## 7.5 Sécurité (consolidation, pas révolution)

Acquis conservés : isolation tenant testée, origin guard, rate limiting, liste blanche MIME. Ajouts V1 : sessions révocables (D12), reset mot de passe, vérification email, mot de passe ≥ 8 + HIBP, CSP stricte sur l'app (rendue possible par la purge des styles inline), HSTS documenté, suppression des secrets de seed, chiffrement au repos des champs sensibles (IBAN) via clé applicative, export/suppression de compte self-service (RGPD/nLPD), page sécurité publique. Audit externe léger (pentest 2-3 jours) avant le lancement payant — budget ~3-5 k, c'est le prix d'un logo de confiance.

---

# 8. La stratégie IA

## 8.0 Doctrine

Trois principes non négociables, issus des échecs observés sur le marché (les « chatbots » plaqués de Bexio-like et la fatigue IA générale) :

1. **L'IA d'OtaBill est un employé, pas un oracle.** Elle prépare, vérifie, rédige, alerte ; l'humain approuve. La délégation s'élargit avec la confiance gagnée (relance douce auto en V1 → palier ferme auto en V2 → gestion déléguée en V3), jamais l'inverse.
2. **Le différenciant n'est pas le modèle, c'est le contexte.** N'importe qui appelle la même API. Personne d'autre ne possède : les prix réellement pratiqués par l'utilisateur (catalogue + historique), les comportements de paiement de ses clients, son régime fiscal résolu, les règles de son Country Pack. Chaque appel IA est enrichi de ce contexte — c'est notre RAG métier, et il s'améliore à chaque document (§12 : c'est aussi le moat).
3. **Chaque usage IA a un coût unitaire connu et un ROI mesuré.** Un draft de devis ≈ quelques centimes d'API ; s'il économise 15 minutes, le ROI est ~500×. Tout usage qui ne passe pas ce test est coupé.

**Décision moteur (D13)** : API LLM hébergée, streaming systématique, timeout court, fallback gracieux (« Otarie n'est pas disponible, l'éditeur reste là »). Ollama/Hermes 3 est retiré du chemin critique — 10-120 s sans streaming sur un modèle 8B, c'était l'anti-démo de notre propre argument. Le tool-registry existant (11 outils, bien conçu) est conservé : c'est le squelette de l'agent V2-V3.

## 8.1 Les douze assistants, évalués froidement

| Assistant | Ce qu'il fait concrètement | Valeur utilisateur | ROI produit | Difficulté | Verdict |
|---|---|---|---|---|---|
| **Devis** (brief → document aux prix réels) | Texte libre ou email client collé → lignes, prix depuis l'historique, conditions | Maximale — le « wow » d'entrée | Conversion + activation | Moyenne (infra à 80 % existante) | **V1** |
| **Conformité** (contrôle pré-envoi) | Totaux, TVA vs régime, mentions du pack, adresse client, cohérences | Maximale — c'est la promesse « sans peur » | Rétention + différenciation | Moyenne (règles du pack + LLM pour l'explication) | **V1** |
| **Relance** (rédaction contextuelle) | Messages calibrés au ton, à l'historique et au palier | Forte | La feature qui vend l'abonnement | Faible (posé sur l'infra relances) | **V1** |
| Commercial (suivi des devis) | Détecte devis muets, suggère la relance commerciale, analyse les taux d'acceptation par prix | Forte | Rétention | Faible-moyenne | **V1.5** |
| Client (résumé 360°) | « Résume ma relation avec X avant mon call » : CA, délais, litiges, derniers échanges | Moyenne-forte | Engagement | Faible (données déjà structurées) | **V1.5** |
| Analytique (Q&A sur ses chiffres) | « Combien m'a rapporté X en 2025 ? » — outils `searchDocuments`/`analyzeDashboard` dormants à brancher | Forte | Effet démo + rétention | Moyenne | **V2** |
| Trésorerie (prédiction) | Encaissements pondérés par la probabilité (comportement passé de chaque client) | Forte | Upsell Pro | Moyenne (stats simples + LLM pour la narration) | **V2** |
| Financier (scoring impayés) | Risque de retard par client, alerte dérive (« 12 j → 31 j ») | Forte | Différenciation | Moyenne | **V2** |
| TVA (assistant du régime) | « Je facture un client à Lyon depuis Lausanne, TVA ? » — répond depuis le pack, avec disclaimer | Forte (anxiété réelle) | Confiance + SEO (version publique) | Moyenne — **risque : le droit fiscal se trompe cher** → réponses sourcées sur les règles du pack uniquement, jamais de génération libre | **V2, périmètre borné** |
| Onboarding | Régime résolu par 3 questions, imports guidés, « recrée mon modèle depuis ce PDF » | Forte au jour 1 | Activation | Moyenne (OCR pour l'import) | Questions : **V1** ; import PDF : **V2** |
| Productivité (agent multi-tours) | « Facture la maintenance de mars à Dupont et relance ses impayés » → plan → approbation → exécution via le tool registry | Très forte à terme | Le produit final | Élevée (fiabilité d'agent sur actions réelles) | **V3** — pas avant : un agent qui se trompe sur de l'argent détruit plus de confiance que dix démos n'en créent |
| Juridique (CGV, mise en demeure) | Génère CGV par métier/pays, courriers de recouvrement types | Moyenne | Contenu + upsell | Moyenne — même risque que TVA : templates validés par un juriste, l'IA personnalise, elle n'invente pas | **V2** |
| Support (aide contextuelle) | Répond depuis la doc + le contexte du compte (« pourquoi ma facture n'a pas de TVA ? ») | Moyenne | Déflection support (précieux pour un solo !) | Faible-moyenne | **V2** — dès que le volume de tickets le justifie |

**À éviter, définitivement** : le chat généraliste sans outils ; la « suggestion de prix optimale » sans données de marché (de l'astrologie tant que le benchmark anonymisé n'a pas la masse critique — V3+, opt-in) ; la voix ; l'IA décorative (résumés que personne n'a demandés) ; toute IA qui **envoie** sans approbation avant V3.

## 8.2 Implémentation V1 (2 semaines de dev, pas plus)

- Un module `backend/src/ai/` : client LLM streamé (SSE jusqu'au front), prompts versionnés dans le repo, contexte-builder (catalogue + stats client + pack pays), budget par tenant (plafond mensuel d'appels par plan — le Free a droit à 5 générations/mois : l'IA est aussi un levier d'upsell).
- Le contrôle pré-envoi est **hybride** : les vérifications dures sont du code (règles du pack — jamais déléguées au LLM), le LLM rédige les explications et attrape les incohérences floues (« le libellé dit 3 jours, la quantité dit 5 »). Fiabilité du code, pédagogie du modèle.
- Chaque interaction IA est journalisée (prompt, coût, accepté/modifié/rejeté) : le taux d'acceptation des drafts est LA métrique de qualité IA, revue chaque semaine.

---

# 9. La stratégie produit

## 9.1 Trajectoire en une ligne

**V1 ferme la boucle (devis→payé) en Suisse. V1.5 la rend inarrêtable (paiement en ligne, mobile). V2 la rend intelligente et l'étend (analytique, DE, fiduciaires). V3 la rend européenne et déléguée (France/PDP, agent, benchmark).**

## 9.2 V1 — « La boucle » (12 semaines, guillotine D4)

Les **9 capacités**, et rien d'autre :
1. Socle domaine : Document unifié, statuts enum, argent en centimes, immutabilité + avoirs, Country Packs CH/FR (le pack FR existe dès la V1 avec ses taux et mentions — non commercialisé, il garantit l'architecture).
2. QR-facture conforme SIX.
3. Envoi email + page de document hébergée (consultation, acceptation/signature de devis, tracking vu).
4. Relances automatiques (une séquence par défaut bien conçue, personnalisation par client).
5. IA V1 : brief→devis aux prix réels, contrôle pré-envoi, rédaction d'emails (streaming).
6. Onboarding pays (UID/SIREN → profil, régime TVA en 3 questions) + import clients CSV.
7. Dashboard « où en est mon argent » + impayés/aging + digest hebdo.
8. 4 thèmes PDF finis. Exports : CSV ventes + ZIP PDF + export complet du compte.
9. Commercialisation : inscription ouverte, Free/Solo/Studio via Stripe Billing, CGU/privacy, landing Astro + générateur QR public.

**Refusé en V1, explicitement** (et pourquoi) : lien de paiement Stripe sur factures (V1.5 — la QR-facture couvre le paiement suisse au lancement, Stripe Connect ajoute du KYC et du support qu'on absorbe mieux à +2 mois) ; acomptes (V1.5 — le tertiaire pur signe des totalités ; requis avant d'ouvrir aux artisans) ; PWA (V1.5) ; portail client multi-documents (V2) ; multi-utilisateurs (V2) ; dépenses/OCR (V2+) ; API publique (V2) ; allemand (V2) ; Factur-X actif (2027). Chaque report est un choix de survie, pas un oubli.

## 9.3 V1.5 — « Payé en un clic » (mois 4-6)

Lien de paiement Stripe + TWINT sur la page facture · acomptes/soldes · PWA mobile (consulter/relancer/encaisser) · assistant commercial (devis muets) · résumé client · accès fiduciaire lecture seule + exports Banana/Crésus peaufinés · marque blanche (plan Studio) · bilan annuel partageable.
**Refusé** : tout le reste. V1.5 n'ajoute que ce qui accélère le cash ou la recommandation.

## 9.4 V2 — « Intelligent et alémanique » (mois 7-14)

Documents en allemand + UI de-CH · rapprochement CAMT.053/054 (le « payé » automatique suisse — différenciateur majeur vs tout le monde sauf Bexio) · Q&A analytique + prédiction trésorerie + scoring impayés · assistant TVA borné · segment artisans (situations simples, acomptes multiples) · multi-utilisateurs (Membership déjà en place) · API + webhooks (les intégrations demandées, pas imaginées).
**Refusé** : la France commerciale tant que le partenariat PDP n'est pas signé et testé ; la compta.

## 9.5 V3 — « Européen et délégué » (mois 15-24+)

Lancement France (Factur-X via PDP partenaire, e-reporting, mentions FR actives, pricing €, import Freebe/Abby) · agent Otarie multi-tours avec délégation progressive · benchmark de prix anonymisé opt-in (si masse critique) · portail client universel · Belgique en éclaireur de l'« Europe » (le test de l'architecture : un pack, des seeds, des fixtures).

---

# 10. La stratégie business

## 10.1 Pricing (D16) — le raisonnement avant les chiffres

Contraintes : (a) le gratuit existe chez les concurrents — il faut une réponse, mais étroite ; (b) l'ARPU suisse peut être 2× le français — il faut des prix par marché, pas une conversion de devise ; (c) un solo dev veut UN axe de packaging simple, pas une grille de modules à la Bexio (leur grille est leur point faible perçu n°1).

**Options de modèle comparées** : essai 14 j sans free (maximise la conversion courte, mais tue la boucle virale du pied de page et le générateur QR) / freemium large (10+ docs — cannibalise Solo, coût de serving IA) / **freemium étroit + essai Pro complet 14 j au signup** : retenu — le free est un canal marketing permanent, l'essai montre le produit entier, la limite (3 documents/mois) correspond exactement au moment où un indépendant devient sérieux.

| | **Free** | **Solo — 19 CHF/mois** (ou 190/an) | **Studio — 29 CHF/mois** (ou 290/an) |
|---|---|---|---|
| Documents | 3/mois, pied de page OtaBill | Illimités | Illimités |
| QR-facture, envoi email, page hébergée | ✓ | ✓ | ✓ |
| Relances automatiques | — (manuelle 1 clic) | ✓ | ✓ + séquences personnalisées |
| IA | 5 générations/mois | Illimitée (fair use) | Illimitée |
| Marque blanche, thèmes premium | — | — | ✓ |
| Multi-utilisateurs (V2), accès fiduciaire | — | — | ✓ |
| Support | Standard | Prioritaire | Prioritaire + onboarding 1:1 |

France 2027 : Solo 12 € / Studio 19 € (positionnés une marche au-dessus de Freebe, justifiée par l'IA + la conformité PDP incluse — la conformité e-invoicing sera **incluse**, pas un module payant : c'est l'arme contre les acteurs qui la factureront en option).
Upsells ultérieurs (jamais en V1) : take-rate optionnel sur paiements Stripe (déjà margé par Stripe, on ajoute 0,4-0,9 % plafonné), SMS de relance en pack, archivage certifié.

## 10.2 Unit economics cibles

| Métrique | Cible 12 mois | Raisonnement |
|---|---|---|
| ARPU blended | ~21 CHF/mois | Mix 70 % Solo / 30 % Studio, annuel poussé |
| Marge brute | > 85 % | Coûts variables : LLM (~0,5-1,5 CHF/user/mois), email, Postmark, infra mutualisée |
| Churn mensuel | < 2,5 % (cible < 2 % à 24 mois) | Le churn de cette catégorie est structurellement bas une fois l'historique installé (cf. §12) |
| LTV | ~700-900 CHF | ARPU × marge ÷ churn ≈ 21 × 0,85 ÷ 0,022 |
| CAC blended cible | < 120 CHF (payback < 6 mois) | Phase 1 quasi organique (CAC ~30-60) ; le CAC payant viendra avec la France |
| Seuil de viabilité solo | ~350 payants (~7 500 CHF MRR) | Couvre coûts + un salaire fondateur modeste — atteignable à M9-M12 en Romandie |
| Budget outillage | < 400 CHF/mois | Infomaniak, Postmark, Sentry/BetterStack/PostHog, LLM API, Stripe |

> **Objection du VC** : « la Romandie plafonne ton TAM à quelques milliers de comptes. » Exact — et assumé : la Romandie est le laboratoire rentable (350 comptes = viabilité), pas le marché final. La courbe de croissance vient de la France 2027 et de l'alémanique. Un plafond local rentable vaut mieux qu'un gouffre national financé.

---

# 11. La stratégie d'acquisition

## 11.1 Phase 1 (M1-M9, Suisse romande) — la conquête artisanale

Par ordre de ROI décroissant, avec la discipline de n'en mener que trois de front :

1. **Les 100 premiers à la main** (« do things that don't scale ») : réseau direct, coworkings Lausanne/Genève/Fribourg, communautés Slack/Discord d'indés romands, DM personnalisés. Chacun reçoit un onboarding 1:1 de 15 min avec le fondateur — chaque session est aussi une séance de recherche utilisateur. Objectif : 100 comptes actifs, 15 témoignages nominatifs.
2. **Le générateur public de facture QR gratuit, sans compte** (D18) : l'aimant parfait — intention maximale (« facture QR gratuite », « modèle facture suisse »), concurrence SEO locale faible, conversion naturelle (« créez un compte pour la retrouver et être payé plus vite »). Étendu ensuite : validateur de QR-facture, calculateur TVA CH, calculateur de TJM.
3. **Fiduciaires romandes** (canal B2B2C) : offre dédiée — export propre, accès lecture gratuit, page « pour les fiduciaires ». Objectif M9 : 10 fiduciaires qui recommandent. Une fiduciaire = 10-50 clients et une caution de crédibilité.
4. **Le produit comme média** : pied de page cliquable des documents (chaque facture envoyée est vue par un prospect B2B), page hébergée soignée, bilan annuel partageable.
5. **Contenu SEO local** (site Astro) : guides « TVA indépendant suisse », « seuil 100 000 CHF », « facturer un client français depuis la Suisse » (la niche frontalière = notre positionnement unique), comparatifs « OtaBill vs Bexio », « vs Magic Heidi » — honnêtes, y compris sur ce qu'ils font mieux (l'honnêteté convertit et se partage).
6. **Presse et communautés** : la presse tech/éco romande aime les histoires locales ; un lancement Product Hunt pour le générateur QR (pas pour l'app).

**Volontairement exclus en phase 1** : Google Ads (CPC élevés, volume romand faible — à tester ponctuellement sur « bexio alternative » seulement), LinkedIn Ads (cher, cible large), cold email de masse (grille la marque locale), YouTube (coût de production, pas avant d'avoir des cas clients), programme d'ambassadeurs formel (prématuré — le parrainage simple suffit).

## 11.2 Phase 2 (M10+, préparation France) — semer avant la vague

Dès M10 (un an avant le lancement commercial FR) : pages SEO réforme (« Factur-X micro-entrepreneur », « PDP obligatoire 2027 », « facture électronique auto-entrepreneur ») — le volume de recherche explosera en 2027, l'autorité de domaine se construit maintenant ; kit réforme téléchargeable (capture d'emails) ; webinaires avec des experts-comptables ; comparateurs vs Freebe/Abby ; partenariats avec les créateurs de contenu freelancing FR (newsletters, YouTube — sponsoring ciblé, pas de l'influence de masse). Au lancement : import Freebe/Abby en un clic + offre de switch (6 mois -50 %).

---

# 12. La stratégie de rétention

## 12.1 La thèse : on ne retient pas par la friction, on retient par l'accumulation

Décision contre-intuitive assumée : **l'export complet reste à un clic, pour toujours, et on le dit sur la landing.** Pourquoi : la peur d'être piégé est LE frein d'adoption n°1 sur cette catégorie (tout le monde a un traumatisme Bexio/legacy) ; la liberté de partir vend plus d'abonnements que le verrou n'en retient. Le verrou, on le construit ailleurs — là où il est légitime :

| Mécanisme | Nature du verrou | Force |
|---|---|---|
| **L'historique de prix** — l'IA devient plus juste à chaque document ; chez un concurrent, elle repart de zéro | Donnée accumulée | ⭐⭐⭐⭐⭐ |
| **Les comportements clients appris** — délais de paiement, tons de relance qui marchent | Donnée accumulée | ⭐⭐⭐⭐ |
| **Les automatisations configurées** — séquences, tons, modèles : un « employé formé » qu'on ne re-forme pas ailleurs | Configuration | ⭐⭐⭐⭐ |
| **L'archive légale** — 10 ans de documents hashés, horodatés, exportables mais dont la valeur probante vit ici | Conformité | ⭐⭐⭐ |
| **Les clients habitués** — la page de paiement/signature que les clients du client connaissent | Réseau externe | ⭐⭐⭐ |
| **Le numéro continu** — changer d'outil en cours d'exercice = gérer une rupture de séquence (friction réelle, pas artificielle) | Métier | ⭐⭐ |

## 12.2 Les rituels de preuve (le produit montre son travail)

- **Digest hebdo** (le seul email récurrent) : encaissé, relancé, à décider — 20 secondes de lecture, une action max.
- **Notifications d'événements** : vu, signé, payé — chaque notification est une dose de « ça travaille pour moi ».
- **Preuve mensuelle** : « Otarie a envoyé 6 relances, 3 100 CHF encaissés suite à relance » — le lien direct entre l'abonnement et l'argent.
- **Bilan annuel** : la preuve de travail + l'objet partageable + le moment du renouvellement.
- **Un insight proactif par mois maximum** : la rareté préserve la crédibilité (l'erreur Intercom/HubSpot : noyer l'utilisateur de « insights » décoratifs jusqu'à l'entraîner à tout ignorer).

## 12.3 Anti-churn opérationnel

Churn involontaire (CB expirée) : dunning Stripe configuré + email humain — 20-40 % du churn SaaS est involontaire, le traiter vaut tous les programmes de fidélité. Départ volontaire : formulaire de sortie en 1 question + offre de downgrade Free (jamais de compte mort : un Free reste un ambassadeur passif et un réactivable). Signal d'alerte : zéro document en 45 jours → email « tout va bien ? » écrit comme un humain, pas comme un CRM.

---

# 13. Les « Wow Features » — 108 idées

Légende : ★ = idée rare ou inédite sur ce marché · [V1] [V1.5] [V2] [V3] = fenêtre cible · 🇨🇭/🇫🇷/🌍 = marché. Les idées sont jugées sur un seul critère : provoquer « comment j'ai pu vivre sans ça ? ». Celles qui ne le provoqueraient pas ont été coupées avant d'entrer dans la liste.

### Devis & vente
1. ★ **Prix de mémoire** — chaque ligne suggérée affiche « votre tarif habituel : 480 CHF/j (12 devis) » [V1] 🌍
2. **Brief → devis en streaming**, chaque ligne éditable à l'arrivée [V1] 🌍
3. ★ **Coller un email client → devis pré-rempli** (extraction du besoin, du budget évoqué, du ton) [V1.5] 🌍
4. **Signature en ligne tracée + horodatée**, sans compte pour le client [V1] 🌍
5. **« Votre devis a été lu 4 fois »** — le signal d'achat le plus actionnable qui existe [V1] 🌍
6. ★ **Relance commerciale au bon moment** : Otarie propose de relancer quand le devis vient d'être re-consulté [V2] 🌍
7. **Expiration automatique** avec rappel J-5 au client (« ce devis expire vendredi ») — l'urgence polie [V1.5] 🌍
8. **Options cochables** dans le devis (le client compose, le total s'ajuste, l'upsell est intégré) [V2] 🌍
9. ★ **Cimetière des devis perdus** : raison de perte en 1 clic → « vous perdez 70 % des devis > 8 000 CHF ; proposez des lots » [V2] 🌍
10. **Duplication intelligente** : « refaire comme pour X, adapté à Y » (l'IA transpose) [V1.5] 🌍
11. ★ **Mode négociation** : le client peut proposer un commentaire/contre-offre sur la page du devis au lieu de disparaître [V2] 🌍
12. **Devis multilingue en un clic** (FR→DE/EN/IT), miroir juré du document source [V2] 🇨🇭
13. **Acompte à la signature** : signer = payer 30 % dans le même geste [V1.5] 🌍
14. ★ **Taux de signature par gamme de prix** affiché au moment de chiffrer (« à ce prix, vous signez 8 fois sur 10 ») [V2] 🌍

### Facturation
15. **QR-facture parfaite** — scan e-banking, référence QRR auto-rapprochable [V1] 🇨🇭
16. **Contrôle pré-envoi** : 6 vérifications ✓/⚠ expliquées en français humain [V1] 🌍
17. ★ **« Pourquoi je ne peux pas modifier ? »** — la contrainte légale expliquée et vendue comme protection, avoir créé en 1 clic [V1] 🌍
18. **Échéance qui se calcule toute seule** depuis les conditions (« 30 j fin de mois » compris) [V1] 🌍
19. **Factures récurrentes** avec pause vacances [V1.5] 🌍
20. ★ **Détecteur de facture oubliée** : « le devis X est signé depuis 18 jours et n'a jamais été facturé » [V1.5] 🌍
21. **Arrondi 0,05 CHF natif** — le détail qui dit « conçu ici » [V1] 🇨🇭
22. **Avoir partiel guidé** (montant, lignes, motif) [V1] 🌍
23. **Factur-X invisible** : le client reçoit un PDF normal, l'administration reçoit son XML — l'utilisateur ne voit rien [V3] 🇫🇷
24. ★ **Hash public vérifiable** de chaque facture (QR discret « vérifier l'authenticité ») — anti-fraude au président pour les clients du client [V2] 🌍

### Encaissement & relances
25. **Relances qui travaillent la nuit** — la séquence par défaut bien réglée, activée d'office [V1] 🌍
26. ★ **Le rapport de relance** : « 6 relances envoyées, 3 100 CHF encaissés suite à relance » — l'abonnement se justifie tout seul [V1] 🌍
27. **Ton de relance par client** (ce client-là, toujours en douceur) [V1] 🌍
28. ★ **Pause automatique de relance** quand le client répond à l'email (détection de réponse) [V2] 🌍
29. **Paiement partiel** : solde restant affiché, relancé sur le solde uniquement [V1.5] 🌍
30. **TWINT sur la page de facture** [V1.5] 🇨🇭
31. ★ **Rapprochement CAMT « à la Tinder »** : importer le relevé, confirmer les correspondances proposées d'un clic (pattern Xero, personne ne le fait pour les solos CH) [V2] 🇨🇭
32. **Confetti de paiement** + push « 4 800 CHF encaissés — payé en 9 jours ✨ » [V1] 🌍
33. ★ **Délai de paiement prédit** à l'émission (« ce client paiera vers le 12 mars ») [V2] 🌍
34. **Mise en demeure générée** (modèle validé juriste, personnalisé par l'IA) [V2] 🌍
35. ★ **Météo de trésorerie** : « semaine prochaine : 6 200 CHF attendus, dont 4 800 fiables » [V2] 🌍
36. **Escalade en un clic** vers un partenaire de recouvrement, dossier pré-monté [V3] 🌍

### Clients & CRM
37. **Fiche client = 3 chiffres qui comptent** : CA, délai moyen (tendance), taux de signature [V1] 🌍
38. **Création par n° d'entreprise** : UID/SIREN → tout se remplit [V1] 🌍
39. ★ **Alerte dérive de paiement** : « X payait à 12 j, maintenant 31 j » — le signal faible avant l'impayé [V2] 🌍
40. ★ **Résumé pré-call** : « résume ma relation avec X » avant un rendez-vous [V1.5] 🌍
41. **Multi-contacts avec routage** (la facture à la compta, le devis au décideur) [V1.5] 🌍
42. ★ **Alerte dépendance** : « X = 46 % de votre CA cette année » [V2] 🌍
43. **Import Bexio/smallinvoice/Excel guidé** — le déménagement en 10 minutes [V1] 🇨🇭
44. **Notes horodatées sur client** mêlées à la timeline des documents [V1.5] 🌍

### IA & copilote
45. ★ **L'IA qui connaît VOS prix** — pas des prix génériques : le différenciateur racine [V1] 🌍
46. **Emails rédigés au ton configuré une fois** (chaleureux/neutre/formel) [V1] 🌍
47. ★ **Q&A sur ses chiffres** : « combien m'a rapporté X en 2025 ? », « qui me doit de l'argent ? » [V2] 🌍
48. ★ **« Recrée mon modèle »** : uploader une ancienne facture PDF → OtaBill reproduit la mise en page et importe l'historique [V2] 🌍
49. **Assistant TVA borné** : « client à Lyon, moi à Lausanne : TVA ? » — sourcé sur les règles du pack, jamais inventé [V2] 🌍
50. ★ **Détection d'incohérences floues** : « le libellé dit 3 jours, la quantité dit 5 » [V1] 🌍
51. **Agent multi-tours** : « facture la maintenance de mars à Dupont et relance ses impayés » → plan → OK → fait [V3] 🌍
52. ★ **Benchmark anonymisé opt-in** : « les devs séniors facturent 550-700 CHF/j dans votre canton » [V3] 🌍
53. ★ **Négociateur d'échéance** : l'IA propose un échéancier au client en retard (avec accord de l'utilisateur) [V3] 🌍
54. **Catégorisation auto du catalogue** (le bazar de prestations devient une bibliothèque) [V2] 🌍

### Conformité & sérénité
55. **Régime TVA résolu en 3 questions humaines** à l'onboarding [V1] 🌍
56. ★ **Jauge de seuil vivante** : « 82 400 / 100 000 CHF — à ce rythme, seuil atteint en novembre » [V1.5] 🇨🇭 (miroir FR [V3])
57. **Mentions qui apparaissent seules** selon le pays, le régime, le type de client [V1] 🌍
58. ★ **« Ce qui change si… »** : simulateur de passage de seuil/statut (franchise → assujetti : impact sur vos prix, lettres types pour prévenir vos clients) [V2] 🌍
59. **Radar réglementaire** : « la réforme FR vous concernera en sept. 2027 — on s'en occupe, voilà le calendrier » [V2] 🇫🇷
60. **Dossier « contrôle fiscal »** : export piste d'audit complet en un clic [V3] 🇫🇷
61. ★ **Preuves d'envoi opposables** : chaque envoi/ouverture/signature journalisé et exportable (utile en litige) [V1] 🌍
62. **Livre des recettes micro auto** [V3] 🇫🇷

### Fiduciaire & export
63. **Export « prêt pour ma fiduciaire »** : Banana/Crésus/CSV, période, en un clic [V1] 🇨🇭
64. ★ **Accès fiduciaire en lecture** — gratuit pour elle, prescripteur pour nous [V1.5] 🇨🇭
65. ★ **Dossier annuel automatique** : le 5 janvier, le ZIP de l'année est prêt (docs + journal + justificatifs) [V2] 🌍
66. **Export complet du compte en un clic, promis sur la landing** — la liberté comme argument [V1] 🌍

### Dashboard & pilotage
67. **4 chiffres, une question** : « où en est mon argent ? » [V1] 🌍
68. **La zone « À faire » générée** (devis muets, factures échues, brouillons oubliés) [V1] 🌍
69. ★ **Objectif annuel avec rythme requis** : « pour 120 k, il faut signer 9 800/mois ; vous êtes à 11 200 » [V1.5] 🌍
70. ★ **« Cash bloqué »** en KPI permanent : la somme en retard, énorme et rouge, cliquable [V1] 🌍
71. **Digest hebdo 20 secondes** [V1] 🌍
72. ★ **Bilan annuel partageable** façon Wrapped (CA, top client, délai moyen, docs émis) [V1.5] 🌍
73. **Comparaison N/N-1 par trimestre** [V2] 🌍
74. ★ **Saisonnalité détectée** : « vos étés sont creux ; envoyez vos devis de rentrée en juin » [V3] 🌍

### Expérience & vitesse
75. **⌘K partout** : chercher un doc, créer, naviguer, agir [V1.5] 🌍
76. **Éditeur au clavier** : Entrée = ligne, ⌘D = dupliquer, ⌘Entrée = aperçu [V1] 🌍
77. **Undo universel** (toast 5 s) au lieu des modales de confirmation [V1] 🌍
78. **Autosave paranoïaque** — fermer l'onglet ne perd jamais rien [V1] 🌍
79. ★ **Mode démo effaçable** : essayer avec de fausses données, tout nettoyer en un clic [V1] 🌍
80. **Timeline du document** : créé → envoyé → vu ×3 → signé → payé, en une ligne [V1] 🌍
81. ★ **« Reprendre où j'en étais »** : l'app rouvre sur le brouillon interrompu [V1.5] 🌍
82. **Page publique < 1 s**, parfaite sur mobile — l'écran vu par le monde [V1] 🌍
83. **Raccourci « facture d'hier »** : re-facturer la même chose au même client en 2 clics [V1.5] 🌍
84. ★ **Champ de création universel** : taper « logo 800 dupont » → devis pré-monté (parsing naturel) [V3] 🌍

### Mobile
85. **PWA : consulter, relancer, encaisser** — les 3 usages mobiles réels [V1.5] 🌍
86. **Push « payé »** — la meilleure notification du monde [V1.5] 🌍
87. ★ **Widget écran d'accueil** : cash en attente / en retard [V3] 🌍
88. **Facture simple en 3 écrans** depuis le téléphone [V2] 🌍
89. ★ **Scan de QR-facture fournisseur** → dépense enregistrée [V3] 🇨🇭

### Onboarding & switch
90. **Profil rempli par le registre** (UID/SIREN) en 10 secondes [V1] 🌍
91. ★ **« Détecteur de régime »** : 3 questions, zéro jargon, mention légale configurée et expliquée [V1] 🌍
92. **Import concurrent en un clic** (Bexio/Freebe/Abby CSV) [V1 CH / V3 FR] 🌍
93. ★ **Reprise de numérotation** : « votre dernière facture était F-2026-0041 ? On continue à 0042 » — le détail qui lève LE frein du switch en cours d'année [V1] 🌍
94. **Checklist d'activation récompensée** (complétée = 1 mois offert) [V1] 🌍

### Croissance & communauté
95. **Générateur QR public gratuit** sans compte [V1] 🇨🇭
96. ★ **Validateur de QR-facture public** (« votre QR est-il conforme ? ») — aimant B2B inattendu [V1.5] 🇨🇭
97. **Calculateur de TJM publié** [V1.5] 🌍
98. **Parrainage simple** : 1 mois offert des deux côtés [V1.5] 🌍
99. ★ **Pied de page intelligent** : « Facture créée en 90 s avec OtaBill » → page de conversion contextualisée au métier de l'émetteur [V1] 🌍
100. **Changelog public vivant** — la preuve de vie qui crée la confiance (règle Linear) [V1] 🌍

### Inclassables (et assumées)
101. ★ **Mode congés** : « je pars 3 semaines » → relances en pause ou déléguées, réponse auto sur la page publique, digest suspendu [V2] 🌍
102. ★ **Détection de doublon** : « vous avez déjà facturé une prestation très similaire à X le 12 mars » [V2] 🌍
103. ★ **Le son du paiement** : signature sonore optionnelle du « payé » (le « cha-ching » de Shopify a une valeur émotionnelle documentée) [V1.5] 🌍
104. ★ **Lettre de prévenance de hausse de tarif** : l'IA aide à annoncer +8 % à ses clients historiques, avec le bon ton et la bonne date [V3] 🌍
105. ★ **« Qui est ce client ? »** : enrichissement public à la création (site, taille, actualité récente) pour calibrer le devis [V3] 🌍
106. ★ **Assurance ponctualité** (exploration V3+) : partenariat affacturage/assurance-crédit — « soyez payé à 30 jours quoi qu'il arrive » sur les factures scorées vertes [V3+] 🌍
107. ★ **Certificat de bonne conduite de paiement** : un client peut afficher « paie en 8 jours en moyenne (vérifié OtaBill) » — l'embryon d'un réseau de confiance inter-entreprises [V3+] 🌍
108. ★ **API « facture en une requête »** pour les devs indés (leur propre outil facture leurs side-projects) — acquisition par la communauté tech [V2] 🌍

---

# 14. La roadmap de développement — 12 mois dirigés

Règles de direction : sprints de 2 semaines ; chaque sprint livre quelque chose d'**utilisable**, pas des fondations invisibles deux mois de suite ; le vendredi après-midi est sanctuarisé pour la dette/les bugs ; toute feature non finie à la fin du sprint est coupée ou réduite, jamais prolongée en silence. Si le retard dépasse 2 semaines cumulées, on coupe dans le scope V1 dans cet ordre : thèmes PDF (2 suffisent) → import CSV → digest hebdo. On ne coupe **jamais** : immutabilité, QR-facture, envoi email, relances.

## Trimestre 1 — construire la V1 (semaines 1-13)

| Sem. | Objectif | Contenu | Critère de sortie |
|---|---|---|---|
| 1 | Stopper l'hémorragie | Fix nginx upload · backups+restauration testée · Sentry · PostHog · purge seed · reset mot de passe · état d'erreur au boot | Plus aucun scénario de perte de données ; erreurs visibles |
| 2 | Fondations rapides | react-router (URLs partout) · sessions DB (D12) · vérification email · Postmark branché (DKIM/DMARC) | Chaque document a une URL ; un email transactionnel arrive en inbox Gmail/Outlook |
| 3-4 | **Le grand refactor domaine** (le sprint le plus risqué — pas de feature en parallèle) | Modèle `Document` unifié + enum statuts + centimes + migration des données · `domain/` extrait des routes · Country Packs CH/FR squelette + `VatRateSchedule` seedé · ESLint anti-`country===` | Les fixtures « facture CH assujettie » et « facture FR franchise » passent en CI ; l'app fonctionne comme avant, en mieux typé |
| 5 | Immutabilité | DRAFT→ISSUED (snapshot, PDF figé sur stockage objet, hash) · avoirs · trigger DB garde-fou | Une facture émise est inaltérable ; un avoir se crée en 1 clic |
| 6 | **QR-facture** | Lib `qrbill` dans pdf-service · QR-IBAN/QRR + IBAN/SCOR · profil paiement + validation · fixtures d'impression | Une QR-facture scannée par une vraie app e-banking passe |
| 7 | TVA réelle | Multi-taux par ligne · mentions par pack · onboarding TVA 3 questions · arrondi 0,05 | Le contrôle pré-envoi (version règles) refuse un document non conforme |
| 8 | Envoi | Panneau d'envoi · templates email · tracking delivered/opened · timeline du document (events) | Un devis part, « vu » s'affiche |
| 9 | Page publique | Site Astro (landing squelette + pages doc hébergées SSR) · acceptation/signature devis · PDF servi depuis l'artefact | Un client signe un devis sur mobile sans compte |
| 10 | Relances | pg-boss · ReminderPolicy par défaut · rédaction IA des paliers · rapport de relance | Une facture échue est relancée sans intervention |
| 11 | IA V1 | Migration API LLM + streaming · brief→devis aux prix du catalogue · contrôle pré-envoi hybride · budget par plan | Draft en < 8 s perçues (streaming) ; taux d'acceptation mesuré |
| 12 | Commercialisation | Stripe Billing (Free/Solo/Studio) · CGU/privacy · dashboard resserré + aging + digest · 4 thèmes (ou 2 si retard) · import clients CSV · générateur QR public | Un inconnu peut s'inscrire, payer, facturer |
| 13 | **Lancement bêta payante** | Pentest léger · onboarding 1:1 des 20 premiers · correctifs | 20 comptes actifs réels |

## Trimestre 2 — V1.5, encaisser et écouter (sem. 14-26)

- **S14-15** : stabilisation post-lancement (le backlog des 20 premiers utilisateurs commande) + suppression définitive de jsPDF et du legacy (`theme.js`, prototypes, `devisai-mvp.jsx`).
- **S16-17** : lien de paiement Stripe + TWINT sur la page facture · webhooks → PAID auto · paiements partiels.
- **S18-19** : PWA (consulter/relancer/encaisser) + push « payé ».
- **S20-21** : acomptes/soldes chaînés · « facture oubliée » (#20) · duplication intelligente.
- **S22-23** : accès fiduciaire lecture + exports Banana/Crésus peaufinés avec 2 fiduciaires pilotes · marque blanche Studio.
- **S24-26** : assistant commercial (devis muets, #6) · résumé client (#40) · bilan annuel (#72) · ⌘K · dette + a11y pass (axe sur les 6 écrans cœur).
- **Jalon M6** : 100-150 payants, churn < 3 %, « premier envoi » médian < 12 min, 5 témoignages publics.

## Trimestre 3 — V2 amont : l'intelligence et l'allemand (sem. 27-39)

- **S27-29** : rapprochement CAMT.053/054 (#31) — le chantier différenciant du semestre, testé avec les fiduciaires pilotes.
- **S30-31** : documents en allemand (templates + emails) · formats de-CH.
- **S32-33** : Q&A analytique (#47, outils dormants branchés) · météo de trésorerie (#35).
- **S34-35** : scoring impayés + alerte dérive (#33, #39) · jauge de seuil (#56).
- **S36-37** : import PDF « recrée mon modèle » (#48) · validateur QR public (#96).
- **S38-39** : durcissement scale (pagination partout si pas déjà fait, purge styles inline finale, budget Lighthouse CI) + **décision PDP France** : shortlist faite, POC lancé.
- **Jalon M9** : 250-350 payants (seuil de viabilité), NPS > 45, 10 fiduciaires prescriptrices.

## Trimestre 4 — préparer 2027 (sem. 40-52)

- **S40-43** : intégration PDP sandbox + génération Factur-X dans pdf-service (flag) · mentions FR complètes actives · pénalités/40 € · seuils FR configurables.
- **S44-46** : contenu SEO réforme FR (le site Astro travaille pendant qu'on code) · import Freebe/Abby · bêta FR privée (50 frontaliers/binationaux — notre niche naturelle).
- **S47-49** : multi-utilisateurs (Membership activé, rôles, invitation) — ouvre le segment agences et l'accès comptable FR.
- **S50-52** : API publique v0 (lecture + création de facture, #108) + webhooks · revue annuelle : les métriques décident du T5 (accélérer FR vs approfondir DE-CH).
- **Jalon M12** : 400-600 payants, MRR 9-13 k CHF, machine FR armée pour sept. 2027.

> **Ce qu'on refuse toute l'année**, même si des utilisateurs le demandent gentiment : compta en partie double, dépenses/OCR complet, gestion de projet, app native, intégrations exotiques à la demande (< 5 demandes = non), toute verticale réglementée. Chaque « oui » de complaisance repousse la France de deux semaines.

---

# 15. 2030 — la rétrospective imaginée

*Écrit comme le post de blog des 5 ans, pour fixer la cible. Ce récit est un instrument de décision : chaque fois qu'un choix se présente, la question est « ce choix appartient-il à cette histoire ? ».*

---

Nous sommes en 2030. OtaBill sert ~60 000 indépendants et petites structures en Suisse, en France et en Belgique. L'entreprise est rentable depuis 2027, l'équipe tient à moins de vingt personnes, et « payé en 13 jours en médiane, contre 40 pour le marché » est resté la seule statistique de notre page d'accueil.

**Les décisions de 2026 qui ont tout déterminé.** La première : avoir refusé de lancer deux pays à la fois. La Romandie nous a donné 400 clients exigeants et rentables, et surtout un produit **fini** — au sens où un devis s'y signait et une facture s'y encaissait sans quitter l'outil — avant d'affronter un grand marché. La deuxième : l'immutabilité et les Country Packs construits quand nous n'avions aucun client, c'est-à-dire quand ça ne coûtait rien. Quand la France est arrivée, « ajouter un pays » était littéralement un dossier de code et des fixtures ; la Belgique en 2029 a pris six semaines. La troisième : les entiers, les enums et les événements — personne ne félicite jamais un fondateur pour ses types de données, mais cinq ans de calculs monétaires sans un seul bug d'arrondi ont construit une réputation que le marketing n'aurait pas pu acheter.

**Le pari qui a payé au-delà du plan : septembre 2027.** Quand l'obligation d'émission a frappé les PME françaises, le marché a vécu sa plus grande migration forcée depuis la fin de QuickBooks France. Les acteurs qui avaient traité la réforme comme un module payant ont vu leurs clients comparer ; nous l'avions incluse, invisible — le client recevait un PDF, l'administration son XML, l'utilisateur ne voyait rien. Les pages SEO écrites dix-huit mois plus tôt captaient l'angoisse au moment exact où elle devenait recherche Google. Nous n'avons pas « gagné » la France — Pennylane et les acteurs à cabinets dominent la PME — mais nous avons pris la part que nous visions : l'indépendant qui veut que ce soit réglé.

**Les erreurs évitées, parce qu'elles avaient été écrites noir sur blanc.** Nous n'avons pas réécrit le produit en 2026 (le durcissement dirigé a tenu). Nous ne sommes pas devenus PDP (ceux qui ont essayé à notre taille y ont brûlé leur trésorerie). Nous n'avons pas fait de comptabilité (Indy et Pennylane s'y sont livré une guerre de marges que nous avons regardée de loin). Nous n'avons pas laissé l'agent IA envoyer sans approbation avant qu'il ait mérité la confiance — le concurrent qui l'a fait en 2028 a offert au marché son cas d'école : une vague de relances agressives générées à des clients qui avaient déjà payé.

**Une erreur commise quand même, pour l'honnêteté du récit** : nous avons lancé l'allemand six mois trop tard, par confort romand. Bexio a eu le temps de sortir son offre solo repackagée. L'alémanique reste notre marché le plus disputé — la leçon (« le confort du marché acquis est le premier ennemi du suivant ») est affichée au mur.

**Pourquoi les utilisateurs restent.** Pas par verrou : l'export complet est toujours à un clic, et c'est précisément pour ça qu'ils n'en ont jamais eu besoin. Ils restent parce qu'Otarie connaît sept ans de leurs prix et le comportement de paiement de chacun de leurs clients ; parce que leurs séquences de relance sont un employé déjà formé ; parce que leurs propres clients connaissent la page de signature ; et parce que chaque semaine, un email de vingt secondes leur montre l'argent que le produit a fait rentrer. Bexio vend un logiciel. Freebe vend un statut. Pennylane vend un cabinet augmenté. **OtaBill vend du temps et du cash rendus — et le prouve chaque semaine.**

Le benchmark anonymisé, ouvert en 2029 en opt-in, est devenu ce que nous espérions sans oser le promettre : la donnée de référence sur les tarifs des indépendants francophones, citée par la presse éco — un moat qu'aucun concurrent ne peut répliquer sans nos années de données, et notre meilleur canal d'acquisition (chaque citation presse est une campagne gratuite).

La mission n'a pas bougé d'un mot depuis la première page de ce document : rendre l'administratif invisible. En 2026, nos utilisateurs y passaient une journée par mois. Aujourd'hui, quarante minutes. Le jour où ce chiffre remontera, c'est que nous aurons commencé à construire pour nous plutôt que pour eux — et ce document existera pour nous le rappeler.

---

## Annexe — comment vivre avec ce document

1. **Ce document se modifie par décision explicite**, jamais par dérive : changer une décision Dx = ajouter une ligne « D-x révisée le… parce que… » (le raisonnement d'origine reste lisible — c'est un journal de bord, pas un wiki).
2. **Toute nouvelle feature passe le test des trois questions** : sert-elle la boucle (devis→payé) ? le client idéal (§2.1) la paierait-il ? peut-elle attendre la version suivante ? Deux « non » = refus.
3. **Les métriques qui commandent** (revues chaque lundi, 15 min) : activation (envoi < 7 j), MRR, churn, délai médian de paiement des utilisateurs, taux d'acceptation des drafts IA. Tout le reste est du bruit.
4. Documents liés : audits (`docs/audit/2026-07-*.md`) pour l'état des lieux et le détail réglementaire ; ce blueprint pour les décisions ; les ADR (`docs/decisions/`) pour les choix techniques ponctuels à venir.

*Fin de la bible produit. Version 1.0 — juillet 2026.*
