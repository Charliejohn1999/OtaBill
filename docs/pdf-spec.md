# Spec PDF - Facture et Devis

Spec du rendu actif pour les documents PDF generes par OtaBill.

**Architecture actuelle** : OtaBill a un seul moteur PDF. Le frontend demande un PDF au backend Fastify, qui normalise les donnees metier et appelle le microservice WeasyPrint (`pdf-service/`). Le live preview et le PDF final passent par le meme pipeline, le meme template Jinja et les memes regles de rendu. Voir [ADR 002 - PDF rendering strategy](decisions/002-pdf-rendering-strategy.md).

Le theme produit actif est `default`. Les anciens rendus client jsPDF et le theme `epure` ne sont plus des chemins maintenus.

---

## Format et marges

- Format : **A4** (210 x 297 mm)
- Template actif : `pdf-service/templates/devis.html.j2`
- Moteur : WeasyPrint via `pdf-service/render.py`
- Police PDF : Lato embarquee dans `pdf-service/templates/fonts/`

## Palette PDF

Ces couleurs sont specifiques au PDF et independantes du Design System UI (teal). La couleur principale peut etre surchargee par les reglages documentaires (`style.brand`).

| Token PDF | Hex par defaut | Usage |
|---|---|---|
| Bleu primaire | `#1A73E8` | Titres, libelles, numeros de ligne, en-tetes de colonnes |
| Bleu decoration | `#D2D9E3` / `#E4EBF4` | Motifs decoratifs |
| Texte principal | `#1F2937` | Corps de texte |
| Texte secondaire | `#5B6472` | Descriptions, mentions |
| Blanc | `#FFFFFF` | Texte sur fond couleur |

## Structure du document

### 1. Motifs decoratifs SVG

Motifs haut et bas rendus par le template Jinja. Leur affichage est pilote par `style.decorations`.

### 2. Header

- **Titre du document** : `Facture`, `Avoir` ou `Devis`, affiche par defaut, masquable via `style.showDocumentTitle`.
- **Numero** : affiche sous le titre, format backend (`F-2026-0042`, `D-2026-0042`, etc.).
- **Objet/sous-titre** : uniquement si le document porte un `subtitle` et que `showSubtitle` est vrai.
- **Logo** : `logo` data URI transmis par le backend si l'option est active.

### 3. Blocs emetteur / client

Deux colonnes :

- **Emetteur** : societe, contact, email, telephone, adresse, SIRET, TVA selon les toggles `showCompanyInfo`, `showEmail`, `showPhone`, `showAddress`, `showSiret`, `showVatNumber`.
- **Client** : nom, adresse, SIRET, TVA selon `showClientInfo`.
- **Libelle de l'identifiant** : fourni par le backend (`emitter.idLabel`, `client.idLabel`) depuis le Country Pack — « N° IDE » (Suisse), « N° SIRET » (France). Pour l'emetteur, le pays est `countryCode` ; pour le client, le champ libre `country` (« Suisse », « CH », « France »…). Pays inconnu : « N° d'identification ».

Dates :

- Facture : `Date d'emission` + `Date d'echeance`
- Devis : `Date d'emission` + `Date de validite`, puis `Reference client` si le devis porte une reference (champ `clientReference`, optionnel)
- Toutes les dates du payload sont des jours ISO (`AAAA-MM-JJ`, heure suisse),
  normalises par `backend/src/services/pdfService.ts` : le PDF les imprime
  dans un seul format (`JJ/MM/AAAA`). Une facture « a reception » part sans
  `dueDate` et imprime « À réception ». La date de validite d'un devis est
  calculee par le backend (`validityDate`), sauf « a reception »
  (`validityDays: 0`).

### 4. Tableau des lignes

Colonnes dans cet ordre :

| # | Colonne | Source | Largeur |
|---|---|---|---|
| 1 | `#` | Index, masquable via `style.showColumnNumber` | 5 % |
| 2 | Designation et description | `line.label`, `line.description` | reste (48 %, 53 % sans `#`) |
| 3 | Unite | Libelle d'unite fourni par le backend | 9 % |
| 4 | Quantite | `line.quantity` formatee FR | 9 % |
| 5 | Prix unitaire | `line.unitPrice` formatte FR | 14 % |
| 6 | Montant HT | `line.amount`, calcule par le backend en entiers (arrondi commercial) ; jamais recalcule en nombres a virgule par le template | 15 % |

