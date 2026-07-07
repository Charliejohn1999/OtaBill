# OtaBill — Audit stratégique France + Suisse

**Date** : juillet 2026
**Mandat** : déterminer comment transformer OtaBill en une solution crédible, différenciante et commercialisable en France et en Suisse, **avec une seule application**.
**Équipe simulée** : PM SaaS B2B, expert facturation FR, expert facturation CH, expert e-invoicing, expert UX/UI, expert CRO, architecte logiciel, expert IA SaaS, analyste concurrentiel.
**Document jumeau** : `2026-07-audit-complet.md` (audit code/produit détaillé, commit `a594561`). Le présent rapport est stratégique ; les constats techniques y sont référencés sans être répétés.

**Avertissement conformité** : les règles fiscales et le calendrier de la réforme française bougent (le calendrier e-invoicing a déjà glissé deux fois ; les seuils de franchise TVA FR ont été modifiés puis suspendus en 2025). Chaque affirmation réglementaire ci-dessous doit être re-validée avec un fiscaliste avant implémentation. Le rapport signale explicitement les points instables.

---

## Synthèse exécutive — les 7 décisions

| # | Décision recommandée | Verdict |
|---|---|---|
| 1 | **Une seule app, deux profils pays** : oui. Architecture « country profile » pilotée par configuration (§7). | ✅ Tranché |
| 2 | **Deux go-to-market simultanés** : non. Avec les ressources actuelles (produit pré-commercial, inscription fermée, pas d'infra email), attaquer deux marchés en même temps = échouer sur les deux. | ⛔ Tranché |
| 3 | **Marché d'attaque : la Suisse romande d'abord** (6-9 mois), la France en 2027 portée par la réforme e-invoicing. Justification complète §1 et §4. | ✅ Tranché |
| 4 | **Segment prioritaire : indépendants du tertiaire** (consultants, dev, créatifs, coachs) — pas les artisans en V1, pas les PME, pas les associations. | ✅ Tranché |
| 5 | **Promesse** : « Devis signé, facture payée, conformité réglée — sans y penser. » Déclinaison CH V1 : « La facturation suisse enfin moderne : QR-facture, TVA et relances en pilote automatique. » | ✅ |
| 6 | **La conformité n'est pas une feature, c'est le ticket d'entrée** : QR-facture (CH) et immutabilité/avoirs/mentions (FR+CH) sont bloquants V1. Factur-X/PDP se prépare architecturalement maintenant, se livre en 2027 via partenariat PDP (ne jamais viser l'immatriculation PDP en propre). | ✅ |
| 7 | **L'IA est le différenciant, pas le produit** : elle ne vaut que posée sur un socle conforme + envoi email + relances + paiement. Ordre imposé : socle → boucle de cash → IA. | ✅ |

**Scores de départ** (état actuel, avant travaux) :

| Axe | /10 | Commentaire |
|---|---|---|
| Crédibilité France | 2 | TVA 20 % en dur, factures supprimables, pas de Factur-X, mentions partielles |
| Crédibilité Suisse | 3 | UID/registre ✓ et CHF ✓, mais pas de QR-facture = éliminatoire |
| Commercialisabilité | 1 | Inscription fermée, pas d'envoi email, pas de pricing |
| Socle technique pour le bi-pays | 5 | Backend propre mais règles fiscales codées en dur, statuts en chaînes libres |
| Potentiel différenciation | 7 | IA + mémoire de prix + registres officiels + marque : la matière existe |

---

## 1. Analyse du positionnement

### 1.1 France + Suisse : bonne stratégie ?

**Oui sur le produit, non sur le séquencement.**

Le couple France/Suisse a une logique réelle que peu d'acteurs exploitent :

**Avantages**
- **Aucun acteur ne couvre bien les deux.** Les français (Freebe, Abby, Indy) ignorent la Suisse (pas de QR-facture, pas de TVA CH). Les suisses (Bexio, Crésus, Winbiz) ignorent la France. Les frontaliers, binationaux, indépendants romands avec clients français — un vrai segment, personne ne les sert. C'est une niche d'entrée défendable.
- **Mutualisation produit forte** : 80 % du produit (devis, factures, relances, IA, CRM léger) est identique ; seuls la TVA, le format de paiement, les mentions et l'e-invoicing divergent.
- **La Suisse finance la France** : ARPU suisse 2-3× supérieur (19-29 CHF/mois acceptés là où la France se bat à 9-12 €), churn plus faible, marché moins saturé. Les revenus suisses paient le développement de la conformité française.
- **Hedge réglementaire** : si la réforme FR glisse encore (elle a déjà glissé de 2024 à 2026-2027), la Suisse n'en dépend pas.

