# Regles metier

## Numerotation des documents

### Format

- **Devis** : `D-{ANNEE}-{NNNN}` — ex : `D-2026-0001`
- **Facture** : `F-{ANNEE}-{NNNN}` — ex : `F-2026-0042`
- **Avoir** : `A-{ANNEE}-{NNNN}` — ex : `A-2026-0003`

### Regles

- Séquence atomique par utilisateur, type et année via `DocumentCounter`
- Padding sur 4 chiffres (0001 → 9999)
- Contrainte d'unicite : `(userId, number)` en base
- **Un devis** reçoit son numéro à la création (compteur et création dans la
  même transaction). Un devis supprimé peut donc laisser un trou : un devis
  n'est pas une pièce comptable.
- **Une facture ou un avoir reçoit son numéro à l'émission**, jamais avant
  (audit de décembre 2026, MET-03). Un brouillon n'a pas de numéro : les
  écrans et son PDF de travail écrivent « Brouillon ». Le numéro est pris au
  compteur dans la transaction qui fige la facture (`issuance.ts`) : une
  émission qui échoue ou un brouillon supprimé ne consomment rien. La suite
  des factures émises n'a donc **pas de trou** et suit l'ordre des dates
  d'émission.
- Le PDF porte le numéro avant cette transaction : l'émission le prévoit
  (`peekNextDocumentNumber`), rend le PDF, puis la transaction vérifie que le
  compteur donne bien ce numéro. Si une autre émission du même compte l'a pris
  entre-temps, rien n'est écrit et l'émission recommence avec le suivant
  (quatre rendus au plus, puis conflit temporaire 409). Dans un même
  processus, les émissions d'un compte se suivent en file d'attente.
- Invariant en base (`Facture_number_issued_check`) : pas de numéro sans
  `issuedAt`, pas d'`issuedAt` sans numéro.
- La migration `20261215140000_invoice_number_at_issue` a retiré leur numéro
  provisoire aux brouillons existants et recalé les compteurs F et A sur le
  dernier numéro réellement émis. Les trous d'avant cette date restent (un
  numéro émis ne change jamais).
- Amorçage sûr depuis le plus grand numéro historique ; cinq retries défensifs
  restent présents pour une collision externe au compteur (devis)
- L'année d'un numéro est celle de la Suisse (`businessYear`) : un document
  créé le 1er janvier à 0 h 30, heure suisse, porte la nouvelle année.
- Code : `backend/src/utils/documentNumbers.ts`

## Dates : un jour, en heure suisse

Une date de document, une échéance, une fin de validité et l'année d'un
numéro sont des **jours**, comptés en heure suisse (Europe/Zurich), jamais
dans le fuseau du serveur ni dans celui du navigateur. Code :
`backend/src/domain/calendar.ts`, miroir d'affichage
`src/utils/businessCalendar.js`.

- **Le serveur pose les dates.** La date envoyée par le navigateur pour une
  facture est ignorée.
- **Facture** : un brouillon porte une date de travail (le jour de son
  dernier enregistrement). À l'émission, la facture prend la date du jour et
  son échéance est recalculée depuis ce jour (`issueDatesFor`,
  `backend/src/domain/issuance.ts`). C'est cette facture datée qui est
  contrôlée, rendue en PDF et figée dans le snapshot.
- **Devis** : la date est choisie dans l'éditeur. À l'envoi par e-mail d'un
  brouillon dont la date est passée, le devis prend la date du jour avant le
  rendu du PDF (`dateQuoteForSending`,
  `backend/src/services/documentDelivery.ts`). Une date future est conservée.
- **Échéances et fins de validité** sont stockées à la fin de leur jour
  suisse : un document n'est en retard ou expiré que le lendemain.
- **PDF et page publique** reçoivent toutes leurs dates en jour ISO
  (`AAAA-MM-JJ`) et les impriment donc dans un seul format.

## Statuts et workflow

### Devis

```
brouillon → envoyé → accepté
     ↑         |     → refusé
     └─────────┘     → annulé
      rouvrir
```