Les largeurs sont portees par le `<colgroup>` du tableau : avec
`table-layout:fixed`, une largeur posee sur les cellules du corps est ignoree.
Les colonnes de montant tiennent `248 456,25 CHF` sur une ligne.

Sans aucune ligne (apercu a la creation d'un document), le tableau affiche une
seule ligne d'invitation : « Ajoutez des elements a votre devis/facture pour les
voir apparaitre ici. ». Un document enregistre a toujours au moins une ligne,
donc cette invitation n'apparait jamais sur un PDF emis.

La cellule designation gere les descriptions longues avec retour a la ligne, listes a puces et `overflow-wrap:anywhere`.

### 5. Totaux et TVA

Le bloc TVA est calcule par le backend (`vat`) puis rendu par `context.py` :

- regime exonere : une ligne total + mention TVA si active (texte resolu par le backend selon le pays et le regime, voir `docs/business-rules.md`) ;
- regime soumis : total HT, ventilation par taux, total TTC.

Le template ne detecte pas le regime par recherche de texte.

### 6. Conditions, RIB, mentions et accord

- Conditions de paiement affichees selon `style.showPaymentTerms`.
- Libelles du bloc paiement fournis par le Country Pack de l'emetteur dans
  `settings.paymentLabels` (`delay`, `earlyPayment`). La mention d'escompte
  (`earlyPayment`) est francaise : un compte suisse n'en recoit pas et le PDF
  n'imprime alors que le delai. Le service PDF ne porte aucun texte propre a un pays.
- RIB affiche depuis `bank` si les options IBAN/BIC sont actives pour le type de document.
- Mentions de bas de page depuis `mentions`, dans cet ordre : `legal` (titre
  « Mentions » : mention saisie sur le document ou motif d'un avoir, resolue par
  le backend avec `documentLegalMention`), `terms` (conditions generales),
  `mediator` (mediation).
- Bon pour accord affiche sur les devis selon `showApprovalMention`, jamais sur les factures.

### 7. Footer

Texte de pied configurable via `footer`. Numero de page gere par WeasyPrint.

### 8. Devise et QR-facture suisse

Le contrat courant porte `contractVersion: 2` et une devise obligatoire parmi
`CHF`, `EUR`, `USD`, `GBP`. Cette devise vient du document, pas du profil au
moment du rendu, et s'applique aux prix unitaires, lignes, TVA et totaux.

Pour une facture suisse, l'emission exige un IBAN CH/LI classique valide ou un
QR-IBAN valide, une devise CHF/EUR et des adresses structurees. QR-IBAN produit
une reference QRR controlee ; IBAN classique produit aujourd'hui une QR-facture
sans reference. SCOR n'est pas applicable au produit courant car aucun champ de
reference creancier n'est saisi : il ne faut pas en fabriquer une. La section QR
n'est jamais affichee sur les avoirs. Toute spec QR transmise mais rejetee par
`qrbill` fait echouer le rendu et donc l'emission ; le PDF ne sort plus sans QR
silencieusement.

Adresses de la QR-facture (creancier et debiteur) : la spec porte une adresse
structuree `name`, `street`, `postalCode`, `city`, `country`. Le code postal et
la ville sont deux champs de bout en bout : ils ne sont jamais reunis en une
ligne puis redecoupes (« SW1A 1AA » + « London »). Longueurs maximales de la
norme SIX, controlees avant l'emission par `validateForIssue` avec un message
qui nomme le champ et l'endroit ou le corriger : nom 70, rue 70, code postal
16, ville 35 (`QR_BILL_LIMITS`, `backend/src/countries/ch.ts`). Hors emission
(apercu, brouillon), une adresse hors norme ne produit pas de section QR et
l'editeur l'explique (`src/utils/qrBill.js`). Un debiteur fourni mais incomplet
est refuse par le service PDF, jamais retire en silence.

Pays du creancier : celui du profil (`User.country`, texte libre ou code ISO)
quand il est reconnu ; sinon celui du compte bancaire (un IBAN `LI` designe le
Liechtenstein) ; `CH` seulement en dernier recours. Un IBAN CH ou LI est valide
avec des lettres dans ses douze caracteres de compte (`CH2!n5!n12!c`).

### Nom du fichier

Le PDF porte le type du document puis son numero, partout ou il sort
(telechargement, visionneuse du navigateur, page publique, piece jointe d'un
e-mail, archive groupee) : « Facture F-2026-0042.pdf », « Avoir A-2026-0001.pdf »,
« Devis D-2026-0007.pdf », « Facture brouillon.pdf » tant qu'aucun numero n'est
attribue. Une seule regle, ecrite deux fois a l'identique :
`backend/src/domain/documentFile.ts` et `src/utils/documentFile.js`. Jamais
l'identifiant technique du document ni le jeton d'un lien public.

Donnee refusee ou panne : quand la norme QR refuse une donnee, le service PDF
repond 422 `payment_section_rejected` et l'API repond 422 `PDF_DATA_REJECTED`
(« corrige la fiche du client ou tes reglages »). Les codes 502 et les messages
« le service PDF ne repond pas » sont reserves aux pannes reelles.

Les logos sont limites a 512 Kio, controles par signature binaire et acceptes
uniquement en data URI PNG/JPEG/WebP. Le fetcher WeasyPrint refuse tout acces
HTTP(S) ou fichier local hors polices versionnees du template.

---

## Correspondance avec le code actuel

| Zone | Fichier |
|---|---|
| Routage frontend | `src/utils/pdfRender.js`, `src/utils/serverPdf.js` |
| Live preview | `POST /api/devis/preview-pdf`, `POST /api/factures/preview-pdf` |
| PDF final | `GET /api/devis/:id/pdf`, `GET /api/factures/:id/pdf` |
| Mapping backend | `backend/src/services/pdfService.ts` |
| Validation devis | `backend/src/routes/devis.ts`, `backend/src/domain/validity.ts` |
| Validation factures | `backend/src/routes/factures.ts` |
| Unites | `src/utils/units.js`, `backend/src/domain/units.ts`, `unitLabel()` dans `pdfService.ts` |
| PDF service API | `pdf-service/app.py` (`RenderRequest`) |
| Mapper PDF | `pdf-service/context.py` |
| Template/layout | `pdf-service/templates/devis.html.j2`, `pdf-service/render.py` |
| QR suisse | `backend/src/countries/ch.ts`, `pdf-service/qr_section.py` |
| Tests | `backend/src/domain/*.test.ts`, `src/utils/*.test.js`, `pdf-service/tests/` |

## Donnees necessaires au PDF

Le payload PDF consomme :

- **User/emetteur** : name, company, address, postalCode, city, country, siret, vatNumber, iban, qrIban, bic, bankName, email, phone, countryCode, defaultCurrency, vatRegime.
- **Client** : name, contact, email, phone, address, postalCode, city, country, siret, vatNumber.
- **Contrat** : `contractVersion: 2`, `currency` obligatoire.
- **Document** : number, date, status/kind, amount, payment, legal, clientReference (devis, optionnel), subtitle, showSubtitle, dueDate/due ou validityDays/validityMonths/validityDate.
  Une facture ou un avoir en brouillon n'a pas encore de numéro (il est
  attribué à l'émission) : `number` vaut alors « Brouillon », pour le PDF de
  travail comme pour l'aperçu de l'éditeur, et sa QR-facture d'aperçu est
  construite avec le numéro factice `F-0000-0000`. Le PDF émis porte le
  numéro définitif.
- **Lignes** : label, description, quantity, unitPrice, amount, unit, vatRateCode.
- **DocumentSettings** : toggles de visibilite, couleur, logo, footer, RIB, mentions.
- **pdfSettings** par document : overrides locaux supportes.
- **paymentSection** : spec QR suisse construite par le country pack.
- **vat** : resultats de calcul TVA par regime et par taux.

## Regles a conserver

- Ne pas ajouter de chemin de rendu client parallele.
- Ne pas ajouter d'option visible si elle ne traverse pas jusqu'au template.
- Ne pas deduire les unites, la TVA ou le QR dans le template : le backend doit normaliser.
- Le preview serveur et le PDF final doivent rester equivalents.
- Les avoirs utilisent le rendu facture mais ne doivent jamais afficher de section paiement QR.
- Une facture suisse ne peut pas etre emise si sa section QR est invalide ou absente.
