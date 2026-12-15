# Regles metier

## Numerotation des documents

### Format

- **Devis** : `D-{ANNEE}-{NNNN}` — ex : `D-2026-0001`
- **Facture** : `F-{ANNEE}-{NNNN}` — ex : `F-2026-0042`

### Regles

- Séquence atomique par utilisateur, type et année via `DocumentCounter`
- Padding sur 4 chiffres (0001 → 9999)
- Contrainte d'unicite : `(userId, number)` en base
- Réservation du compteur et création du document dans la même transaction
- Amorçage sûr depuis le plus grand numéro historique ; cinq retries défensifs
  restent présents pour une collision externe au compteur
- Code : `backend/src/utils/documentNumbers.ts`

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
- **Garde-fou en base** : des déclencheurs refusent toute modification du
  contenu et des lignes d'un devis qui n'est plus un brouillon
  (migration `20261215120000_quote_lock_public_snapshot`).
- Code : `backend/src/domain/quoteLifecycle.ts`.
- Seul un devis en statut **`ACCEPTED`** peut être converti en facture.
- `ACCEPTED`, `REFUSED` et `CANCELLED` sont terminaux : aucune route normale ne
  peut les ramener à un état antérieur.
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
- L'émission explicite valide le document, réserve l'opération, rend un seul PDF,
  stocke l'artefact et un snapshot versionné, puis pose `issuedAt`.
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
  la même devise. Il est d'abord réservé en brouillon puis émis par le pipeline
  légal commun.
- La réservation verrouille la facture originale et somme **tous** les avoirs
  déjà réservés dans une transaction sérialisable. Deux commandes concurrentes
  ne peuvent donc jamais dépasser le montant original.
- Le retry de la même intention réutilise le même avoir. Un avoir brouillon
  compte volontairement dans le reliquat : en cas de rendu momentanément en
  panne, le retry reprend cette réservation au lieu de créer un doublon.
- Quand le cumul des avoirs émis atteint exactement le total, la facture
  originale devient `CANCELLED` et un `STATUS_CHANGED` est écrit atomiquement.
  Un éventuel historique de règlement reste conservé.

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
- **`dueDate`** : DateTime materialise, derive par le backend :
  - `RECEPTION` → pas de date, le PDF affiche « À réception » ;
  - `NET_N` → `dueDate` = date de facture + N jours ;
  - `CUSTOM` → date explicite saisie.
- **Ancrage** : la date de facture = `createdAt` (aussi la « Date d'émission »
  imprimee). L'echeance n'est **pas** re-ancree sur `issuedAt` a l'emission,
  pour rester coherente avec la date affichee et le PDF fige.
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
| country | Optionnel | Présent au schema (débiteur QR-facture CH). |
| siret / establishmentNumber | Optionnel | Présent au schema. |
| vatNumber | Optionnel | Présent au schema. |
| registryNumber / legalForm / registrySource… | Optionnel | Auto-remplis via le registre d'entreprises (SIRENE / UID). |

> Une facture exige l'adresse client (rue + ville) : la conformite est validee
> a l'emission (`backend/src/countries/shared.ts`), et l'adresse alimente le
> debiteur de la QR-facture suisse (`backend/src/countries/ch.ts`).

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

- `User.defaultCurrency` sert uniquement de valeur initiale.
- Chaque `Devis` et `Facture` stocke sa propre `currency` (`CHF`, `EUR`, `USD`, `GBP`).
- Une conversion ou un avoir recopie la devise du document source.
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
