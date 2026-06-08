# Spécification — Nouveau thème « Épuré » (OtaBill)

> **But.** Ajouter un **nouveau** thème de devis/facture (id : `epure`, libellé : « Épuré »), à côté
> du thème actuel. **État final du sélecteur = 2 thèmes seulement** : `default` (le thème actuel, inchangé,
> qui reste par défaut) et `epure`. Les autres thèmes existants, non pertinents, sont **retirés**.
>
> Le thème consomme le **modèle de données et les règles métier déjà en place** (mêmes champs, mêmes
> totaux, même bascule Devis/Facture).
>
> **Portée des évolutions.** Les comportements « document » de la §2bis et de la §3 (sous-titre activable,
> gestion des descriptions longues, affichage du Total TTC, format monétaire) s'appliquent **aux deux
> thèmes** (`default` et `epure`). Les tokens et le layout de la §1–§2 sont, eux, **spécifiques à `epure`**.
>
> **État.** Design validé (prototypé HTML/CSS → PDF). À implémenter comme thème additionnel.

---

## 1. Identité visuelle

Corporate épuré : bleu marine + un bleu accent, filets très fins, aucun aplat superflu. Police **Manrope**.

| Rôle | Token | Valeur |
|---|---|---|
| Marine (titre, en-tête tableau, étiquettes, noms, montants) | `--navy` | `#15233F` |
| Bleu accent (numéro, barre TTC, titres de section) | `--blue` | `#2563EB` |
| Encre (texte courant) | `--ink` | `#1F2937` |
| Texte doux (n° de ligne, adresses secondaires, SIRET/TVA) | `--soft` | `#6B7280` |
| **Filets** (séparateurs tableau) | `--hair` | `#ECEFF4` |
| Fond des lignes de totaux | `--grey` | `#F5F7FA` |
| Sous-mention « Prestation de service » (italique) | — | `#9AA3B2` |
| Lignes de signature | — | `#D6DBE4` |
| Police | — | Manrope (embarquée) |

## 2. Structure

- **Page** A4, padding `20mm 18mm`.
- **En-tête** : à gauche le **titre** `Devis` (Manrope 800, ~44px, `--navy`) — *(Facture : `Facture`)* — puis, si activé, le **sous-titre** (cf. §2bis), puis le **numéro** (`--blue`, 800, ~18px) ; à droite libellé `Date d'émission` (doux) + date en gras. *(Facture : préfixe `FAC-` et `Date d'échéance` à droite.)*
- **Émetteur / Client** : **deux colonnes**, `gap: 48px`. Chaque colonne = une étiquette pleine marine arrondie (`ÉMETTEUR` / `CLIENT`, blanc, 9.5px, tracking 1.4px, radius 4px), puis nom marine gras (13px), lignes de contact, puis SIRET/TVA en doux.
- **Tableau** : en-tête plein marine, texte blanc majuscule 9.5px. Colonnes : `#`, `Désignation et description` (gauche), `Quantité` (centré), `Prix unitaire` (droite), `Montant HT` (droite, gras marine). Cellule description : intitulé gras marine + sous-mention italique optionnelle (`#9AA3B2`) + puces éventuelles (doux). Padding cellule `11px 12px`. **La colonne description a une largeur fixe et son contenu passe à la ligne** (cf. §3.5).
- **Totaux** (≈46%, à droite), dans cet ordre : `Total HT` puis `TVA non applicable, art. 293 B du CGI` (`0,00 €`) sur fond `--grey`, puis **barre `Total TTC`** bleue (`--blue`), texte blanc 800 ~16px, radius 5px. **Le Total TTC est la ligne mise en avant** (montant à régler ; sous 293 B, `TTC = HT`).
- **Pied** : `CONDITIONS DE PAIEMENT` (titre `--blue` majuscule) à gauche ; `BON POUR ACCORD` à droite avec lignes « Signé le / À / Signature ».
- **Bas de page** : `Document généré avec OtaBill` centré (OtaBill en `--blue`), filet `--hair` au-dessus.

## 2bis. Titre & sous-titre (commun aux deux thèmes)

- **Titre** : reste piloté par le **type** du document — `Devis` ou `Facture`. Il n'est **pas** remplacé librement (l'identité du document et la numérotation restent cohérentes).
- **Sous-titre** : champ **éditable** `sous_titre` (ex. « Développement du site », « Refonte WordPress »), affiché sous le titre.
- **Activation** : un booléen `afficher_sous_titre` permet de **l'activer/désactiver**. Quand il est désactivé **ou** que `sous_titre` est vide, la ligne n'est pas rendue (et n'occupe aucun espace).
- **Rendu `epure`** : sous-titre en Manrope ~14–15px, poids 500, couleur `--ink` (ou `--soft`), juste sous le titre, au-dessus du numéro.

**Champs ajoutés au modèle de document :**
```
sous_titre          : string?   # ex. "Développement du site"
afficher_sous_titre : bool      # défaut: false
```

## 3. Règles dures (à respecter impérativement)

Ces points sont la raison d'être de ce thème : ne pas les enfreindre.

1. **Aucun séparateur entre Émetteur et Client.** Pas de barre, pas de trait vertical, pas de bordure de carte entre les deux blocs — juste l'espacement.
2. **Filets fins uniquement.** Séparateurs de lignes du tableau = **1px** `--hair` (`#ECEFF4`). **Pas de contour englobant** autour du tableau. Lignes de signature = **1px** `#D6DBE4`. Aucune bordure ≥ 2px nulle part.
3. **Formatage monétaire** : `1 234,56 €` — séparateur de milliers = **espace insécable**, décimale = virgule, € en suffixe. Toujours 2 décimales.
4. **Totaux** : `Total HT = Σ montant_ht`. Sous l'art. 293 B : `TVA = 0,00 €` et `Total TTC = Total HT`. **Afficher le Total TTC** comme ligne mise en avant (c'est le montant que paie le client).
5. **Descriptions longues — pas de débordement.** Une désignation/description longue doit **passer à la ligne et faire grandir la hauteur de la ligne**, jamais déborder de la marge ni être tronquée.
   - Colonne `Désignation et description` à **largeur fixe** ; colonnes chiffrées (`Quantité`, `Prix unitaire`, `Montant HT`) à largeur fixe également.
   - `overflow-wrap: anywhere` + `word-break` adapté pour gérer un mot très long sans espace (URL, etc.).
   - La cellule s'étend en hauteur, la ligne suit ; le tableau peut passer sur plusieurs pages proprement (répéter l'en-tête de tableau sur chaque page si le moteur le permet).
