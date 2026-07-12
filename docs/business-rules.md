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
brouillon → envoye → accepte
                   → refuse (implicite, pas de statut explicite dans le code)
```

- Seul un devis en statut **`accepte`** peut etre converti en facture
- Un devis ne peut produire qu'**une seule** facture (contrainte `devisId` unique sur Facture)

### Facture : brouillon, émission et suivi

```
brouillon --[POST /api/factures/:id/issue]--> émise
émise --[envoi email distinct]--> envoyée → payée / en retard / annulée
```

- Une création, une conversion ou un autosave produit **toujours `DRAFT`**.
- Modifier le champ `status` ne peut jamais émettre une facture.
- L'émission explicite valide le document, réserve l'opération, rend un seul PDF,
  stocke l'artefact et un snapshot versionné, puis pose `issuedAt`.
- Deux émissions concurrentes ne rendent pas deux PDF : la seconde reçoit un
  conflit temporaire contrôlé ; tout appel après succès réutilise l'artefact.
- Une facture émise n'est plus modifiable par la route de contenu. Les champs de
  suivi de règlement restent gérés par la route de statut en attendant la
  machine d'état complète du lot 4.
- L'envoi email refuse un brouillon et réutilise exclusivement le PDF figé.
- Mise a jour en masse possible via `/api/factures/bulk/status`

### Conversion devis → facture

1. Verifier statut = `accepte`
2. Créer la facture en statut `brouillon` (jamais émise implicitement)
3. Copier toutes les lignes du devis vers la facture
4. Copier la devise contractuelle du devis vers la facture
5. Lier via `devisId` (relation 1:1)
6. Endpoint : `POST /api/devis/bulk/convert`

L'utilisateur doit ensuite déclencher explicitement
`POST /api/factures/:id/issue`, puis l'envoi email s'il le souhaite.

## TVA

### Regime par defaut

**TVA non applicable, art. 293 B du CGI** — regime de franchise en base de TVA pour les micro-entrepreneurs et petites structures.

### Logique dans le code

- Le texte de mention TVA est configurable dans `DocumentSettings.vatMention`
- Le generateur PDF detecte automatiquement le regime :
  - Si le texte contient « 293 B » ou « non applicable » → TVA = 0, pas de ligne TVA
  - Sinon → TVA = 20 % du total HT
- Toggle `showVatMention` pour afficher/masquer la mention sur le document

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
| `vatMention` | « TVA non applicable, art. 293 B du CGI » | Sous le total |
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

## Memoire des prestations (LineSuggestion)

- Chaque ligne sauvegardee est memorisee dans `LineSuggestion`
- Tracking : nombre d'utilisations, dernier prix, prix min/max/moyen, historique (20 derniers)
- Suggestions reutilisables lors de la creation de nouveaux documents
- Marquage favori / masque possible
