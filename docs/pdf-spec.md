# Spec PDF — Facture et Devis

Spec du rendu cible pour les documents PDF generes par OtaBill. Cette spec est agnostique de la lib de generation (voir `docs/decisions/001-jspdf-client-side.md` pour le choix technique actuel).

**Etat actuel** : le generateur (`src/utils/generatePdf.js`, jsPDF) implemente un systeme de themes generique avec accent par defaut violet `#5B57E0`. La spec ci-dessous decrit le **design cible valide**, a implementer par-dessus ou en remplacement du systeme existant.

---

## Format et marges

- Format : **A4** (210 × 297 mm)
- Marges : ~26 mm haut, ~18 mm cotes, ~20 mm bas
- Police : **Helvetica Neue / Arial** (sans-serif). Dans jsPDF : `helvetica` (built-in le plus proche)

## Palette PDF

Ces couleurs sont specifiques au PDF et independantes du Design System UI (teal).

| Token PDF | Hex | Usage |
|---|---|---|
| Bleu primaire | `#1A73E8` | Titres, libelles, numeros de ligne, en-tetes de colonnes |
| Bleu barre total | `#5B9BD5` | Fond de la barre « Total HT », texte blanc |
| Bleu fond en-tete tableau | `#EAF1FB` | Fond de la ligne d'en-tete du tableau |
| Bleu bordure tableau | `#D7E3F4` | Bordures du tableau |
| Texte principal | `#333333` | Corps de texte |
| Texte description | `#555555` | Descriptions dans les cellules |
| Sous-mention gris | `#8893A4` | Mention « Prestation de service », sous-textes italiques |
| Blanc | `#FFFFFF` | Texte sur fond bleu (barre total) |

## Structure du document

### 1. Motifs decoratifs SVG

**En haut a gauche :**
- Grappe de cercles bleu clair (pleins + contours)
- Une croix « × »
- Une grille 4×4 de points

**En bas a droite :**
- Une grille de points
- Une croix « × »
- Un cercle au contour bleu avec un quart de disque bleu plein
- Deux vagues bleues

> **Etat actuel** : le code a des decorations simples (cercles geometriques, barres), mais PAS les motifs decrits ci-dessus. A implementer.

### 2. Header

- **Titre du document** : « Facture » ou « Devis » en haut a droite, ~40px, gras (weight 800), bleu `#1A73E8`
- **Numero** : juste en dessous du titre, noir, bold. Format : `F-2026-0042` ou `D-2026-0042`
- **Logo / monogramme** : en haut a gauche (selon settings)

### 3. Sous-titre de projet (optionnel)

- Centre, bleu `#1A73E8`, gras, ~18px
- Affiche si un titre de projet est renseigne

### 4. Blocs emetteur / client

Deux colonnes :
- **Gauche : Emetteur** — nom societe, contact, adresse, CP/ville, pays, SIRET, TVA
- **Droite : Client** — nom, contact, email, telephone, ville

Les **libelles de dates** sont en bleu gras `#1A73E8` :
- Facture : « Date d'emission » + « Date d'echeance »
- Devis : « Date d'emission » + « Date de validite »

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
- Sous-mention optionnelle « Prestation de service » en *italique*, couleur `#8893A4`
- Liste a puces possible pour le detail

### 6. Barre Total HT

- Fond `#5B9BD5`, texte blanc
- Alignee a droite, largeur ~46 % de la page
- Affiche le montant total hors taxes

### 7. Mention TVA

- Sous la barre total
- Texte : « TVA non applicable, art. 293 B du CGI »
- Style : *italique*, couleur `#8893A4`

### 8. Pied de page — conditions et accord

**Colonne gauche — Conditions de paiement** :
- Titre « Conditions de paiement » en bleu `#1A73E8`
- Contenu : Delai, Escompte, Moyens de paiement, RIB (IBAN / BIC)

**Colonne droite — Bon pour accord** (optionnel sur facture) :
- Case bordee
- Texte : « Bon pour accord »
- Ligne : « Signe le : ____   A : ____ »

### 9. Footer

- Texte de pied configurable
- Logos footer optionnels
- Numero de page

---

## Correspondance avec le code actuel

| Element spec | Etat dans `generatePdf.js` | Action |
|---|---|---|
| Couleur bleu `#1A73E8` | Non — defaut `#5B57E0` (violet) | A implementer |
| Barre total `#5B9BD5` | Non — utilise la couleur accent | A implementer |
| En-tete tableau `#EAF1FB` | Partiellement (ACCENT_SOFT dynamique) | A ajuster |
| Motifs SVG specifiques | Non — decorations generiques | A implementer |
| Grille de points, vagues, quart de disque | Non | A implementer |
| Colonnes dans l'ordre decrit | Oui (configurable via settings) | OK |
| Mention TVA 293 B | Oui (defaut DocumentSettings) | OK |
| Bloc « Bon pour accord » | Oui (toggle `showApprovalMention`) | OK |
| Pied de page conditions | Oui | OK |
| Format A4, Helvetica | Oui | OK |
| Marges 26/18/20 | Non — defaut 20mm partout | A ajuster |

## Relation avec les themes existants

Le systeme de themes actuel (5 themes + couleur picker) reste en place pour la flexibilite utilisateur. La spec ci-dessus decrit le **theme par defaut cible** — celui qu'un nouvel utilisateur voit. Les utilisateurs pourront toujours personnaliser couleurs et styles via la page Apparence.

## Donnees necessaires au PDF

Le PDF consomme :
- **User** (emetteur) : name, company, address, postalCode, city, country, siret, vatNumber, iban, bic, bankName, email, phone
- **Client** : name, contact, email, phone, city (manque address, postalCode, country, siret, vatNumber dans le schema actuel — voir `docs/business-rules.md`)
- **Document** (Devis ou Facture) : number, date, status, amount, payment, legal
- **Lignes** : label, description, quantity, unitPrice (unit absent du schema DevisLine/FactureLine)
- **DocumentSettings** : tous les toggles de visibilite, theme, couleurs, mentions
- **pdfSettings** (JSON par document) : overrides locaux