6. **Sous-titre** : rendu **uniquement** si `afficher_sous_titre` est vrai **et** `sous_titre` non vide ; sinon aucune ligne ni espace réservé.

**Cas de test obligatoires :**
- Montant `2300` → doit s'afficher `2 300,00 €` (et **jamais** `2 /300,00 €` ni `2,300.00`).
- 4 lignes (800 + 500 + 500 + 500) → `Total HT` **et** `Total TTC` = `2 300,00 €`.
- Bloc émetteur/client : vérifier qu'aucun élément graphique ne les sépare.
- Ligne avec description ~400 caractères **+ un mot de 60 caractères sans espace** → pas de débordement de marge, hauteur de ligne adaptée.
- `afficher_sous_titre = true` + sous-titre renseigné → sous-titre affiché sous le titre ; `false` ou vide → rien (aucun espace).

## 4. Intégration

- **Sélecteur final = `default` + `epure` uniquement.** Garder `default` (thème actuel) **inchangé** et par défaut ; ajouter `epure` ; **retirer proprement** les autres thèmes (code + assets), sans casser `default`.
- Réutiliser le modèle de données, les helpers (monnaie, dates, totaux, échéance) et la bascule Devis/Facture déjà en place ; ajouter les champs `sous_titre` / `afficher_sous_titre`.
- Tokens dans `docs/design-system.md` (créer une section `theme.epure` si besoin) ; ne pas coder les couleurs en dur.
- Embarquer Manrope dans le PDF.

---

## 5. Prompt à envoyer à Claude Code

> Fais évoluer la génération PDF des devis/factures d'OtaBill en suivant `docs/theme-epure-spec.md`
> (que je viens de mettre à jour). Travaille en **plan mode** : explore d'abord (thèmes existants,
> sélecteur, modèle de données, helpers monnaie/dates/totaux, composant de rendu), montre-moi le plan
> (fichiers ajoutés / touchés / supprimés), et n'écris **qu'après ma validation**.
>
> **1) Sélecteur de thèmes.** État final = **2 thèmes uniquement** : `default` (l'actuel, **inchangé**,
> par défaut) et `epure` (nouveau, décrit dans la spec). Retire proprement les autres thèmes (code +
> assets) sans casser `default`.
>
> **2) Titre + sous-titre (sur les deux thèmes).** Le titre reste piloté par le type (`Devis` / `Facture`),
> non remplaçable. Ajoute un champ éditable `sous_titre` affiché sous le titre, et un booléen
> `afficher_sous_titre` pour l'activer/désactiver. Si désactivé ou vide → la ligne n'est pas rendue.
>
> **3) Bug description longue (sur les deux thèmes).** Une description longue doit passer à la ligne et
> agrandir la hauteur de la ligne, sans déborder de la marge ni être tronquée : colonne description à
> largeur fixe, colonnes chiffrées à largeur fixe, `overflow-wrap: anywhere` pour les mots très longs,
> et passage multi-pages propre (en-tête de tableau répété si possible).
>
> **4) Totaux (sur les deux thèmes).** Afficher dans l'ordre `Total HT` → `TVA non applicable, art. 293 B
> du CGI` (`0,00 €`) → **`Total TTC`** mis en avant. Sous 293 B, `Total TTC = Total HT`.
>
> **Thème `epure` — règles dures** (cf. spec) : aucun séparateur entre Émetteur et Client ; filets
> tableau/signature à 1px (`#ECEFF4` / `#D6DBE4`) sans contour englobant ; tokens et police Manrope
> embarquée ; ne pas coder les couleurs en dur (tokens dans `docs/design-system.md`).
>
> **Transverse.** Format monétaire `1 234,56 €` (espace insécable pour les milliers, virgule décimale,
> 2 décimales) — le bug `2 /300,00 €` ne doit plus pouvoir arriver.
>
> **Tests à ajouter** : `2300 → "2 300,00 €"` ; total des 4 lignes (800+500+500+500) = `2 300,00 €` ;
> description ~400 caractères + mot de 60 caractères sans espace → pas de débordement ; sous-titre
> on/off ; sélecteur ne propose que `default` et `epure`.
>
> À la fin, génère un exemple de **chaque thème** (`default` et `epure`), en **devis et en facture**,
> avec une ligne à description longue et un sous-titre activé, pour que je vérifie. Si quelque chose est
> codé en dur sans point d'extension (pas de vrai registre de thèmes), propose-moi d'abord comment
> l'introduire proprement plutôt que de bricoler.
