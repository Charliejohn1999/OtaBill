# Spec PDF - Facture et Devis

Spec du rendu cible pour les documents PDF generes par OtaBill.

**Architecture actuelle** : OtaBill a **un seul moteur PDF**. Tous les themes (`default` bleu, `epure` navy) passent par le backend Fastify puis le microservice WeasyPrint (`pdf-service/`), a partir des memes donnees normalisees (`context.py`) et des memes options documentaires. Le theme n'est plus qu'une **couche de presentation** (couleurs injectees dans un template unique) : l'apercu de l'editeur et le PDF final sont produits par le meme moteur, donc identiques. Voir [ADR 002 - PDF rendering strategy](decisions/002-pdf-rendering-strategy.md).

Le moteur jsPDF historique (`src/utils/generatePdf.js`) n'est plus branche dans le routage (`src/utils/pdfRender.js`) ; il est conserve pour reference mais ne doit pas etre reintroduit. Toute nouvelle fonctionnalite documentaire s'implemente dans le chemin WeasyPrint et vaut donc pour tous les themes.

---

## Format et marges

- Format : **A4** (210 x 297 mm)
- Marges : ~26 mm haut, ~18 mm cotes, ~20 mm bas
- Police cible : **Helvetica Neue / Arial** ou fonte sans-serif equivalente. Le chemin jsPDF legacy reste limite aux fontes embarquees ou explicitement integrees.

## Palette PDF

Ces couleurs sont specifiques au PDF et independantes du Design System UI (teal).

| Token PDF | Hex | Usage |
|---|---|---|
| Bleu primaire | `#1A73E8` | Titres, libelles, numeros de ligne, en-tetes de colonnes |
| Bleu barre total | `#5B9BD5` | Fond de la barre "Total HT", texte blanc |
| Bleu fond en-tete tableau | `#EAF1FB` | Fond de la ligne d'en-tete du tableau |
| Bleu bordure tableau | `#D7E3F4` | Bordures du tableau |
| Texte principal | `#333333` | Corps de texte |
| Texte description | `#555555` | Descriptions dans les cellules |
| Sous-mention gris | `#8893A4` | Mention "Prestation de service", sous-textes italiques |
| Blanc | `#FFFFFF` | Texte sur fond bleu (barre total) |

## Structure du document

### 1. Motifs decoratifs SVG

**En haut a gauche :**

- Grappe de cercles bleu clair (pleins + contours)
- Une croix "x"
- Une grille 4x4 de points

**En bas a droite :**

- Une grille de points
- Une croix "x"
- Un cercle au contour bleu avec un quart de disque bleu plein
- Deux vagues bleues

> Etat attendu : le chemin WeasyPrint peut exprimer ces motifs en HTML/CSS/SVG. Le chemin jsPDF legacy ne doit pas etre etendu pour atteindre une parite parfaite sauf si `epure` reste officiellement supporte.

### 2. Header

- **Titre du document** : "Facture" ou "Devis" en haut a droite, ~40px, gras (weight 800), bleu `#1A73E8`
- **Numero** : juste en dessous du titre, noir, bold. Format : `F-2026-0042` ou `D-2026-0042`
- **Logo / monogramme** : en haut a gauche (selon settings)

### 3. Sous-titre de projet (optionnel)

- Centre, bleu `#1A73E8`, gras, ~18px
- Affiche si un titre de projet est renseigne

### 4. Blocs emetteur / client

Deux colonnes :

- **Gauche : Emetteur** - nom societe, contact, adresse, CP/ville, pays, SIRET, TVA
- **Droite : Client** - nom, contact, email, telephone, ville

Les libelles de dates sont en bleu gras `#1A73E8` :

- Facture : "Date d'emission" + "Date d'echeance"
- Devis : "Date d'emission" + "Date de validite"

### 5. Tableau des lignes

**Colonnes dans cet ordre** :