- **Seul un brouillon se modifie.** Un devis envoyé est figé comme le PDF reçu
  par le client : `PUT /api/devis/:id` répond 409 (`QUOTE_SENT_LOCKED`). Pour
  le corriger, `POST /api/devis/:id/reopen` (« Modifier le devis » dans
  l'éditeur) le repasse en brouillon, garde son numéro et désactive les liens
  déjà envoyés ; le prochain envoi crée un nouveau lien. Toute modification
  d'un brouillon désactive aussi les liens qui existeraient encore.
- **Page publique figée** : chaque lien porte le contenu affiché au client,
  enregistré à l'envoi avec le PDF (`PublicDocumentAccess.snapshot`). La page
  ne lit jamais les lignes en direct. Un lien désactivé répond 410
  (`LINK_REVOKED`).
- **Suppression** : un devis envoyé ou accepté ne se supprime pas (409), seul
  ou en lot. Un brouillon, un devis refusé ou annulé se supprime. La preuve
  d'acceptation ne part jamais en cascade (clé étrangère `RESTRICT`).
- **Acceptation en ligne** : quand le client accepte sur la page publique, le
  prestataire reçoit un e-mail (identité système, adresse du compte) et le
  client une confirmation avec le PDF accepté, à l'adresse qui a reçu le lien
  (sinon celle du dernier envoi réussi, sinon celle de sa fiche). Ces envois
  partent après l'enregistrement de l'acceptation et ne la conditionnent
  jamais ; l'historique du devis dit si la confirmation est partie
  (`backend/src/domain/acceptanceEmails.ts`).
- **Garde-fou en base** : des déclencheurs refusent toute modification du
  contenu et des lignes d'un devis qui n'est plus un brouillon
  (migration `20261215120000_quote_lock_public_snapshot`).
- Code : `backend/src/domain/quoteLifecycle.ts`.
- **Validité : une seule définition** (`quoteValidityDay`,
  `backend/src/domain/validity.ts`), utilisée par la page publique, le PDF,
  les listes (`validUntil` dans l'API), le tableau de bord et l'assistant.
  Dernier jour de validité = date du devis + délai : 7 jours, 1 mois
  calendaire, la date personnalisée, ou le lendemain pour « à réception ». La
  date d'un devis envoyé étant celle de son envoi, la validité court depuis
  l'envoi. Un brouillon n'expire pas (les listes affichent « Non envoyé »).
  Une validité personnalisée déjà dépassée bloque l'envoi.
- Seul un devis en statut **`ACCEPTED`** peut être converti en facture.
- `ACCEPTED`, `REFUSED` et `CANCELLED` sont terminaux : aucune route normale ne
  peut les ramener à un état antérieur.
- Un devis `REFUSED` ou `CANCELLED` ne s'envoie plus (409, `deliverQuoteEmail`) :
  le renvoyer le présenterait au client comme une offre en cours. Pour une
  nouvelle proposition, on le duplique. Un devis accepté peut encore être
  renvoyé (copie demandée par le client).
- Un devis ne peut produire qu'**une seule** facture (contrainte `devisId`
  unique sur `Facture`).
- Toute transition passe par `backend/src/domain/status.ts` et
  `statusCommands.ts`, avec incrément de `version` et `DocumentEvent` dans la
  même transaction.

### Facture : brouillon, émission et suivi

```
brouillon --[POST /api/factures/:id/issue]--> émise
émise --[envoi email distinct]--> envoyée → impayée → payée
  └──[règlement intégral]──────────────────────→ payée
émise / envoyée / impayée / payée --[avoir total]--> annulée
```

- Une création, une conversion ou un autosave produit **toujours `DRAFT`**.
- Modifier le champ `status` ne peut jamais émettre une facture.
- L'émission explicite date la facture du jour, recalcule son échéance et lui
  attribue son numéro, valide le document, réserve l'opération, rend un seul
  PDF, stocke l'artefact et un snapshot versionné, puis pose `issuedAt`. Une échéance personnalisée
  absente ou antérieure au jour d'émission bloque l'émission (422).
- Deux émissions concurrentes ne rendent pas deux PDF : la seconde reçoit un
  conflit temporaire contrôlé ; tout appel après succès réutilise l'artefact.
- Une facture émise n'est plus modifiable par la route de contenu. Les champs de
  suivi ne peuvent être modifiés que par leurs commandes métier dédiées.
- L'envoi email refuse un brouillon et réutilise exclusivement le PDF figé.
- La route générique de statut ne peut ni émettre, ni marquer payé, ni annuler.
- Les commandes comparent la `version` attendue et refusent un dernier-écrivain
  silencieux en cas de concurrence.
- La mise à jour en masse ne couvre que les transitions de suivi autorisées ;
  les règlements restent une commande atomique par facture.

### Règlement intégral — périmètre V1

- OtaBill V1 ne prétend pas gérer acomptes, paiements partiels,
  remboursements ou rapprochement bancaire. L'interface annonce explicitement
  **« règlement intégral reçu »**.
- `POST /api/factures/:id/pay` exige un `Idempotency-Key`, une date, un moyen de
  paiement et accepte une `expectedVersion`.
- Le backend accepte uniquement une facture émise dans un état compatible,
  écrit `PAID`, les métadonnées de règlement et l'événement `PAID` dans une
  transaction sérialisable.
- Rejouer exactement la même commande retourne le même résultat sans second
  événement ; réutiliser la clé pour un autre payload ou tenter un deuxième
  règlement est rejeté avec un conflit.
- Les champs techniques d'idempotence ne sont jamais exposés par l'API.

### Avoirs

- `POST /api/factures/:id/avoir` exige un `Idempotency-Key` stable par
  intention.
- Un avoir ne peut viser qu'une facture émise et porte un montant négatif dans
  la même devise. Il est d'abord réservé en brouillon (sans numéro) puis émis
  par le pipeline légal commun, qui lui attribue son numéro `A-…`.
- La réservation verrouille la facture originale et somme **tous** les avoirs
  déjà réservés dans une transaction sérialisable. Deux commandes concurrentes
  ne peuvent donc jamais dépasser le montant original.
- Le retry de la même intention réutilise le même avoir. Un avoir brouillon
  compte volontairement dans le reliquat : en cas de rendu momentanément en
  panne, le retry reprend cette réservation au lieu de créer un doublon.
- Quand le cumul des avoirs émis atteint exactement le total, la facture
  originale devient `CANCELLED` et un `STATUS_CHANGED` est écrit atomiquement.
  Un éventuel historique de règlement reste conservé.
- Un avoir part avec son propre e-mail (« Avoir A-… », montant sans signe,
  facture d'origine nommée, « n'appelle aucun règlement »), jamais avec le
  texte d'une facture. Le texte vit en miroir dans
  `backend/src/domain/documentEmail.ts` et `src/utils/documentEmail.js` ; l'API
  expose `relatedFactureNumber` sur l'avoir.

### Conversion devis → facture

1. Verifier statut = `accepte`
2. Créer la facture en statut `brouillon` (jamais émise implicitement)
3. Copier toutes les lignes du devis vers la facture, avec unité, code et taux
   de TVA figés
4. Copier la devise contractuelle du devis vers la facture
5. Dater la facture du jour de conversion (`date` et `issueDate`), jamais de la
   date du devis
6. Lier via `devisId` (relation 1:1) ; deux conversions concurrentes du même
   devis ne produisent qu'une facture
7. Endpoint : `POST /api/devis/bulk/convert`

`POST /api/factures` et `PUT /api/factures/:id` appliquent la même règle : un
nouveau lien `devisId` exige un devis `ACCEPTED` (sinon 409).

L'utilisateur doit ensuite déclencher explicitement
`POST /api/factures/:id/issue`, puis l'envoi email s'il le souhaite.

## TVA

### Regime et mention

Le regime TVA vient du profil emetteur (`User.vatRegime`) et du Country Pack
(`backend/src/countries/`). Le backend calcule le bloc `vat` (exonere ou non,
ventilation par taux) ; aucun texte saisi n'influence le calcul.

Mention d'exoneration imprimee sous le total (`documentVatMention`) :

| Situation | Mention |
|---|---|
| TVA facturee (montant TVA > 0) | aucune |
| Franchise, Suisse | « TVA non applicable — prestataire non assujetti (art. 10 LTVA). » |
| Franchise, France | « TVA non applicable, art. 293 B du CGI. » |
| Assujetti avec lignes a 0 % | aucune mention automatique |
| `DocumentSettings.vatMention` personnalise | remplace la mention du pays, uniquement quand la TVA est a 0 |

L'ancien texte par defaut « TVA non applicable, art. 293 B du CGI » enregistre
dans les reglages est traite comme « non personnalise » : il ne masque plus la
mention du pays de l'emetteur. Toggle `showVatMention` pour afficher/masquer la
mention.

## Echeances et paiement

### Echeance calculee (implemente)

- **`dueMode`** : mode d'echeance structure — `RECEPTION`, `NET_15`, `NET_30`,
  `NET_45`, `NET_60`, `CUSTOM`. Defaut : `RECEPTION`.
- **`dueDays`** : delai en jours derive du mode (0 pour « a reception »).
- **`dueDate`** : DateTime matérialisé par le backend, à la fin du jour
  d'échéance en heure suisse :
  - `RECEPTION` → le jour de la facture ; le PDF, la page publique et les
    listes affichent « À réception », et la facture est en retard dès le
    lendemain (elle est donc suivie et relancée comme les autres) ;
  - `NET_N` → date de facture + N jours ;
  - `CUSTOM` → date explicite saisie.
- **Ancrage** : la date de la facture. Pour un brouillon c'est une date de
  travail ; **à l'émission, l'échéance est recalculée depuis le jour
  d'émission**, qui devient la date imprimée. Un brouillon ancien émis
  aujourd'hui a donc son délai complet.
- **Retard** : une facture est en retard à partir du lendemain de son
  échéance, en jours suisses (`backend/src/domain/followUp.ts`,
  `reminderPolicy.ts`).
- Les factures « à réception » émises avant décembre 2026 n'ont pas de date
  d'échéance (elles sont figées) : elles ne passent pas en retard
  automatiquement.
- **Champ `payment`** : texte libre complementaire (modalites, ex. « virement
  bancaire »), independant du calcul d'echeance.
- Logique centralisee : `backend/src/domain/dueTerms.ts` (`resolveDue`), miroir
  frontend `src/utils/dueTerms.js` pour l'apercu.

### Exemples de conditions existantes (seed)

- « Paiement a reception par virement bancaire. »
- « 30% a la commande, solde a la livraison. »
- « Audit a la commande, suivi facture mensuellement. »

## Mentions legales et informations affichees

### Informations emetteur (User)

| Champ | Presence | Affichage PDF |
|---|---|---|
| company | Optionnel | Nom de l'entreprise |
| name | Requis | Nom du contact |
| address | Optionnel | Adresse |
| postalCode, city, country | Optionnels | Ligne adresse |
| siret | Optionnel | Toggle `showSiret` |
| vatNumber | Optionnel | Toggle `showVatNumber` |
| email | Requis (auth) | Toggle `showEmail` |
| phone | Optionnel | Toggle `showPhone` |
| iban, bic, bankName | Optionnels | Toggles `showIban`, `showBic`, separes devis/facture |

### Informations client (Client)

| Champ | Presence | Note |
|---|---|---|
| name | Requis | — |
| type | Optionnel | — |
| contact | Optionnel | — |
| email | Optionnel | — |
| phone | Optionnel | — |
| city | Optionnel | — |
| address / addressLine1 / addressLine2 | Optionnel | Présent au schema. Adresse imprimee (émetteur et débiteur QR-facture). |
| postalCode | Optionnel | Présent au schema. |
| country | Optionnel | Code ISO 3166-1 du pays (« BE »), choisi dans une liste ; débiteur de la QR-facture CH. |
| siret / establishmentNumber | Optionnel | Présent au schema. |
| vatNumber | Optionnel | Présent au schema. |
| registryNumber / legalForm / registrySource… | Optionnel | Auto-remplis via le registre d'entreprises (SIRENE / UID). |

> Une facture exige l'adresse client (rue + ville) : la conformite est validee
> a l'emission (`backend/src/countries/shared.ts`), et l'adresse alimente le
> debiteur de la QR-facture suisse (`backend/src/countries/ch.ts`).
>
> Pays du client (`backend/src/countries/isoCountries.ts`) : la fiche enregistre
> le code ISO du pays. Un pays reçu en toutes lettres (ancienne fiche, Otarie,
> connexion MCP) est converti quand il est reconnu, en français, anglais,
> allemand ou italien ; l'émission lit de la même façon les fiches non encore
> converties, et les documents impriment le nom français (« Belgique »). Un
> pays non reconnu n'est pas effacé : l'émission d'une QR-facture le nomme et
> demande de le choisir dans la liste.

### Champ `unit` sur les lignes

Le champ `unit` est **persiste** sur `DevisLine` et `FactureLine` (code métier
stable : `flat`, `hour`, `day`…), en plus de `LineSuggestion`. L'editeur le
transmet et le backend le stocke par document.

### Mentions configurables (DocumentSettings)

| Champ | Defaut | Usage |
|---|---|---|
| `vatMention` | Mention du Country Pack (voir TVA) | Sous le total, seulement si la TVA est a 0 |
| `approvalMention` | « Bon pour accord » | Case signature (devis, optionnel sur facture) |
| `termsAndConditions` | — | CGV |
| `footerText` | « Document genere avec OtaBill » | Pied de page |
| `mediatorMention` | — | Mediateur de la consommation |

### Mention legale d'un document et libelles de paiement

- Chaque devis et chaque facture porte une mention libre (`legal`), prereglee
  depuis `User.legalMentions` et modifiable dans l'editeur. Elle s'imprime en
  bas de page sous le titre « Mentions ». Le motif d'un avoir y figure aussi.
- Deux lignes ne s'impriment jamais (`documentLegalMention`) : l'ancien texte par
  defaut des editeurs (« TVA non applicable, art. 293 B du CGI. », pose sur tous
  les comptes, suisses compris) et une repetition de la mention TVA deja
  imprimee sous le total. Les editeurs ne proposent plus ce texte par defaut.
- Les libelles du bloc « Conditions de paiement » viennent du Country Pack
  (`paymentLabels`). France : « Escompte », « Pas d'escompte en cas de paiement
  anticipe » (mention exigee par le code de commerce). Suisse : le delai seul.
- A l'ecran comme sur le PDF, le montant d'une ligne est arrondi au centime en
  entiers (arrondi commercial) et le total est la somme des lignes arrondies.

Les anciennes options sans chemin de rendu (`pdfTypography`, notes historiques,
colonnes detaillees, AGA, etc.) ont ete archivees dans
`DocumentSettings.legacySettings` par la migration du lot 2 puis retirees du
contrat actif. Elles restent disponibles pour audit ou rollback mais ne sont
jamais envoyees au service PDF.

### Visibilite RIB par type de document

| Toggle | Defaut | Usage |
|---|---|---|
| `showIbanOnQuotes` | false | Ne pas afficher le RIB sur les devis |
| `showIbanOnInvoices` | true | Afficher le RIB sur les factures |
| `showBicOnQuotes` | false | Idem BIC |
| `showBicOnInvoices` | true | Idem BIC |

## Devise

- La devise d'un compte se deduit de son pays : CHF en Suisse, EUR en France
  (`accountCurrency` dans `backend/src/countries/index.ts`). Un compte neuf est
  cree dans la devise de son pays, et `User.defaultCurrency` ne sert que de
  valeur initiale des nouveaux documents.
- Elle est confirmee une fois : a la premiere connexion, une fenetre demande la
  devise de facturation et `User.currencyConfirmedAt` est pose (aussi quand la
  devise est changee dans les reglages). Rien n'est change sans cette
  confirmation. A la migration, les comptes dont la devise correspondait deja
  a leur pays sont consideres comme confirmes ; les autres (compte suisse reste
  en EUR par l'ancien defaut) sont interroges une fois.
- Chaque `Devis` et `Facture` stocke sa propre `currency` (`CHF`, `EUR`, `USD`, `GBP`).
  Changer la devise du compte ne touche aucun document existant.
- Un brouillon peut changer de devise (champ `currency` facultatif de
  l'enregistrement) : l'editeur le propose quand le brouillon n'est pas dans la
  devise du compte. Aucun montant n'est converti. Une facture issue d'un devis
  garde toujours la devise du devis.
- Une conversion ou un avoir recopie la devise du document source.
- Cote ecrans, un seul repli (`src/utils/currency.js`) : devise du document,
  sinon celle du compte, sinon celle de son pays.
- La devise est incluse dans le snapshot et devient inalterable a l'emission.
- Une QR-facture suisse accepte uniquement CHF ou EUR.
- Tous les montants d'un PDF, y compris le QR, utilisent la meme devise.

## Bornes de saisie

Source unique : `backend/src/domain/limits.ts` (miroir pour les formulaires :
`src/utils/fieldLimits.js`, tenu a jour par un test). Elles s'appliquent a
l'API, aux outils MCP et aux apercus PDF ; une valeur hors borne est refusee
en 400 avec un message qui nomme le champ (« Ligne 2, quantite : 1 000 000 au
maximum. »), jamais par une erreur interne.

- Ligne : quantite 1 000 000 au plus, prix unitaire 10 000 000 au plus, 100
  lignes par document.
- Total TTC d'un document : 20 000 000,00 au plus (la colonne `amountCts` est
  un entier 32 bits). Le controle a lieu avant toute ecriture.
- Textes : nom 200, adresse 200 par ligne, code postal 20, ville 120, objet
  200, libelle de ligne 200, description de ligne 5 000, conditions de paiement
  2 000, mentions legales 5 000, conditions generales 20 000, pied de page 500.
  La liste complete est dans `TEXT_LIMITS`.
- Reglages propres a un document (`pdfSettings`) : memes champs et memes bornes
  que les reglages du compte ; une cle inconnue est retiree, pas enregistree.
- La QR-facture suisse a ses propres longueurs, plus courtes (nom 70, rue 70,
  code postal 16, ville 35) : elles sont controlees a l'emission, voir
  `docs/pdf-spec.md`.

## Memoire des prestations (LineSuggestion)

- Chaque ligne sauvegardee est memorisee dans `LineSuggestion`
- Tracking : nombre d'utilisations, dernier prix, prix min/max/moyen, historique (20 derniers)
- Suggestions reutilisables lors de la creation de nouveaux documents
- Marquage favori / masque possible