**Risques (à regarder en face)**
- **Dispersion** : chaque heure passée sur Factur-X est une heure de moins sur la QR-facture. Mitigation : le séquencement strict recommandé ci-dessous.
- **Complexité produit permanente** : chaque écran, chaque email, chaque PDF doit être pensé « quel pays ? ». Sans l'architecture du §7, c'est une usine à `if (country === "FR")`.
- **Marketing schizophrène** : une landing qui dit « conforme réforme 2026 » ET « QR-facture » perd les deux audiences. Mitigation : deux landing pages par domaine/segment, un seul produit.
- **La réforme FR attire tous les prédateurs** : Pennylane, Sage, Cegid, les banques — tout le monde va chasser les TPE en 2027. Arriver sur ce marché sans base installée ni preuve sociale est le scénario le plus dur.
- **Piège spécifique CH** : le marché romand seul est petit (~1,5-2 M d'habitants, ~100-150 k indépendants/TPE). Il faut le voir comme une **tête de pont**, pas une destination — l'expansion se fait ensuite vers la France (2027) et/ou la Suisse alémanique (DE, plus gros mais exige l'allemand).

### 1.2 Quel marché en premier ? — **La Suisse romande. Sans hésitation.**

| Critère | Suisse (romande) | France |
|---|---|---|
| Périmètre conformité V1 | **Borné et stable** : QR-facture (spec SIX figée), 3 taux TVA, mentions légères | **Mouvant et lourd** : mentions nombreuses, immutabilité, Factur-X, PDP, calendrier politique |
| Concurrence sur le segment indépendants modernes | Faible (Magic Heidi seul acteur moderne, volontairement minimal ; Bexio cher et lourd) | Saturée (Freebe, Abby, Indy, Tiime gratuit…) |
| Volonté de payer | 19-29 CHF/mois sans friction | 9-12 €/mois disputés, gratuit omniprésent |
| Avantage fondateur | Base à Lausanne : réseau local, crédibilité, événements, fiduciaires romandes | Aucun ancrage identifié |
| Effort d'acquisition | Bouche-à-oreille + communautés romandes efficaces à petite échelle | Paid + SEO contre des acteurs financés en dizaines de M€ |
| Taille de marché | Petite (tête de pont) | Énorme (millions de micro-entreprises) |
| Timing | Ouvert dès maintenant | La vraie fenêtre s'ouvre en 2027 (obligation d'émission PME) — y arriver trop tôt = se battre sans argument ; trop tard = marché redistribué |

**Plan de séquencement recommandé :**
1. **T0 → T+9 mois : Suisse romande.** V1 conforme CH (QR-facture, TVA CH, mentions), envoi email, relances, inscription ouverte, pricing CHF. Objectif : 300-500 comptes payants, preuve sociale locale.
2. **En parallèle, à coût marginal** : l'architecture country-profile (§7) est construite dès le début — la France est un profil de configuration, pas une réécriture.
3. **T+9 → T+18 mois : France.** Conformité FR complète (immutabilité, avoirs, mentions, multi-TVA — dont une partie sert déjà la Suisse), partenariat PDP signé, entrée commerciale alignée sur la vague sept. 2027.
4. **Optionnel T+18+** : Suisse alémanique (DE) si la traction romande le justifie.

### 1.3 Quel segment ?

| Segment | Verdict | Pourquoi |
|---|---|---|
| **Freelances/consultants/créatifs/dev (tertiaire)** | ✅ **Cible V1** | Peu de lignes, devis fréquents, sensibles à l'UX et à l'IA, achètent en self-service, cycle de vente nul. L'assistant IA (brief → devis) leur parle directement. Les presets actuels de l'app (site vitrine, SEO, CRM) montrent que le produit leur est déjà instinctivement destiné. |
| Professions libérales (santé, juridique) | ⚠️ V2 | Bonnes payeuses mais exigences spécifiques (TARMED en CH santé, secret professionnel) — pas en V1. |
| Artisans | ⚠️ V2 | Gros marché mais besoins différents (acomptes systématiques, situations de chantier, mentions assurance décennale FR, mobile chantier). À adresser après le tertiaire, avec les acomptes déjà construits. |
| Agences 2-10 personnes | ⚠️ V2-V3 | Nécessite multi-utilisateurs et rôles — chantier lourd. Extension naturelle une fois les freelances conquis (ils deviennent agences). |
| PME établies | ⛔ Pas la cible | Elles veulent la compta complète, les achats, les stocks : c'est le terrain de Bexio/Pennylane/Sage. S'y frotter en V1 = perdre. |
| Associations | ⛔ Inutile au départ | Besoins spécifiques (dons, reçus fiscaux), volonté de payer faible. |

### 1.4 La promesse

Les promesses candidates, évaluées :

| Promesse | Verdict |
|---|---|
| « Facturez avec l'IA » | ⛔ Faible : l'IA est un moyen, pas un résultat ; et la promesse est déjà bruitée par le marché. |
| « La facturation la plus simple » | ⛔ Non défendable : Magic Heidi et Tiime la font déjà. |
| « Soyez payé plus vite » | ✅ Fort mais exige relances + paiement en ligne livrés. |
| **« Devis signé, facture payée, conformité réglée — sans y penser »** | ✅ **Recommandée** : couvre la boucle complète de valeur, positionne la conformité (l'angoisse réelle FR **et** CH) comme réglée par le produit, et laisse l'IA en preuve (« comment ? grâce à Otarie »). |

Déclinaisons : CH — « QR-facture, TVA suisse et relances en pilote automatique » ; FR 2027 — « Prêt pour la facture électronique, sans rien changer à vos habitudes ».

---

## 2. Obligations et standards — France

Classement : 🟥 **Bloquant V1-FR** (sans ça, le produit est illégal ou non crédible) · 🟧 **Important** (attendu dans les 6 mois post-lancement FR) · 🟨 **Plus tard** · ⬜ **Inutile au départ**.

### 2.1 Mentions obligatoires sur factures

| Mention | Classement | Note |
|---|---|---|
| Identité complète émetteur : dénomination, forme juridique, adresse, SIREN/SIRET, RCS ou RM, capital social (sociétés) | 🟥 | Le profil User actuel a company/siret mais pas forme juridique, RCS, capital → à ajouter au modèle |
| Mention « EI » pour entrepreneur individuel | 🟥 | Obligatoire depuis 2022, absente du produit |
| Identité client : dénomination, adresse ; **SIREN du client** (B2B) | 🟥 | SIREN client = nouvelle mention liée à la réforme ; le champ registryNumber existe déjà ✓ |
| Adresse de livraison si différente de facturation | 🟧 | Nouvelle mention réforme |
| Nature de l'opération (livraison de biens / prestation de services / mixte) | 🟧 | Nouvelle mention réforme ; simple champ enum |
| Numéro de facture unique, chronologique, sans trou | 🟥 | La numérotation actuelle est bonne **mais** la suppression de factures crée des trous → interdire (§2.4) |
| Dates : émission, livraison/prestation si différente | 🟥 | `date` en String actuellement — à typer |
| Désignation, quantité, prix unitaire HT, taux de TVA **par ligne** | 🟥 | Le taux par ligne n'existe pas (20 % global en dur) — chantier n°1 |
| Totaux HT, TVA par taux, TTC | 🟥 | Idem |
| Mention d'exonération le cas échéant (« TVA non applicable, art. 293 B du CGI ») | 🟥 | Existe ✓ mais doit être pilotée par le régime du tenant, pas par détection de chaîne |
| « Option TVA d'après les débits » le cas échéant | 🟨 | Cas minoritaire |
| Date d'échéance, conditions d'escompte (ou « pas d'escompte ») | 🟥 | Échéance à calculer automatiquement |
| **Pénalités de retard + indemnité forfaitaire de recouvrement 40 €** | 🟥 | Obligatoire B2B, amende en cas d'absence ; totalement absent du produit |
| Assurance professionnelle obligatoire (décennale artisans BTP) | 🟨 | Quand le segment artisans sera ouvert |
| Médiateur de la consommation (B2C) | 🟧 | Le champ existe ✓ |
| Numéro de TVA intracommunautaire (émetteur, et client si autoliquidation UE) | 🟥/🟧 | Champ existe ✓ ; mention « autoliquidation » à gérer 🟧 |

### 2.2 TVA France

| Sujet | Classement | Note |
|---|---|---|
| Multi-taux par ligne : 20 / 10 / 5,5 / 2,1 / 0 % | 🟥 | Prérequis de tout le reste |
| Franchise en base (293 B) pilotée par le profil du tenant, avec **seuils configurables** | 🟥 | ⚠️ Instable : la loi de finances 2025 a voulu unifier le seuil à 25 k€ puis a suspendu la mesure ; stocker les seuils en configuration versionnée, jamais en dur |
| Suivi du seuil de franchise + alerte (80 %, dépassement) | 🟧 | Différenciant fort (Freebe le fait) |
| Autoliquidation (UE, sous-traitance BTP) | 🟨 | |
| TVA sur les encaissements vs débits | 🟨 | Affichage de la mention d'option suffit au début |
| Assistant de déclaration TVA (CA3 pré-remplie) | 🟨 | Puissant en V2-FR, pas V1 |

### 2.3 Documents et cycle de vie

| Sujet | Classement | Note |
|---|---|---|
| **Interdiction de suppression/modification d'une facture émise** ; brouillon libre, verrouillage à l'émission | 🟥 | Aujourd'hui tout est modifiable/supprimable = éliminatoire en France |
| **Avoirs (factures d'avoir)** : seule voie légale de correction, numérotation propre, lien à la facture d'origine | 🟥 | Absent |
| **Factures d'acompte** (obligatoires ; nouvelles règles de contenu avec la réforme) + facture de solde qui les référence | 🟥 pour la cible artisans/projets, 🟧 pour le tertiaire pur | La donnée « 30 % à la commande » est déjà dans les seeds — le besoin est reconnu mais infacturable |
| Statut payé/impayé avec date et moyen de paiement | 🟥 | Existe ✓ (à fiabiliser : enum) |
| Devis : mentions (durée de validité, conditions), pas d'exigence de numérotation continue | 🟧 | Validité + expiration auto à ajouter |

### 2.4 Archivage et piste d'audit

| Sujet | Classement | Note |
|---|---|---|
| Conservation 10 ans (code de commerce) / 6 ans (fiscal) des factures **dans leur forme d'origine** | 🟥 (au sens : ne jamais perdre/altérer un PDF émis) | Stocker le PDF émis figé (pas de re-génération à la volée pour un document émis) — changement d'architecture pdf-service |
| Piste d'audit fiable (PAF) : documentation du flux devis→facture→paiement, contrôles | 🟧 | OtaBill a un avantage naturel : le lien devis→facture→paiement est déjà en base ; il faut le rendre exportable et documenté |
| Horodatage / intégrité (hash des PDF émis) | 🟧 | Peu coûteux, gros gain de confiance |
| Archivage à valeur probante certifié (NF Z42-013 / coffre-fort) | 🟨 | Via partenaire, quand les clients le demanderont |

### 2.5 Réforme e-invoicing 2026-2027 — le point stratégique

Calendrier (état connu début 2026 — **à re-vérifier chaque trimestre, il a déjà glissé deux fois**) :
- **1er sept. 2026** : toutes les entreprises doivent pouvoir **recevoir** des factures électroniques ; grandes entreprises et ETI doivent **émettre**.
- **1er sept. 2027** : PME et micro-entreprises doivent **émettre**. **C'est la date qui concerne la cible d'OtaBill.**
- Le PPF (portail public) a été recentré fin 2024 sur l'annuaire + concentrateur de données : **l'échange passe obligatoirement par des PDP** (plateformes de dématérialisation partenaires immatriculées).
- Formats du socle : **Factur-X** (PDF/A-3 + XML CII — le format naturel pour OtaBill), UBL, CII.
- **E-reporting** : les transactions B2C et internationales devront être télédéclarées — souvent oublié, ça concerne les freelances avec clients particuliers.

| Décision | Classement | Recommandation tranchée |
|---|---|---|
| Devenir PDP en propre | ⬜ **À exclure définitivement** | Immatriculation, audits de sécurité, exigences d'interopérabilité : c'est un métier d'infrastructure pour des acteurs financés. Aucun intérêt. |
| **Partenariat PDP en marque grise (API)** | 🟥 pour le lancement FR 2027 | Plusieurs PDP vendent l'accès API à des éditeurs (« OD » — opérateurs de dématérialisation). Choisir en 2026, intégrer début 2027. Coût : quelques k€/an + prix par facture. |
| Génération Factur-X (PDF/A-3 + XML embarqué) | 🟧 dès maintenant côté architecture (le pdf-service Python peut embarquer l'XML avec `factur-x` lib), livraison avec l'entrée FR | L'argument marketing FR n°1 en 2027 |
| Annuaire (routage SIREN → PDP du destinataire) | Via le partenaire PDP | Ne pas réimplémenter |
| E-reporting B2C/international | 🟧 (2027) | Via le partenaire PDP également |

### 2.6 Le reste

| Sujet | Classement |
|---|---|
| Export comptable : CSV normalisé + export « journal des ventes » compatible saisie expert-comptable ; FEC complet seulement si OtaBill fait de la compta un jour | 🟧 (CSV) / ⬜ (FEC) |
| RGPD : politique de confidentialité, DPA sous-traitant (les factures contiennent les données des clients de vos clients), export + suppression de compte, hébergement UE documenté | 🟥 |
| Micro-entrepreneurs : livre des recettes généré automatiquement, rappel déclaration URSSAF | 🟧 — différenciant acquisition FR |
| Sociétés (EURL/SASU) : mentions capital/RCS (cf. 2.1), pas d'autre spécificité V1 | 🟥 (mentions seulement) |

---

## 3. Obligations et standards — Suisse

### 3.1 Paiement et QR-facture — le cœur

| Sujet | Classement | Note |
|---|---|---|
| **QR-facture (Swiss QR bill)** : section paiement conforme au style guide SIX (Swiss QR Code, croix suisse, champs Compte/Payable à/Référence/Payable par/Monnaie/Montant), partie récépissé, dimensions exactes en impression | 🟥 **Le** bloquant V1-CH | Une facture suisse sans QR = amateur, point final. Depuis oct. 2022 c'est LE standard. Bibliothèques éprouvées dispo (Python : `qrbill` — s'intègre au pdf-service existant) |
| QR-IBAN + référence QRR (27 chiffres, contrôle mod-10 récursif) **ou** IBAN classique + référence SCOR/sans référence | 🟥 | Le choix dépend du compte bancaire de l'utilisateur → champ de profil + validation |
| **BVR (bulletins orange/rouge)** | ⬜ **Inutile** | Morts depuis le 30 sept. 2022. Ne pas y toucher. |
| CHF par défaut, EUR supporté sur la QR-facture (la spec le permet) | 🟥 | `defaultCurrency` existe ✓ |
| **Arrondi à 0,05 CHF** (Rappenrundung) sur les totaux en espèces ; usage courant de l'arrondi 0.05 sur les totaux | 🟧 | Option d'arrondi du total ; les indépendants y sont habitués |
| eBill (réseau SIX, présentation directe dans l'e-banking du client) | 🟨 | Puissant mais nécessite un partenaire réseau ; V2 |
| TWINT (lien de paiement) | 🟧 | Le moyen de paiement P2P/PME dominant ; via Stripe ou datatrans/wallee. Fort argument local, pas bloquant V1 |
| Virement bancaire classique | 🟥 | Couvert par la QR-facture elle-même |

### 3.2 TVA suisse

| Sujet | Classement | Note |
|---|---|---|
| Taux en vigueur (depuis 01.01.2024) : **8,1 %** normal, **2,6 %** réduit, **3,8 %** hébergement — versionnés par date | 🟥 | Encore un cas où le taux en dur est mortel : les taux ont changé en 2024 et rechangeront |
| Assujettissement : franchise sous **100 000 CHF** de CA mondial ; mention du n° **IDE/UID au format CHE-XXX.XXX.XXX TVA** si assujetti | 🟥 | La recherche UID existe déjà côté clients ✓ — l'appliquer au profil de l'utilisateur aussi |
| Méthode des taux de la dette fiscale nette (TDFN) — décompte simplifié très répandu chez les indépendants | 🟨 | Assistant de décompte semestriel = différenciant V2-CH |
| Décompte annuel (possible depuis 2025 pour petits CA) | 🟨 | Info/rappel suffit |
| Exonérations (exportations, prestations à l'étranger — lieu de la prestation) | 🟧 | Cas fréquent : consultant romand facturant en France/UE → hors champ TVA CH, mention adéquate |

### 3.3 Mentions, langue, formats

| Sujet | Classement | Note |
|---|---|---|
| Mentions : identité + adresse des deux parties, IDE/UID + suffixe TVA si assujetti, date, description des prestations, montant, taux/montant TVA | 🟥 | Formalisme plus léger qu'en France — avantage pour la V1 CH |
| Interface + documents en **français** | 🟥 | Déjà le cas ✓ |
| Documents en **allemand** (le client zurichois d'un freelance romand existe) | 🟧 | Traduire d'abord le **PDF** (templates), l'UI ensuite. L'italien : 🟨 |
| Libellés bilingues de la partie paiement QR selon la langue du document | 🟧 | Prévu par la spec SIX |
| Pas d'obligation e-invoicing B2B générale ; B2G Confédération : e-facture exigée > 5 000 CHF (réseaux type eBill/partenaires) | 🟨 | Ne concerne pas la cible V1 |
| Format d'échange comptable : export CSV compatible Banana/Crésus/Bexio ; CAMT.053/054 (relevés ISO 20022) pour le rapprochement bancaire | 🟧 export CSV / 🟨 CAMT | Le rapprochement par fichier CAMT est LE pont vers « payé automatiquement » en CH, avant tout open banking |
| Conservation **10 ans** (art. 958f CO), intégrité des archives électroniques (GeBüV : garantir intégrité/traçabilité) | 🟥 (ne pas altérer les émis) / 🟧 (documentation GeBüV) | Même chantier d'immutabilité que la France — mutualisé ✓ |
| Protection des données : **nLPD** (2023) — exigences proches RGPD, hébergement à documenter ; un hébergement en Suisse est un argument commercial réel | 🟥 (conformité de base) / 🟧 (hébergement CH affiché) | Le RGPD-compliant couvre 90 % de la nLPD |
| Particularités indépendants : pas de n° « SIRET » — l'IDE/UID suffit ; statuts (raison individuelle, Sàrl, SA) → mentions adaptées | 🟥 | Le modèle « siret » actuel doit devenir un champ générique `companyRegistryId` par pays (§7) |

---

## 4. Comparaison France vs Suisse

| Critère | France | Suisse | Lecture |
|---|---|---|---|
| Complexité légale facturation | 8/10 (mentions nombreuses, immutabilité, pénalités, réforme) | 4/10 (formalisme léger + QR spec précise mais stable) | CH plus vite conforme |
| Complexité produit V1 | 8/10 | 5/10 | CH : QR + 3 taux ; FR : multi-taux + avoirs + acomptes + mentions + immutabilité |
| Coût de dev V1 conforme | ~3-4 mois | ~1,5-2 mois | En partant du socle actuel |
| Opportunité marché (volume) | 9/10 (millions de TPE, réforme = redistribution) | 4/10 (romandie petite, CH totale moyenne) | FR = le gros lot, mais en 2027 |
| Intensité concurrentielle | 9/10 | 5/10 (segment indépendants modernes quasi vide) | CH = espace pour exister |
| Urgence réglementaire | Haute (sept. 2027 pour la cible) — mais c'est une urgence **future** | Nulle (QR déjà en régime de croisière) | FR se prépare, CH se vend |
| Potentiel commercial immédiat | Faible sans base installée | Bon (ARPU élevé, churn faible) | |
| Facilité d'acquisition | 3/10 (paid saturé, SEO verrouillé par les gros) | 7/10 (communautés locales, bouche-à-oreille, fondateur sur place) | |
| Niveau de confiance à établir | Très élevé (argent + légal + marché méfiant) | Élevé mais atteignable localement (référence romandes, hébergement CH) | |
| Fonctionnalités indispensables spécifiques | Multi-TVA, avoirs, acomptes, immutabilité, mentions, Factur-X/PDP (2027) | QR-facture, TVA CH, arrondi 0,05, UID | Recouvrement partiel : immutabilité, multi-taux, avoirs servent les deux |

**Recommandation (tranchée, répétée)** : V1 commerciale **Suisse romande**. Le chantier conformité commun (immutabilité, avoirs, multi-taux, enum de statuts, dates typées) est fait **une fois** et sert les deux pays ; la QR-facture s'y ajoute en quelques semaines ; la France s'ouvre en 2027 quand la réforme force des millions d'entreprises à choisir un outil — avec, à ce moment-là, un produit rodé, des témoignages, et un partenariat PDP signé. Attaquer la France aujourd'hui, c'est affronter Freebe/Abby/Indy sans argument ; l'attaquer en 2027 avec « déjà conforme, déjà adopté en Suisse », c'est une histoire.

---

## 5. Benchmark concurrentiel

### 5.1 Concurrents français

| Acteur | Cible | Forces | Faiblesses | UX /10 | Pricing (ordre de grandeur) | À copier | À éviter | Opportunité laissée |
|---|---|---|---|---|---|---|---|---|
| **Pennylane** | PME + experts-comptables | Plateforme compta complète, PDP immatriculée, API, levées massives, marque forte | Trop lourd/cher pour un indépendant seul ; dépend du canal expert-comptable | 8 | ~20-100+ €/mois selon modules | Positionnement conformité 2026-2027 assumé ; qualité du produit data | Copier son périmètre (compta totale) | **Le solo self-service** : Pennylane ne descendra jamais vraiment à 10 €/mois |
| **Indy** | Indépendants (compta) | Automatisation bancaire, catégorisation auto, déclarations (2035/2042…), gratuit facturation, énorme traction | La facturation est un produit d'appel secondaire ; pas de Suisse ; profondeur devis faible | 8 | Freemium, ~22 €/mois pour la compta | La connexion bancaire comme moteur du « payé » ; le freemium d'appel | Se battre frontalement sur la compta fiscale FR | **Le devis/proposition soigné + international** (Indy est franco-centré déclaratif) |
| **Tiime** | Indépendants + experts-comptables | Facturation gratuite très propre, app mobile au top, compte pro intégré | Modèle dépendant des cabinets ; personnalisation limitée | 8 | Facturation gratuite ; compta via cabinet | Le niveau de finition mobile | Croire qu'on peut être payant face à son gratuit **sans** différenciation (IA, CH, relances) | Suisse inexistante ; IA inexistante |
| **Freebe** | Micro-entrepreneurs | Pensé micro de bout en bout : URSSAF, seuils TVA, relances, signature devis | Verrouillé au statut micro ; design daté ; pas d'ambition internationale | 6 | ~12 €/mois | Suivi des seuils + déclaration URSSAF ; relances par défaut | Le mono-statut (piège quand le client évolue en société) | Tout utilisateur qui quitte le statut micro doit quitter Freebe → capter la sortie |
| **Abby** | Micro/indépendants | Onboarding excellent, mobile, croissance forte, compta micro | Profondeur limitée au-delà du micro | 8 | Freemium → ~10-25 €/mois | L'onboarding checklist gamifié | — | Suisse ; IA réelle (au-delà du cosmétique) |
| **Evoliz** | TPE/PME | Facturation solide, conformité sérieuse, positionné réforme (OD) | Marque faible grand public, UX moyenne | 6 | ~15-30 €/mois | Le sérieux conformité communiqué simplement | — | L'expérience « moderne » ; le segment freelance |
| **Sellsy** | PME (CRM+facturation) | Suite CRM/facturation/tréso française complète | Cher, complexe, pas pour solos | 6 | ~30-100 €/mois/user | Pipeline devis (kanban) | L'empilement de modules | Le bas de marché qu'ils ont abandonné |
| **Axonaut** | TPE | ERP léger tout-en-un français | Densité d'interface, courbe d'apprentissage | 6 | ~30-70 €/mois | — | Le « tout-en-un » qui noie le solo | Simplicité |
| **Henrri** | TPE (gratuit) | Gratuit total → volume | Produit figé, monétisation faible, UX 2015 | 4 | Gratuit (upsell Rivalis) | Rien produit ; noter que le gratuit existe | Le gratuit sans moteur de revenu | Les utilisateurs Henrri frustrés sont convertibles par une offre à 9 € qui fait 10× plus |
| **Sage / QuickBooks FR** | PME / (QB a quitté la France fin 2023) | Marque, réseau | Legacy, prix, complexité ; QB parti = vide laissé | 4-6 | 15-60 €/mois | — | — | **QuickBooks a abandonné ses clients FR** : segment orphelin déjà largement recapté, mais preuve que le marché bouge |

### 5.2 Concurrents suisses

| Acteur | Cible | Forces | Faiblesses | UX /10 | Pricing | À copier | À éviter | Opportunité laissée |
|---|---|---|---|---|---|---|---|---|
| **Bexio** | TPE/PME CH | Standard de fait, QR native, e-banking, réseau fiduciaires, racheté par la Mobilière | Cher (dès ~35 CHF/mois), UX chargée, vieillissante | 6 | 35-129 CHF/mois | Intégrations bancaires ; canal fiduciaires | La tarification par paliers frustrante | **Le solo à 19-29 CHF avec une UX 2026** : Bexio est sur-dimensionné et sous-designé pour lui |
| **KLARA** | Indépendants/TPE | Facturation gratuite, salaires, caisse ; adossé à des partenaires solides | Monétisation par modules/partenaires → produit gratuit peu poussé ; UX moyenne | 5 | Freemium | Le gratuit d'appel local | — | L'expérience premium payante |
| **Magic Heidi** *(ajouté : l'acteur le plus proche de la cible)* | Indépendants CH | Facture QR en 30 s, mobile-first, TVA CH correcte, marketing malin | Périmètre volontairement minimal (pas de vrais devis/relances/CRM) | 8 | ~15-25 CHF/mois | L'obsession de la vitesse ; le ton | — | **Tout ce qui dépasse la facture simple** : devis, relances, IA, portail — exactement le terrain d'OtaBill |
| **Smallinvoice** | Indépendants/TPE romands+CH | Complet (devis, factures, QR, projets), prix doux | UX fonctionnelle mais datée, marque discrète | 5 | 0-30 CHF/mois | Le rapport fonctionnalités/prix | — | Design, IA, mobile |
| **Banana** | Micro/associations (compta) | Compta fichier simple, culte au Tessin, pas cher | Pas un SaaS de facturation moderne ; logique desktop | 4 | Licence ~70-150 CHF | — | — | La facturation n'est pas son cœur |
| **Swiss21** | TPE | Suite gratuite (facturation, compta, shop) adossée à l'écosystème Abacus | Produit composite, dépendance à la stratégie d'Abacus (composants remaniés) | 5 | Gratuit → modules | — | Construire sur des briques qu'on ne contrôle pas | Instabilité perçue = utilisateurs à capter |
| **Crésus** | Fiduciaires + PME romandes | Très implanté en Romandie, salaires/compta réputés, support local | Logique desktop/licence, pas pensé freelance SaaS | 4 | Licences + abo | Le **support local en français** comme argument | — | La génération qui ne veut pas d'un logiciel à installer |
| **Winbiz** | PME romandes | Complet (compta, commerce), réseau valaisan/romand | Interface d'une autre décennie, cloud rattrapé tardivement | 3 | ~20-60 CHF/mois | — | — | Idem Crésus : le freelance moderne n'y va pas |
| **Run my Accounts** | PME (compta externalisée) | Compta déléguée avec tech | Ce n'est pas un self-service de facturation | 5 | Service (dès ~100+ CHF/mois) | Le modèle « humain + machine » pour plus tard | — | Non concurrent direct — partenaire potentiel |
| **Atlanto** | Indépendants/TPE | Adossé à un écosystème (banques cantonales/partenaires) | Traction et notoriété limitées | 5 | Freemium → ~20-30 CHF | — | — | Marque faible = espace |

**Lecture CH** : entre Bexio (trop gros, trop cher) et Magic Heidi (trop petit), **le milieu — devis pro + QR-facture + relances + IA à ~24 CHF/mois — est vide.** C'est la place d'OtaBill.

### 5.3 Internationaux inspirants

| Acteur | Leçon pour OtaBill | Piège à ne pas copier |
|---|---|---|
| **Stripe** | La facture-lien payable en 1 clic ; la précision typographique des montants ; la doc comme produit | Son dépouillement extrême suppose une cible développeurs |
| **Xero** | Le rapprochement bancaire « à la Tinder » (matching proposé, un clic pour confirmer) — la meilleure UX compta jamais faite ; l'écosystème d'apps | La complexité comptable complète |
| **FreshBooks** | La timeline par facture (envoyée → vue → payée → relancée) visible d'un coup d'œil ; relances par défaut | Pricing par paliers de clients (frustrant) |
| **Zoho Invoice** | Le portail client complet et gratuit | L'effet « écosystème envahissant » |
| **QuickBooks** | La catégorisation bancaire assistée ; la puissance du réseau comptables | L'endettement UX d'un produit de 30 ans ; l'abandon d'un marché (FR 2023) détruit la confiance |
| **Notion** | Templates au premier lancement, communauté de templates | La flexibilité infinie (un outil de facturation doit être opinionated) |
| **Linear** | Vitesse perçue, ⌘K, raccourcis, optimistic UI, changelog public qui crée du désir | — |
| **Alan** | Le ton chaleureux + la transparence (prix, roadmap) comme stratégie de confiance dans un domaine anxiogène | La mascotte ne pardonne rien : si le produit déçoit, elle devient ridicule |
| **Revolut Business** | Le multi-devise fluide, l'app mobile comme produit complet, la vélocité de livraison | Le support sacrifié ; la confiance érodée par le move-fast sur un sujet d'argent |

---

## 6. Audit sévère du produit actuel

Référence détaillée : `2026-07-audit-complet.md`. Ici, la lecture par blocage, sans détour.

| Blocage | Constats bruts | Gravité |
|---|---|---|
| **Commercialisation** | Inscription fermée (`RegisterClosed`) ; aucun pricing ; aucune CGU/CGV/politique de confidentialité ; pas de moyen de paiement de l'abonnement. Le produit **ne peut pas être vendu aujourd'hui**, au sens littéral. | ⛔⛔⛔ |
| **Acquisition** | Pas de SEO possible (SPA sans URLs, landing dans le bundle applicatif) ; pas d'analytics ; pas d'essai possible puisque pas d'inscription. | ⛔⛔⛔ |
| **Rétention** | Aucune boucle de retour : pas d'email produit, pas de notification, pas de digest, pas de relance automatique. Un utilisateur qui a facturé une fois n'a aucune raison programmée de revenir. | ⛔⛔ |
| **Confiance** | Pas de reset de mot de passe (perte de compte définitive) ; échec de chargement silencieux (app vide = « j'ai tout perdu ») ; IA à 10-120 s sans streaming ; seed committée avec IBAN et mots de passe par défaut ; mot de passe 6 caractères. Sur un produit qui manipule l'argent, chacun de ces points suffit à perdre un client. | ⛔⛔⛔ |
| **Conformité** | Factures supprimables et modifiables après émission (illégal FR, indéfendable CH) ; TVA 20 % en dur par détection de chaîne « 293 B » ; pas d'avoirs ; pas d'acomptes ; pas de pénalités de retard ; pas de QR-facture ; pas de Factur-X ; mélange FR/CH incohérent (mentions CGI françaises avec un profil lausannois dans la seed). | ⛔⛔⛔ |
| **Passage France/Suisse** | Aucune notion de pays dans le modèle : `siret` en dur sur User et Client, mention TVA française par défaut pour tous, devise seule variable pays. Chaque règle est codée pour un pays imaginaire moyen. Le champ registre (`registrySource`, UID suisse) est le seul embryon bi-pays. | ⛔⛔ |
| **Scalabilité** | Pas de pagination (tout le tenant en mémoire au boot) ; rate-limit et caches en `Map` process ; PJ en `Bytes` Postgres ; pas de file de jobs ; pas de backups automatisés ; upload cassé en prod (nginx 1 Mo vs 15 Mo). | ⛔⛔ |
| **Usage quotidien** | Pas d'envoi email (retour à Gmail pour chaque document) ; pas de duplication de document ; échéances à la main ; pas d'undo ; pas d'autosave ; ~50 réglages PDF exposés ; statuts en 5 variantes orthographiques qui faussent les KPI ; bouton retour navigateur cassé. | ⛔⛔ |

**Verdict brutal** : OtaBill est aujourd'hui un **prototype avancé de qualité honorable**, pas un produit. Le socle technique (multi-tenant testé, pdf-service, sécurité de session) mérite d'être conservé ; à peu près tout le reste de la couche « produit vendable » est à construire. La bonne nouvelle : rien dans l'existant n'interdit de le faire — il n'y a pas de dette architecturale fatale, seulement des absences.

---

## 7. Architecture produit bi-pays

### 7.1 Principe directeur

**Un seul code, des profils pays déclaratifs.** Aucune règle fiscale, aucun taux, aucune mention, aucun format dans le code applicatif : tout vit dans des tables de configuration versionnées par date d'effet, résolues au moment de l'émission du document et **figées dans le document émis** (un document porte ses règles, il ne les recalcule jamais).

### 7.2 Modèle de données cible (Prisma, extraits)

```prisma
enum Country { FR CH }           // extensible : BE, LU ensuite
enum DocKind { QUOTE INVOICE CREDIT_NOTE DEPOSIT_INVOICE }
enum DocStatus { DRAFT ISSUED SENT VIEWED ACCEPTED REFUSED EXPIRED PAID PARTIALLY_PAID OVERDUE CANCELLED }
// CANCELLED = annulé par avoir, jamais par suppression

model Tenant {                   // remplace l'actuel "User possède tout"
  id              String  @id
  country         Country
  currency        String          // "CHF" | "EUR" — défaut par pays, surchargable
  locale          String          // "fr-CH", "fr-FR", plus tard "de-CH"
  legalForm       String          // EI, SASU, Sàrl, raison individuelle…
  registryId      String?         // SIREN/SIRET (FR) ou IDE/UID (CH) — champ générique + type
  vatStatus       VatStatus       // FRANCHISE_FR_293B | ASSUJETTI | NON_ASSUJETTI_CH | TDFN_CH…
  vatId           String?         // FRxx… | CHE-xxx.xxx.xxx TVA
  numberingPolicy Json            // format, reset annuel ou continu, préfixes par DocKind
  featureFlags    Json            // { facturx: false, qrBill: true, eReporting: false }
  paymentProfile  PaymentProfile? // IBAN ou QR-IBAN + type de référence (QRR/SCOR)
  users           User[]          // prépare le multi-utilisateurs
}

model VatRateSchedule {          // les taux ne sont JAMAIS dans le code
  id        String   @id
  country   Country
  code      String   // "STANDARD" | "REDUCED" | "SUPER_REDUCED" | "LODGING" | "ZERO"
  rate      Decimal
  validFrom DateTime
  validTo   DateTime?
  label     Json     // libellés par langue
}

model DocumentLine {
  // ... existant +
  vatRateCode String            // référence le schedule
  vatRate     Decimal           // FIGÉ à l'émission (copie, pas jointure)
  unit        String?
}

model Document {                 // fusion Devis/Facture/Avoir sous DocKind
  // ... existant +
  kind          DocKind
  status        DocStatus
  issuedAt      DateTime?       // à partir de là : immuable
  snapshot      Json            // émetteur, client, mentions, règles — figés
  pdfArtifactId String?         // le PDF émis est stocké, jamais re-généré
  relatedDocId  String?         // avoir → facture ; facture de solde → acomptes
  eInvoice      Json?           // état Factur-X/PDP : format, statut de dépôt, cycle de vie
}
```

### 7.3 Le « Country Profile » (configuration, pas code)

```
CountryProfile FR                          CountryProfile CH
├─ currencyDefault: EUR                    ├─ currencyDefault: CHF
├─ vatSchedule: FR (20/10/5.5/2.1/0)      ├─ vatSchedule: CH (8.1/2.6/3.8/0)
├─ rounding: standard 0.01                 ├─ rounding: 0.01 + option 0.05 total
├─ requiredMentions(docKind, context):     ├─ requiredMentions(...):
│    pénalités retard, 40€, EI,            │    UID+TVA si assujetti, …
│    293B si franchise, capital si société │
├─ numbering: continu, sans trou,          ├─ numbering: libre mais continu
│    verrou anti-suppression               │    (même verrou — mutualisé)
├─ paymentSection(pdf): RIB / lien Stripe  ├─ paymentSection(pdf): QR-bill
├─ eInvoicing: facturx + PDP (flag 2027)   ├─ eInvoicing: none (eBill plus tard)
├─ exports: CSV ventes FR, (FEC jamais V1) ├─ exports: CSV Banana/Crésus, CAMT à terme
└─ legalArchive: 10 ans, hash              └─ legalArchive: 10 ans (CO 958f), hash
```

Implémentation : un module `country/` par profil exposant une **interface unique** (`getVatSchedule(date)`, `validateDocumentForIssue(doc)`, `renderPaymentSection(doc)`, `requiredMentions(doc)`, `exportFormats()`). Le cœur applicatif ne connaît que l'interface. Ajouter la Belgique = écrire un module, zéro modification du cœur. Les tests de conformité sont des **fixtures par pays** (une facture FR franchise, une facture CH assujettie TDFN…) qui verrouillent le comportement.

### 7.4 Points d'architecture dérivés

| Sujet | Décision |
|---|---|
| **PDF** | Un seul moteur : pdf-service WeasyPrint (supprimer jsPDF). Templates Jinja2 par pays = un bloc `payment_section` interchangeable (RIB/lien FR vs QR-bill CH via lib `qrbill`) + un bloc `mentions` alimenté par le CountryProfile. Le PDF émis est stocké (S3/R2) avec hash SHA-256 en base — jamais re-généré. La preview reste dynamique. |
| **Factur-X** | Le pdf-service produit déjà le PDF : y ajouter la génération PDF/A-3 + XML CII embarqué (lib Python `factur-x`) derrière le feature flag FR. Le dépôt PDP est un adaptateur (`einvoicing/pdpClient.ts`) avec une interface neutre — le choix du partenaire PDP reste réversible. |
| **Exports** | Un `ExportRegistry` par pays : chaque export = (nom, colonnes, format). CSV d'abord. Jamais de FEC en V1 (OtaBill ne tient pas la comptabilité). |
| **Paiements** | Interface `PaymentMethodProvider` : `stripe-link` (FR+CH), `qr-bill` (CH, « méthode » passive intégrée au PDF), `twint` (CH, via Stripe/wallee), plus tard `gocardless`. La facture référence des `PaymentIntent`s ; le statut PAID découle des paiements enregistrés (manuels ou webhooks), pas d'un clic direct. |
| **Monnaie** | Montants en **centimes entiers** (int) + code devise, fini les `Decimal`+`Number()` mélangés et les arrondis flottants JS. Les arrondis (0,05 CH) sont une stratégie du CountryProfile. |
| **i18n** | Clés de traduction dès maintenant côté PDF/emails (fr-FR, fr-CH, de-CH ensuite) ; l'UI peut rester FR jusqu'à l'expansion alémanique. fr-CH ≠ fr-FR sur des détails qui comptent localement (« TVA » identique, mais formats de nombre 1'234.50 vs 1 234,50 €). |
| **Immutabilité** | Transition `DRAFT → ISSUED` = snapshot JSON complet + PDF figé + verrou d'écriture (contrôle applicatif + trigger DB en ceinture-bretelles). Toute correction post-émission passe par `CREDIT_NOTE`. C'est LE chantier fondateur : il sert la France, la Suisse, la piste d'audit et la confiance. |

---

## 8. Fonctionnalités indispensables V1 crédible

Format : fonctionnalité — bénéfice / impact business / difficulté / dépendances / risque si absent.

### Communes aux deux pays

**Indispensables (V1, ordre de construction)**
1. **Refonte statuts + immutabilité + avoirs** — la base légale des deux pays / débloque tout / 🟡 3-4 sem / aucune / produit illégal.
2. **Multi-taux TVA par ligne, taux versionnés par pays** — conformité + crédibilité / 🟡 2 sem / refonte statuts / TVA fausse = fuite immédiate.
3. **Montants en centimes + devise + stratégie d'arrondi** — fiabilité des totaux / 🟡 1-2 sem / — / bugs d'arrondi visibles sur chaque document.
4. **Envoi email de devis/factures** (infra transactionnelle, templates, historique) — boucle le job n°1 / 💰💰💰 / 🟡 2 sem / routing URL / l'utilisateur reste sur son ancien outil.
5. **Reset de mot de passe + vérification email** — hygiène / 🟢 2 j / infra email / churn définitif au premier oubli.
6. **Routing URL** — deep links (emails !), SEO, support / 🟡 1 sem / — / tout le reste boite.
7. **Relances automatiques** (J-3/J+3/J+10/J+30, templates, opt-out par client) — LA raison de payer l'abonnement / 💰💰💰 / 🟡 2-3 sem / envoi email + file de jobs / pas de différenciation vs gratuit.
8. **Échéances calculées + duplication de document + expiration de devis** — usage quotidien / 🟢 quelques jours / — / friction quotidienne.
9. **Inscription ouverte + pricing + CGU/privacy + facturation de l'abonnement (Stripe Billing)** — exister commercialement / 🟡 2 sem / — / pas de revenu.
10. **Backups automatisés + Sentry + fix nginx upload** — ne pas perdre les données des clients / 🟢 2-3 j / — / catastrophe irrécupérable.

**Importantes (V1.x, ≤ 6 mois)**
- Page document hébergée (devis acceptable en ligne avec signature simple + facture consultable/payable) — 🟡 3 sem — transforme le produit.
- Lien de paiement Stripe (cartes, TWINT en CH via Stripe) — 🟡 2 sem — accélère le cash + futur revenu take-rate.
- Onboarding checklist + import CSV clients — activation.
- Export CSV comptable par pays — le comptable/la fiduciaire prescrit ou tue.
- Tableau des impayés avec ancienneté (aging) — pilotage cash.
- PWA mobile de consultation + création rapide.

**Plus tard**
- Portail client, multi-utilisateurs, API publique/webhooks, open banking, récurrence avancée.

### Spécifiques France

**Indispensables (au lancement FR, T+9-18 mois)**
- Mentions FR complètes pilotées par profil (pénalités de retard + 40 €, EI, capital/RCS, 293B) — 🟢-🟡 — amende + crédibilité.
- Factures d'acompte + solde — 🟡 — le tertiaire projet et les artisans en dépendent.
- Suivi des seuils de franchise TVA (configurables) — 🟢 — l'alerte qui sauve un utilisateur = un client à vie.
- **Factur-X + partenariat PDP opérationnel** — 🔴 (surtout contractuel) — sans lui, pas d'argument 2027.

**Importantes** : livre des recettes micro, rappels URSSAF, e-reporting (via PDP), médiateur B2C.
**Plus tard** : assistant CA3, autoliquidation BTP, archivage certifié NF.

### Spécifiques Suisse

**Indispensables (V1)**
- **QR-facture conforme spec SIX** (QR-IBAN/QRR + IBAN/SCOR, récépissé, impression aux dimensions) — 🟡 2-3 sem dans le pdf-service — sans elle, aucune vente CH.
- Profil TVA CH (8,1/2,6/3,8, franchise < 100 k, mention UID+TVA) — 🟢-🟡.
- Arrondi 0,05 en option — 🟢.
- Formats locaux (1'234.50, dates) — 🟢.

**Importantes** : TWINT (via PSP), export Banana/Crésus/Bexio, PDF en allemand, décompte TDFN assistant, hébergement CH affiché.
**Plus tard** : eBill (SIX), CAMT.053/054 rapprochement, italien, TARMED-like verticales.

---

## 9. Catalogue de fonctionnalités différenciantes (112 idées)

Légende : **Val** = valeur utilisateur /5 · **Dif** = différenciation vs concurrents /5 · **Cx** = complexité (🟢🟡🔴) · **P** = priorité (P0 socle · P1 <6 mois · P2 6-18 mois · P3 18+) · **Pays** = FR / CH / 2.

### Facturation
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 1 | Avoirs liés avec motif et imputation | 5 | 1 (hygiène) | 🟡 | P0 | 2 |
| 2 | Acomptes/solde chaînés au devis avec % configurable | 5 | 2 | 🟡 | P1 | 2 |
| 3 | Factures récurrentes avec pause/fin | 4 | 2 | 🟡 | P1 | 2 |
| 4 | QR-facture avec référence QRR auto-rapprochable | 5 | 3 (vs FR tools) | 🟡 | P0 | CH |
| 5 | Factur-X natif (PDF/A-3 + XML) | 5 | 3 (en 2026 encore rare chez les petits) | 🟡 | P1-FR | FR |
| 6 | Pénalités de retard calculées et mentionnées automatiquement | 4 | 2 | 🟢 | P0-FR | FR |
| 7 | Facturation multi-devise avec taux BCE/BNS du jour figé | 3 | 2 | 🟡 | P2 | 2 |
| 8 | Remises ligne + globale, affichage conforme | 4 | 1 | 🟢 | P1 | 2 |
| 9 | Arrondi 0,05 CHF automatique du total | 4 | 2 | 🟢 | P0 | CH |
| 10 | Auto-passage « envoyée → en retard » à J+1 échéance (statut réel, pas déduit à l'affichage) | 4 | 1 | 🟢 | P0 | 2 |

### Devis
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 11 | Acceptation en ligne : page hébergée + signature tracée + horodatage/IP | 5 | 3 | 🟡 | P1 | 2 |
| 12 | Expiration automatique avec relance J-5 avant échéance de validité | 4 | 3 | 🟢 | P1 | 2 |
| 13 | Options cochables par le client (upsell dans le devis) | 4 | 4 | 🔴 | P2 | 2 |
| 14 | Versions de devis (v1/v2 négociation) avec diff visuel | 3 | 3 | 🟡 | P2 | 2 |
| 15 | Devis « brief → chiffrage » IA aux prix historiques de l'utilisateur | 5 | 5 | 🟡 | P1 | 2 |
| 16 | Acompte payable en ligne à l'acceptation (signature + paiement en un flux) | 5 | 4 | 🟡 | P2 | 2 |
| 17 | Templates de devis complets par métier | 4 | 2 | 🟢 | P1 | 2 |
| 18 | Taux de conversion des devis par gamme de prix | 3 | 3 | 🟢 | P2 | 2 |

### Relances
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 19 | Séquences auto multi-paliers avec ton progressif | 5 | 3 | 🟡 | P0 | 2 |
| 20 | Rédaction IA du message selon historique de la relation | 4 | 4 | 🟢 | P1 | 2 |
| 21 | Pause automatique de séquence si paiement partiel détecté | 4 | 3 | 🟢 | P1 | 2 |
| 22 | Aging report 30/60/90 avec total exposé | 4 | 2 | 🟢 | P1 | 2 |
| 23 | Escalade recouvrement partenaire (un clic → dossier transmis) | 3 | 4 | 🟡 | P3 | 2 |
| 24 | Mise en demeure générée (modèle juridique FR/CH) | 4 | 4 | 🟢 | P2 | 2 |
| 25 | Relance par canal alternatif (SMS) au 3e palier | 3 | 3 | 🟡 | P3 | 2 |

### Paiements
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 26 | Lien de paiement Stripe par facture (CB, Apple/Google Pay) | 5 | 2 | 🟡 | P1 | 2 |
| 27 | TWINT sur la page facture | 5 | 4 (vs outils FR) | 🟡 | P1 | CH |
| 28 | Rapprochement CAMT.053/054 (import du relevé e-banking → pointage auto par référence QRR) | 5 | 5 | 🔴 | P2 | CH |
| 29 | Open banking FR (Bridge/Powens) → « payée » automatique | 5 | 3 | 🔴 | P2 | FR |
| 30 | Paiement partiel avec solde restant affiché et relancé | 4 | 3 | 🟡 | P1 | 2 |
| 31 | Prélèvement SEPA (GoCardless) pour les récurrentes | 4 | 3 | 🟡 | P3 | FR |
| 32 | « Payé en X jours en moyenne » affiché par client | 4 | 4 | 🟢 | P1 | 2 |

### Clients & CRM léger
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 33 | Création client par SIREN/UID (registres officiels — déjà partiellement construit) mis en premier dans le flux | 5 | 4 | 🟢 | P0 | 2 |
| 34 | Timeline client 360° (docs, emails, paiements, notes) | 4 | 2 | 🟡 | P1 | 2 |
| 35 | Santé client : CA, délai moyen, taux d'acceptation, score de risque | 4 | 4 | 🟢 | P1 | 2 |
| 36 | Multi-contacts par client (compta vs décideur) avec routage des emails | 4 | 2 | 🟢 | P2 | 2 |
| 37 | Pipeline prospects kanban (contact → devis → signé) | 3 | 2 | 🟡 | P2 | 2 |
| 38 | Alerte dépendance économique (client > 40 % du CA) | 3 | 4 | 🟢 | P2 | 2 |
| 39 | Import CSV/vCard + import depuis concurrents (Freebe, Bexio, smallinvoice) | 4 | 3 | 🟡 | P1 | 2 |

### Comptabilité (périphérie, sans devenir un outil comptable)
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 40 | Livre des recettes micro auto (PDF/CSV conforme) | 5 (micro FR) | 3 | 🟢 | P1-FR | FR |
| 41 | Suivi seuils franchise TVA FR avec projection fin d'année | 5 | 3 | 🟢 | P1-FR | FR |
| 42 | Suivi seuil 100 k CHF assujettissement | 5 | 4 | 🟢 | P1 | CH |
| 43 | Assistant décompte TVA TDFN semestriel | 4 | 5 | 🟡 | P2 | CH |
| 44 | Estimation charges URSSAF en temps réel | 5 | 2 (Freebe/Indy le font) | 🟡 | P2 | FR |
| 45 | Accès lecture seule fiduciaire/expert-comptable | 4 | 3 | 🟡 | P2 | 2 |

### Exports
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 46 | CSV journal des ventes paramétrable | 4 | 1 | 🟢 | P1 | 2 |
| 47 | Export Banana/Crésus/Bexio prêt à importer | 4 | 4 | 🟡 | P1 | CH |
| 48 | Export ZIP de tous les PDF d'une période | 4 | 2 | 🟢 | P1 | 2 |
| 49 | Export RGPD/nLPD complet du compte | 4 | 1 | 🟢 | P1 | 2 |
| 50 | Dossier annuel « pour mon comptable » en un clic (docs + journal + justificatifs) | 5 | 4 | 🟡 | P2 | 2 |

### IA (détail §10)
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 51 | Brief → devis aux prix réels de l'utilisateur | 5 | 5 | 🟡 | P1 | 2 |
| 52 | Pré-envoi : détection d'anomalies (totaux, TVA vs régime, mentions manquantes, prix atypique) | 5 | 5 | 🟡 | P1 | 2 |
| 53 | Email client collé → devis pré-rempli | 5 | 5 | 🟡 | P1 | 2 |
| 54 | Emails d'envoi/relance rédigés au ton choisi | 4 | 3 | 🟢 | P1 | 2 |
| 55 | Q&A sur ses données (« CA Durand 2025 ? ») | 4 | 4 | 🟡 | P2 | 2 |
| 56 | Scoring risque d'impayé par client | 4 | 4 | 🟡 | P2 | 2 |
| 57 | Prédiction de trésorerie pondérée | 4 | 4 | 🟡 | P2 | 2 |
| 58 | Traduction FR↔DE des documents (marché CH) | 5 | 5 | 🟢 | P1-CH | CH |
| 59 | Benchmark de prix anonymisé inter-utilisateurs | 4 | 5 | 🔴 | P3 | 2 |
| 60 | OCR justificatifs de dépenses | 3 | 2 | 🟡 | P3 | 2 |

### Templates & personnalisation
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 61 | 4 thèmes PDF finis, superbes, zéro réglage | 5 | 3 | 🟡 | P1 | 2 |
| 62 | Bibliothèque CGV par métier et par pays | 4 | 4 | 🟢 | P2 | 2 |
| 63 | Bloc signature email de marque (logo + lien portail) | 3 | 2 | 🟢 | P2 | 2 |
| 64 | Marque blanche (retrait « généré par OtaBill ») en plan payant | 3 | 1 | 🟢 | P1 | 2 |

### Automatisation
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 65 | Devis accepté → facture d'acompte auto + email | 5 | 4 | 🟡 | P1 | 2 |
| 66 | Digest hebdo « à faire » (devis muets, factures échues) | 4 | 3 | 🟢 | P1 | 2 |
| 67 | Règles simples « quand X alors Y » configurables | 3 | 4 | 🔴 | P3 | 2 |
| 68 | Récurrence intelligente (détecte les factures répétées et propose l'automatisation) | 4 | 5 | 🟡 | P2 | 2 |

### Dashboard
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 69 | Prévisionnel d'encaissement par semaine | 5 | 3 | 🟡 | P1 | 2 |
| 70 | Objectif annuel de CA avec jauge et rythme requis | 4 | 3 | 🟢 | P2 | 2 |
| 71 | Comparatif N/N-1 par trimestre | 3 | 1 | 🟢 | P2 | 2 |
| 72 | « Cash bloqué en impayés » en KPI permanent | 4 | 3 | 🟢 | P1 | 2 |
| 73 | Rapport mensuel automatique par email | 4 | 3 | 🟡 | P2 | 2 |

### Conformité (produit, au-delà du légal)
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 74 | « Check conformité » avant émission avec explication pédagogique de chaque mention | 5 | 5 | 🟡 | P1 | 2 |
| 75 | Centre conformité : état réforme FR, seuils, checklist personnalisée | 4 | 5 | 🟡 | P2-FR | FR |
| 76 | Hash + horodatage de chaque document émis, vérifiable | 4 | 4 | 🟢 | P1 | 2 |
| 77 | Mode « contrôle fiscal » : export piste d'audit complet | 4 | 5 | 🟡 | P3 | FR |

### Collaboration
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 78 | Multi-utilisateurs avec rôles (admin/édition/lecture) | 4 | 1 | 🔴 | P2 | 2 |
| 79 | Commentaires internes sur documents | 3 | 2 | 🟢 | P3 | 2 |
| 80 | Validation à deux (préparateur/approbateur) pour agences | 3 | 3 | 🟡 | P3 | 2 |

### Mobile
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 81 | PWA installable, consultation + statuts + relance en 2 taps | 5 | 3 | 🟡 | P1 | 2 |
| 82 | Création de facture mobile en 3 écrans | 4 | 3 | 🟡 | P2 | 2 |
| 83 | Push « paiement reçu 🎉 » | 4 | 3 | 🟡 | P2 | 2 |
| 84 | Scan QR d'une facture fournisseur pour l'enregistrer en dépense | 3 | 4 | 🟡 | P3 | CH |

### Intégrations & marketplace
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 85 | API publique + clés + docs interactives | 4 | 3 | 🔴 | P2 | 2 |
| 86 | Webhooks sortants (invoice.paid, quote.accepted) | 4 | 3 | 🟡 | P2 | 2 |
| 87 | Zapier/Make | 3 | 2 | 🟡 | P3 | 2 |
| 88 | Google Calendar/Toggl → lignes de facturation au temps | 3 | 3 | 🔴 | P3 | 2 |
| 89 | Connecteur Pennylane/Tiime (envoyer les ventes au comptable) | 3 | 4 | 🟡 | P3 | FR |
| 90 | Marketplace de templates (devis, CGV, emails) communautaire | 3 | 4 | 🔴 | P3 | 2 |

### Expérience utilisateur
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 91 | ⌘K global (chercher + agir) | 4 | 3 | 🟡 | P2 | 2 |
| 92 | Undo sur toute suppression (toast « Annuler ») | 4 | 2 | 🟢 | P1 | 2 |
| 93 | Autosave brouillons + récupération de session | 5 | 2 | 🟢 | P1 | 2 |
| 94 | Éditeur pilotable au clavier (Enter = ligne, ⌘D = dupliquer) | 4 | 4 | 🟡 | P2 | 2 |
| 95 | Timeline par document (créé → envoyé → vu → payé → relancé) | 5 | 3 | 🟡 | P1 | 2 |
| 96 | Mode démo/sandbox avec données fictives effaçables | 4 | 3 | 🟢 | P1 | 2 |

### Onboarding
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 97 | Setup par n° SIREN/UID : profil auto-rempli depuis le registre (la brique existe !) | 5 | 5 | 🟢 | P0 | 2 |
| 98 | Checklist d'activation persistante avec récompense (mois offert) | 4 | 2 | 🟢 | P1 | 2 |
| 99 | Détection du régime TVA par questions simples (« CA prévu ? ») | 5 | 4 | 🟢 | P1 | 2 |
| 100 | Import du 1er devis existant (PDF) par IA → modèle recréé | 5 | 5 | 🟡 | P2 | 2 |

### Acquisition
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 101 | Générateur public gratuit de facture QR (CH) sans compte | 5 (lead) | 4 | 🟡 | P1 | CH |
| 102 | Générateur public de facture/devis FR + modèles téléchargeables | 5 (lead) | 2 | 🟡 | P2-FR | FR |
| 103 | Calculateur de TJM / simulateur de revenu net | 4 | 3 | 🟢 | P2 | 2 |
| 104 | Pied de page des factures = lien UTM vers OtaBill (viral B2B) | 4 | 3 | 🟢 | P0 | 2 |
| 105 | Programme de parrainage (mois offerts bilatéraux) | 3 | 1 | 🟡 | P2 | 2 |

### Rétention
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 106 | Bilan annuel personnalisé (« votre année en facturation », partageable) | 4 | 4 | 🟡 | P2 | 2 |
| 107 | Alertes proactives à valeur (seuil TVA, client qui ralentit ses paiements) | 5 | 4 | 🟢 | P1 | 2 |
| 108 | Historique d'emails avec statuts ouvert/cliqué par document | 4 | 3 | 🟡 | P1 | 2 |

### Support client
| # | Idée | Val | Dif | Cx | P | Pays |
|---|---|---|---|---|---|---|
| 109 | Centre d'aide FR avec guides fiscaux par pays | 4 | 2 | 🟢 | P1 | 2 |
| 110 | Assistant support IA entraîné sur la doc + les règles du pays du tenant | 4 | 4 | 🟡 | P2 | 2 |
| 111 | Chat fondateur visible (« réponse < 4 h ») en phase de conquête romande | 4 | 3 | 🟢 | P1 | CH |
| 112 | Statut système public (status page) | 3 | 1 | 🟢 | P2 | 2 |

**Idées volontairement rejetées** (parce qu'il faut aussi dire non) : compta en partie double complète (terrain Bexio/Pennylane, 2+ ans de dev), gestion de stocks, salaires (KLARA/Crésus), devenir PDP, application native iOS/Android avant la PWA, crypto-paiements, marketplace de freelances (hors mission), time-tracking complet en V1 (outil différent, intégration suffira).

---

## 10. IA dans OtaBill — vision et périmètre

### 10.1 Principe

L'IA d'OtaBill doit être **un collègue administratif, pas un chatbot** : elle prépare, vérifie, alerte et rédige ; l'utilisateur approuve. Sa matière première unique : les données du tenant (prix pratiqués, historique de paiement par client, régime fiscal) + les règles du CountryProfile. C'est ce contexte, pas le modèle, qui fait la différenciation — aucun concurrent FR/CH n'injecte les prix réels de l'utilisateur dans la génération.

**Décision technique préalable (tranchée)** : abandonner Ollama/Hermes 3 auto-hébergé comme moteur principal. Latence 10-120 s sans streaming, qualité 8B locale, un serveur GPU à opérer : c'est le pire des trois mondes. Passer à une API LLM hébergée avec streaming (coût réel : quelques centimes par devis généré — négligeable vs l'ARPU). Si la « souveraineté » devient un argument commercial suisse, la réintroduire comme **option** premium documentée, pas comme défaut subi.

### 10.2 Classement

**IA utile en V1 (liée au socle, faible risque, valeur immédiate)**
| Cas d'usage | Pourquoi V1 |
|---|---|
| Brief → devis **aux prix historiques de l'utilisateur** (injection de `LineSuggestion` dans le contexte) | L'infrastructure existe déjà à 80 % ; c'est la démo qui vend |
| Rédaction des descriptions de lignes | Déjà partiellement en place (`/ai/line`) |
| Emails d'envoi et de relance rédigés (ton : cordial → ferme) | S'appuie sur l'infra email V1 ; l'outil `generateEmail` existe, non branché |
| **Pré-envoi : contrôle d'anomalies** (somme des lignes ≠ total, TVA incohérente avec le régime du tenant, mention obligatoire manquante, client sans adresse, prix 3× sous l'habitude) | Mi-règles mi-LLM ; c'est l'IA de **confiance** — celle qui justifie le mot « conformité réglée » de la promesse |
| Waiting states honnêtes avec streaming | Hygiène UX de tout le reste |

**IA différenciante V2 (6-18 mois)**
- Email/brief client collé → devis structuré pré-rempli (extraction).
- Q&A sur ses propres données (« combien m'a rapporté Durand en 2025 ? », « qui me doit de l'argent ? ») via les outils `searchDocuments`/`analyzeDashboard` déjà écrits mais dormants.
- Scoring de risque d'impayé par client (features simples : retards passés, taille, secteur) — pas besoin de deep learning, une régression honnête + LLM pour l'explication.
- Prédiction de trésorerie pondérée par probabilité d'encaissement.
- Traduction FR↔DE des documents — différenciant massif en Suisse, trivial techniquement.
- Assistant TVA contextuel (« mon client est à Lyon, je suis à Lausanne, je facture quoi ? ») — répond depuis le CountryProfile + règles, avec disclaimer.
- Onboarding conversationnel (détection du régime fiscal par 3 questions).
- Import d'anciennes factures PDF (OCR) → historique + modèle recréés.

**IA long terme (18 mois+)**
- Agent multi-tours complet branché sur le tool registry (11 outils existent déjà) : « facture la maintenance de mars à Dupont et relance ses deux impayés » → plan → approbation → exécution.
- Relances entièrement déléguées avec garde-fous (« gère mes impayés, demande-moi avant le palier ferme »).
- Benchmark de prix anonymisé inter-utilisateurs (« les devs facturent 550-700 CHF/j dans ton canton ») — nécessite une base installée, mais crée un moat de données unique.
- Assistant support entraîné sur la doc + le contexte du compte.
- Pré-remplissage du décompte TVA (TDFN CH, CA3 FR) avec revue humaine.

**IA gadget à éviter (dire non)**
- Chatbot généraliste « posez-moi n'importe quelle question » sans outils : décevant, coûteux, hors promesse.
- Génération de logos/branding dans l'app : hors mission.
- « Prix optimal suggéré par IA » sans données de marché réelles : de l'astrologie — n'activer le benchmark qu'avec un vrai volume de données.
- Voice-first : personne ne dicte une facture dans un open space.
- IA qui **envoie** sans approbation en V1-V2 : sur un sujet légal et financier, l'humain approuve, point. La délégation se gagne progressivement.

---

## 11. UX/UI idéale

### 11.1 Les six moments de vérité (et leur design cible)

**1. Onboarding (objectif : premier document envoyé < 10 minutes)**
- Écran 1 : « Vous êtes en France ou en Suisse ? » → tout le reste en découle (devise, TVA, mentions, exemples).
- Écran 2 : n° SIREN/UID → profil auto-rempli depuis le registre (la brique existe déjà pour les clients — la retourner vers soi). Formulaire manuel en repli.
- Écran 3 : 3 questions TVA en langage humain (« Chiffre d'affaires prévu cette année ? ») → régime détecté, mention légale configurée, expliquée en une phrase rassurante.
- Puis : checklist persistante (profil ✓ → 1er client ✓ → 1er devis ✓ → 1er envoi ✓) avec données d'exemple effaçables. Jamais d'écran vide. Référence : Abby, Notion.
- Supprimer le « profil-couperet » actuel (422 si 8 champs manquants) — la complétude se construit, elle ne se force pas.

**2. Premier devis (objectif : < 90 secondes)**
- Deux portes d'entrée d'égale dignité : « Décrire la mission » (IA, streaming visible ligne par ligne) et « Partir d'une page blanche » (éditeur clavier-first : Entrée = nouvelle ligne, autocomplete sur le catalogue de prestations avec le dernier prix pratiqué affiché).
- Aperçu PDF live à droite (existe ✓ — le conserver, c'est un point fort), avec le bloc paiement du pays (QR-facture visible dès le devis en mode « ce que verra votre client »).
- Autosave permanent, badge « brouillon enregistré ».

**3. Devis → facture → envoi (le flux de la victoire)**
- Devis accepté (en ligne par le client, ou manuellement) → proposition contextuelle : « Facturer maintenant ? Acompte de 30 % ou totalité ? » — un choix, pas un formulaire.
- Envoi : email pré-rédigé (IA, ton configuré), aperçu exact, un bouton. Puis **timeline visible sur le document** : envoyé 14:02 → ouvert 16:47 → payé J+6. Référence : FreshBooks, à faire en mieux.
- Le moment « payé » est célébré (confetti sobre, notification push) — c'est LE moment de joie du produit, il doit appartenir à OtaBill, pas au relevé bancaire.

**4. Relance (objectif : zéro décision par défaut)**
- Par défaut : séquence douce automatique, visible et débrayable par client. L'utilisateur configure une fois le ton, plus jamais.
- L'écran « Impayés » répond à une seule question : « combien on me doit, depuis quand, et qu'est-ce qu'Otarie a déjà fait ». Action manuelle possible en un clic avec message pré-rédigé.

**5. Dashboard (une question : « où en est mon argent ? »)**
- 4 chiffres max au-dessus de la ligne : encaissé ce mois, en attente (envoyé non payé), en retard, prévision 30 jours. Tabular-nums, alignement strict — la crédibilité d'un outil financier se joue dans le rendu des chiffres (référence : Stripe).
- Une zone « à faire » (devis muets > 7 j, factures échues) — le produit pense à la place de l'utilisateur.
- Bannir les graphiques décoratifs ; chaque pixel répond à une décision.

**6. Portail client (V1.x) — l'écran que voit le monde extérieur**
- Une page par document, propre, au branding du freelance, avec : consulter, télécharger le PDF (QR/Factur-X), accepter/signer (devis), payer (facture). Sans compte. C'est l'écran qui fait le marketing viral : il doit être le plus beau de tout le produit. Référence : la hosted invoice page de Stripe.

### 11.2 Fondations transverses

| Sujet | Cible |
|---|---|
| États d'erreur | Toujours : quoi, pourquoi, que faire. Jamais l'app vide silencieuse actuelle. Erreur de champ à côté du champ, pas en toast. |
| États vides | Chaque liste vide = une phrase + une action + une illustration Otarie discrète. Composant unique partagé. |
| Micro-interactions | Optimistic UI sur les changements de statut ; undo (5 s) au lieu de modales de confirmation pour le réversible ; transitions 150-200 ms ; jamais d'animation > 300 ms sur un outil quotidien. |
| Mobile/responsive | PWA ; parcours mobiles dédiés aux 3 usages réels : consulter les statuts, relancer, créer une facture simple. L'éditeur complet reste desktop, assumé. |
| Dark mode | Conserver, mais **défaut = préférence système** ; garantir le contraste AA sur les deux thèmes ; zone d'aperçu PDF sur fond neutre intermédiaire. |
| Confiance (le fil rouge) | Chiffres irréprochables (tabular-nums, arrondis exacts, formats locaux 1'234.50 / 1 234,50 €) ; hash de document affiché ; « vos données sont hébergées en [Suisse/UE] » dans le footer ; page sécurité publique ; changelog public (référence : Linear) ; ton Alan : chaleureux **et** précis. |
| Design system | Une seule source (le DS existant), composants uniques Button/Card/Input/Table/Badge, purge des 590 styles inline et des CSS-in-string — prérequis à tout le reste (thèmes, a11y, vitesse de dev). |

---

## 12. Conversion et acquisition

### 12.1 Landing page idéale (par pays, même squelette)

1. **Hero** : promesse + démonstration vivante (le produit en train de créer un devis en 20 s — vidéo ou animation du vrai produit, pas des mockups). CH : la QR-facture apparaît dans le hero — reconnaissance instantanée. CTA unique : « Créer mon premier devis » (essai sans CB).
2. Bande de réassurance : hébergement CH/UE, conformité (QR / réforme 2026-2027), « vos données vous appartiennent ».
3. Les 3 moments : devis en 90 s (IA) → payé plus vite (relances+QR/lien) → conformité automatique. Un GIF chacun.
4. Preuve sociale **locale et honnête** : 5 vrais indépendants romands nommés avec photo > 50 logos anonymes. Compteur factuel (« 12 480 factures émises »).
5. Pricing transparent sur la page (le cacher = perdre les comparateurs et la confiance).
6. FAQ orientée objections : « et si je quitte OtaBill ? » (export complet — l'assumer augmente la conversion), « êtes-vous conformes ? », « où sont mes données ? ».

### 12.2 Modèle commercial

| Élément | Recommandation | Justification |
|---|---|---|
| Essai | **14 jours toutes fonctions, sans CB** | La cible self-service abandonne devant une CB ; 14 j suffisent pour envoyer une vraie facture (le vrai aha) |
| Freemium | **Oui, étroit** : 3 documents/mois, pied de page « via OtaBill » cliquable, pas de relances auto | Moteur viral (chaque doc gratuit fait de la pub) sans cannibaliser — les relances et l'IA restent la raison de payer |
| Plans | CH : Solo 19 CHF / Pro 29 CHF (IA illimitée, relances avancées, marque blanche, DE). FR (2027) : Solo 9 € / Pro 15 € | Sous Bexio (35+), au-dessus de Magic Heidi — cohérent avec « le milieu vide » ; FR s'aligne sur Freebe en faisant plus |
| Annuel | -2 mois | Standard, réduit le churn |
| À terme | Take-rate sur paiements encaissés (option) | Le revenu qui scale avec le succès du client (modèle Wave/Stripe) |

### 12.3 Activation et lifecycle

- **Métrique d'activation unique** : « premier document envoyé à un vrai client ». Tout l'onboarding la sert ; elle est instrumentée (PostHog) dès J1.
- Emails : J0 bienvenue + lien direct « créer un devis » ; J1 si pas de document : « votre premier devis en 90 s » (vidéo) ; J3 : cas client du même segment ; J7 : offre d'aide humaine (15 min avec le fondateur — luxe possible et différenciant en phase romande) ; J13 : fin d'essai avec récap de la valeur créée (« 3 devis, 4 200 CHF envoyés »).
- Fin d'essai non convertie : downgrade freemium automatique (jamais de compte mort verrouillé) + relance à J+30 avec nouveauté produit.

### 12.4 Stratégies pays

**Suisse (T0-T+9)** — jouable sans budget significatif :
- Réseau direct romand : communautés d'indépendants (coworkings Lausanne/Genève, associations de freelances, groupes LinkedIn romands), événements locaux. 300 clients se gagnent à la main.
- **Générateur public de facture QR gratuit sans compte** : l'aimant SEO local parfait (« facture QR gratuite », « modèle facture suisse ») — volume modeste mais intention maximale et concurrence SEO faible.
- Fiduciaires romandes : un export propre + un accès lecture = un prescripteur. 10 fiduciaires alliées ≈ des centaines de clients.
- Contenu : guides « TVA pour indépendant suisse », « assujettissement 100 k », « facturer un client français depuis la Suisse » (le sujet frontalier = exactement le positionnement bi-pays).
- Presse tech/éco romande (une histoire locale : fondateur lausannois + IA + facturation).

**France (T+9-T+24)** — surfer la vague au lieu de ramer :
- Positionnement unique : « la réforme 2026-2027 réglée, sans changer vos habitudes » — kit réforme (guide + checklist + webinaire), pages SEO « Factur-X », « PDP pour micro-entrepreneur » dès 2026 (le volume de recherche explose, la concurrence SEO y est encore jeune).
- Comparateurs assumés : « OtaBill vs Freebe / Abby / Henrri » (pages qui convertissent le mieux du secteur).
- Import en 1 clic depuis les concurrents = réduire le coût de switch au moment où la réforme force le mouvement.
- Partenariats : communautés micro-entrepreneurs, créateurs de contenu « freelancing » (YouTube/newsletters), CFE/incubateurs.

**Où OtaBill peut battre les gros** : pas sur le volume publicitaire — sur (1) la **niche bi-pays** (frontaliers, romands à clients français : personne d'autre), (2) la **vitesse et le soin** (le milieu vide entre Bexio et Magic Heidi), (3) l'**IA contextuelle réelle** quand les gros n'ont que des chatbots plaqués, (4) la **proximité** (support fondateur, français impeccable, hébergement local) — les gros ne peuvent structurellement pas la fournir.

---

## 13. Roadmap 24 mois

> Hypothèse de capacité : 1 dev fondateur + IA d'assistance au dev, budget outillage modeste. Si la capacité augmente, compresser les phases, ne pas les paralléliser au-delà de 2 chantiers.

### Urgence 0-7 jours — « arrêter de saigner »
- **Objectifs** : corriger ce qui casse ou fait fuir ; instrumenter.
- **Actions** : fix nginx upload (bug prod) ; check `SUSPENDED` dans authenticate ; état d'erreur au chargement ; purge seed (IBAN/mots de passe) ; Sentry front+back ; backups Postgres quotidiens + restauration testée ; meta description/OG ; analytics (PostHog/Plausible) ; passage mot de passe min 8.
- **Critères** : zéro donnée irrécupérable possible, erreurs visibles, mesure en place.

### 2 semaines — « fondations du produit vendable »
- **Objectifs** : les prérequis transverses.
- **Actions** : routing URL (react-router) ; enum de statuts + migration ; dates typées ; montants en centimes (chantier commencé) ; reset de mot de passe ; infra email transactionnelle (Resend/Postmark + DKIM) ; duplication de documents ; échéances calculées.
- **Risques corrigés** : deep links impossibles, KPI faux, comptes perdus.
- **Critères** : chaque document a une URL ; un email transactionnel part et arrive en inbox.

### 1 mois — « le socle légal commun »
- **Objectifs** : immutabilité + le cycle documentaire légal (sert FR **et** CH).
- **Actions** : transition DRAFT→ISSUED avec snapshot + PDF figé + hash ; avoirs ; multi-taux TVA par ligne avec `VatRateSchedule` versionné ; CountryProfile v1 (FR/CH) branché sur mentions + TVA + formats ; envoi email de devis/factures avec historique ; suppression du moteur jsPDF (un seul moteur : pdf-service).
- **Dépendances** : phases précédentes.
- **Critères** : une facture émise est inaltérable ; une facture CH assujettie et une facture FR franchise sortent toutes deux **justes** (fixtures de conformité en CI).

### 3 mois — « V1 Suisse commercialisable »
- **Objectifs** : lancer en Suisse romande.
- **Fonctionnalités** : **QR-facture conforme SIX** (QRR/SCOR, récépissé, dimensions) ; profil TVA CH complet + arrondi 0,05 ; relances automatiques (séquences + templates + IA de rédaction) ; onboarding pays (SIREN/UID → profil auto) ; inscription ouverte + pricing CHF + Stripe Billing + CGU/privacy (nLPD/RGPD) ; landing CH + générateur QR public gratuit ; migration IA vers API hébergée avec streaming.
- **Risques corrigés** : produit invendable, IA décevante.
- **Impact business** : premiers revenus.
- **Critères de réussite** : 50 comptes actifs, 20 payants, NPS > 40, « premier envoi » médian < 15 min, une fiduciaire partenaire.

### 6 mois — « la boucle de cash complète »
- **Objectifs** : payer plus vite, retenir.
- **Fonctionnalités** : page document hébergée (acceptation de devis en ligne avec signature + facture consultable) ; lien de paiement Stripe + TWINT ; timeline par document (envoyé/vu/payé) ; aging report ; digest hebdo email ; export CSV Banana/Crésus ; PWA mobile (consulter/relancer) ; pré-envoi IA (contrôle d'anomalies) ; pagination API + purge des styles inline sur les 5 écrans cœur.
- **Impact** : différenciation nette vs Magic Heidi/smallinvoice ; rétention par les relances et le digest.
- **Critères** : 150-250 payants ; 30 % des factures payées via lien/QR scanné < 15 j ; churn mensuel < 3 %.

### 12 mois — « préparer la France, approfondir la Suisse »
- **Objectifs** : conformité FR prête, traction CH consolidée.
- **Fonctionnalités** : mentions FR complètes + pénalités/40 € ; acomptes/soldes ; suivi de seuils (TVA FR, 100 k CHF) ; livre des recettes micro ; **Factur-X généré par le pdf-service** ; **partenariat PDP signé et intégré en sandbox** ; documents en allemand (PDF d'abord) ; Q&A IA sur ses données ; import concurrents ; accès fiduciaire lecture seule ; multi-contacts clients.
- **Dépendances** : choix du PDP (décision T+6-T+9 : shortlist, POC, contrat).
- **Critères** : 400-600 payants CH ; une facture Factur-X validée par l'outil de contrôle du partenaire ; beta FR privée (50 utilisateurs) ouverte.
- **Risque suivi** : nouveau glissement du calendrier FR → dans ce cas, ce trimestre sert la Suisse alémanique (DE) à la place.

### 24 mois — « lancement France sur la vague + plateforme »
- **Objectifs** : capter la migration forcée de sept. 2027 ; commencer l'effet plateforme.
- **Fonctionnalités** : lancement FR public (pricing €, landing réforme, comparateurs, import Freebe/Abby) ; e-reporting via PDP ; open banking FR / CAMT CH (rapprochement auto → « payée » sans clic) ; portail client complet ; multi-utilisateurs (agences) ; API publique + webhooks ; agent Otarie multi-tours (tool registry activé) ; benchmark de prix anonymisé (si volume suffisant).
- **Critères** : 1 500-3 000 payants cumulés ; CA mensuel récurrent ≥ 40-60 k CHF/€ ; coût d'acquisition FR < 3 mois d'ARPU ; « payé en X jours » médian des utilisateurs < 20 j (le chiffre marketing).

---

## 14. Matrice de priorisation finale

Effort : XS < 2 j · S < 1 sem · M 1-3 sem · L 1-2 mois · XL > 2 mois. Priorité : P0 = ne rien faire d'autre avant.

| Ordre | Sujet | Pays | Impact utilisateur | Impact business | Risque si absent | Complexité | Effort | Priorité |
|---|---|---|---|---|---|---|---|---|
| 1 | Fix nginx upload + backups + Sentry + purge seed | 2 | Moyen | Existentiel (données) | Perte de données irréversible | Faible | XS | P0 |
| 2 | Routing URL | 2 | Fort | Fort (SEO, emails) | Tout le reste boite | Moyenne | S | P0 |
| 3 | Reset mot de passe + infra email | 2 | Fort | Fort | Churn définitif | Faible | S | P0 |
| 4 | Statuts enum + dates typées + centimes | 2 | Moyen (fiabilité) | Fort (socle) | KPI et documents faux | Moyenne | M | P0 |
| 5 | Immutabilité + avoirs + snapshot/PDF figé | 2 | Fort (confiance) | Existentiel (légal) | Produit illégal FR, indéfendable CH | Élevée | M | P0 |
| 6 | Multi-taux TVA versionnés + CountryProfile v1 | 2 | Fort | Existentiel | Non-crédibilité fiscale | Élevée | M | P0 |
| 7 | Envoi email des documents + historique | 2 | Très fort | Très fort | Le job n°1 reste hors produit | Moyenne | M | P0 |
| 8 | **QR-facture SIX** | CH | Très fort | Existentiel (CH) | Aucune vente CH possible | Moyenne | M | P0-CH |
| 9 | Relances automatiques | 2 | Très fort | Très fort (raison de payer) | Pas de différenciation vs gratuits | Moyenne | M | P1 |
| 10 | Inscription ouverte + pricing + CGU/privacy | 2 | — | Existentiel | Zéro revenu | Faible | S | P0 |
| 11 | Onboarding pays (UID/SIREN → profil, régime TVA guidé) | 2 | Fort | Fort (activation) | Abandon au premier écran | Faible | S | P1 |
| 12 | IA : API hébergée + streaming + prix historiques + pré-envoi anomalies | 2 | Fort | Fort (différenciation) | La promesse IA déçoit | Moyenne | M | P1 |
| 13 | Un seul moteur PDF (suppression jsPDF) | 2 | Indirect | Moyen (vélocité) | Dette x3 permanente | Moyenne | S | P1 |
| 14 | Landing CH + générateur QR public + analytics funnel | CH | — | Fort (acquisition) | Pas de pipeline | Moyenne | M | P1 |
| 15 | Page document hébergée + acceptation en ligne | 2 | Très fort | Très fort | Le PDF-pièce-jointe plafonne le produit | Élevée | L | P1 |
| 16 | Lien de paiement Stripe (+TWINT CH) | 2 | Très fort | Très fort (+futur take-rate) | Cash lent, différenciation faible | Moyenne | M | P1 |
| 17 | Pagination + purge styles inline écrans cœur | 2 | Indirect | Moyen | Mur de scalabilité + vélocité UI | Moyenne | M | P2 |
| 18 | Aging report + digest hebdo + timeline document | 2 | Fort | Fort (rétention) | Pas de boucle de retour | Faible | M | P2 |
| 19 | Exports comptables CSV (Banana/Crésus // ventes FR) | 2 | Fort (prescripteurs) | Fort | Fiduciaires/comptables opposants | Faible | S | P2 |
| 20 | PWA mobile (consulter/relancer/créer simple) | 2 | Fort | Moyen | Absence sur le moment mobile | Moyenne | M | P2 |
| 21 | Mentions FR complètes + acomptes + seuils | FR | Fort | Fort (préalable FR) | Lancement FR impossible | Moyenne | M | P2 (T+9) |
| 22 | Factur-X + partenariat PDP (sandbox) | FR | Fort (2027) | Existentiel FR | Hors jeu au moment décisif | Élevée (contractuel inclus) | L | P2 (T+9-12) |
| 23 | Documents en allemand | CH | Fort (expansion) | Moyen→Fort | Plafond romand | Faible | S | P2 |
| 24 | Portail client + multi-utilisateurs | 2 | Fort | Fort (agences) | Plafond solo | Élevée | XL | P3 |
| 25 | Open banking FR / CAMT CH | 2 | Très fort | Fort | Pointage manuel perpétuel | Élevée | XL | P3 |
| 26 | API publique + webhooks + agent Otarie complet | 2 | Moyen→Fort | Fort (plateforme) | Pas d'écosystème | Élevée | XL | P3 |

**Lecture** : les rangs 1-10 forment un bloc indivisible d'environ 3 mois — c'est la V1 suisse. Rien de ce qui se trouve après le rang 10 ne doit commencer avant que les rangs 1-8 soient livrés.

---

## 15. Vision à 3 ans

**Été 2029. OtaBill est le copilote administratif de référence des indépendants et petites structures francophones, présent en Suisse (FR/DE) et en France, avec ~15-25 000 clients payants.**

### Le produit
On ne « fait » plus sa facturation dans OtaBill : elle **se fait**. Un brief client arrive par email → Otarie propose le devis aux prix réels de l'utilisateur → le client le signe et paie l'acompte sur une page élégante → la facture de solde part au bon moment au bon format (Factur-X routée via PDP en France, QR-facture en Suisse, eBill pour les clients qui la préfèrent) → le paiement se rapproche seul (open banking / CAMT) → les retardataires sont relancés avec un ton calibré, l'utilisateur n'ayant approuvé qu'un plan. Le décompte TVA (CA3, TDFN) arrive pré-rempli. L'utilisateur passe **moins d'une heure par mois** sur son administratif, contre une journée avant.

### Le positionnement
« Le seul outil pensé pour les deux côtés de la frontière » — et, plus largement, la conformité comme service invisible. Pendant que Pennylane monte vers la PME et l'expert-comptable, qu'Indy s'enfonce dans le déclaratif fiscal français, que Bexio reste cher et lourd et que KLARA reste gratuit et plat, OtaBill tient **le milieu premium du solo** : le soin de Linear, le ton d'Alan, la précision de Stripe — en français, en CHF et en euros.

### Les fonctionnalités phares
1. **Otarie, l'agent** : 11 outils devenus 30, multi-tours, délégation progressive avec garde-fous — le seul agent du marché branché sur les règles fiscales du pays du tenant.
2. **Le document vivant** : la page hébergée (signable, payable, commentable, traduite FR/DE/EN à la volée) a remplacé le PDF comme objet principal ; le PDF n'est plus que l'export de conformité.
3. **Le benchmark de prix anonymisé** : « les designers facturent 720-880 CHF/jour dans ton canton » — un moat de données que ni Bexio ni Freebe ne peuvent répliquer sans repartir de zéro.
4. **Le radar de conformité** : seuils, échéances, réformes — l'utilisateur est prévenu avant d'avoir à savoir.
5. **Le réseau** : portail client universel, fiduciaires et comptables connectés en lecture, API/webhooks, « payé en 12 jours en médiane » comme preuve publique.

### Le modèle économique
Freemium étroit viral → Solo/Pro (19-29 CHF, 9-15 €) → take-rate optionnel sur les encaissements en ligne (le revenu qui scale) → offre fiduciaires/cabinets en B2B2C. ARR cible : 4-8 M, rentable, sans dépendance publicitaire.

### Pourquoi choisir OtaBill plutôt que…
- **Pennylane** : parce qu'on est indépendant, pas un service comptable ; OtaBill fait en 90 secondes ce qui y demande un paramétrage.
- **Indy** : parce qu'on veut vendre et encaisser, pas seulement déclarer — et qu'on a des clients à Genève **et** à Lyon.
- **Bexio** : parce qu'on refuse de payer 40 CHF/mois pour une interface de 2015 dont on utilise 10 %.
- **KLARA / Henrri** : parce que le gratuit ne relance pas les clients, ne signe pas les devis et ne prédit pas la trésorerie.
- **Magic Heidi** : parce qu'on a grandi — devis sérieux, relances, acomptes, agent IA — sans perdre la vitesse.

### La condition
Cette vision ne tient que si les rangs 1-10 de la matrice (§14) sont exécutés dans l'ordre, sans se laisser distraire par les idées séduisantes des rangs 20+. La stratégie tient en une phrase : **conquérir un petit marché exigeant (la Romandie) avec un produit irréprochable, puis entrer sur un immense marché (la France) le jour précis où la loi oblige tout le monde à choisir.**

---

*Fin du rapport. Document jumeau technique : `2026-07-audit-complet.md`. Points réglementaires à re-valider avec un fiscaliste avant implémentation : seuils de franchise TVA FR (instables), calendrier réforme e-invoicing FR, modalités e-reporting, exigences GeBüV détaillées.*