| # | Colonne | Alignement |
|---|---|---|
| 1 | **#** (numero de ligne) | Centre, bleu `#1A73E8` |
| 2 | **Designation et description** | Gauche |
| 3 | **Unite** | Centre |
| 4 | **Quantite** | Centre |
| 5 | **Prix unitaire** | Droite |
| 6 | **Montant HT** | Droite |

**En-tete du tableau** :

- Fond `#EAF1FB`
- Texte bleu `#1A73E8`, bold
- Bordures `#D7E3F4`

**Cellule designation** :

- Titre de la prestation en **gras**, couleur `#333333`
- Sous-mention optionnelle "Prestation de service" en *italique*, couleur `#8893A4`
- Liste a puces possible pour le detail

### 6. Barre Total HT

- Fond `#5B9BD5`, texte blanc
- Alignee a droite, largeur ~46 % de la page
- Affiche le montant total hors taxes

### 7. Mention TVA

- Sous la barre total
- Texte : "TVA non applicable, art. 293 B du CGI"
- Style : *italique*, couleur `#8893A4`

### 8. Pied de page - conditions et accord

**Colonne gauche - Conditions de paiement** :

- Titre "Conditions de paiement" en bleu `#1A73E8`
- Contenu : delai, escompte, moyens de paiement, RIB (IBAN / BIC)

**Colonne droite - Bon pour accord** (optionnel sur facture) :

- Case bordee
- Texte : "Bon pour accord"
- Ligne : "Signe le : ____   A : ____"

### 9. Footer

- Texte de pied configurable
- Logos footer optionnels
- Numero de page

---

## Correspondance avec le code actuel

| Zone | Chemin WeasyPrint cible | Chemin jsPDF legacy | Action |
|---|---|---|---|
| Routage moteur | `src/utils/pdfRender.js` appelle `src/utils/serverPdf.js` | `src/utils/pdfRender.js` appelle `src/utils/generatePdf.js` pour `epure` | Ne pas ajouter de nouveau routage implicite. |
| Mapping donnees | `backend/src/services/pdfService.ts` puis `pdf-service/context.py` | Mapping local dans `src/utils/generatePdf.js` | Faire evoluer le mapping serveur en premier. |
| Template/layout | `pdf-service/templates/devis.html.j2`, `pdf-service/render.py` | Imperatif jsPDF dans `src/utils/generatePdf.js` | Porter `epure` vers WeasyPrint ou supprimer le theme. |
| Tests | `pdf-service/tests/` + CI `pdf-service` | Pas de couverture equivalente | Eviter les nouvelles features jsPDF-only. |
| Themes | `default` et `epure` existent dans `pdf-service/render.py` | `epure` est force vers l'ancien design jsPDF | Valider visuellement avant de basculer `epure`. |

## Relation avec les themes existants

Le produit expose aujourd'hui deux themes supportes par `DocumentSettings.pdfTheme` :

- `default` : chemin cible, rendu serveur WeasyPrint ;
- `epure` : chemin legacy, rendu client jsPDF pour conserver l'ancien rendu.

Tant que les deux moteurs existent, chaque changement PDF doit indiquer explicitement s'il modifie WeasyPrint, jsPDF, ou les deux. Une divergence volontaire doit etre documentee dans la PR.

## Donnees necessaires au PDF

Le PDF consomme :

- **User** (emetteur) : name, company, address, postalCode, city, country, siret, vatNumber, iban, bic, bankName, email, phone
- **Client** : name, contact, email, phone, city (manque address, postalCode, country, siret, vatNumber dans le schema actuel - voir `docs/business-rules.md`)
- **Document** (Devis ou Facture) : number, date, status, amount, payment, legal
- **Lignes** : label, description, quantity, unitPrice (unit absent du schema DevisLine/FactureLine)
- **DocumentSettings** : toggles de visibilite, theme, couleurs, mentions
- **pdfSettings** (JSON par document) : overrides locaux
