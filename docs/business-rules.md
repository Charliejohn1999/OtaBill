# Regles metier

## Numerotation des documents

### Format

- **Devis** : `D-{ANNEE}-{NNNN}` — ex : `D-2026-0001`
- **Facture** : `F-{ANNEE}-{NNNN}` — ex : `F-2026-0042`

### Regles

- Sequence auto-incrementee par utilisateur et par annee
- Padding sur 4 chiffres (0001 → 9999)
- Contrainte d'unicite : `(userId, number)` en base
- En cas de collision concurrente : retry automatique (max 3 tentatives)
- Code : `backend/src/utils/documentNumbers.ts`

## Statuts et workflow

### Devis

```
brouillon → envoye → accepte
                   → refuse (implicite, pas de statut explicite dans le code)
```

- Seul un devis en statut **`accepte`** peut etre converti en facture
- Un devis ne peut produire qu'**une seule** facture (contrainte `devisId` unique sur Facture)

### Facture

```
brouillon → envoyee → payee
                    → impaye (retard si dueDate < aujourd'hui)
```

- Le statut `impaye` est deduit : facture envoyee dont `dueDate` est depassee
- La mise a jour du statut peut inclure `paidAt`, `paymentMethod`, `dueDate`
- Mise a jour en masse possible via `/api/factures/bulk/status`

### Conversion devis → facture

1. Verifier statut = `accepte`
2. Creer Facture en statut `brouillon`
3. Copier toutes les lignes du devis vers la facture
4. Lier via `devisId` (relation 1:1)
5. Endpoint : `POST /api/devis/bulk/convert`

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
| `headerNotes` | — | Notes en haut du document |
| `footerNotes` | — | Notes en bas |
| `footerText` | « Document genere avec OtaBill » | Pied de page |
| `mediatorMention` | — | Mediateur de la consommation |
| `agaMention` | — | Mention AGA |

### Visibilite RIB par type de document

| Toggle | Defaut | Usage |
|---|---|---|
| `showIbanOnQuotes` | false | Ne pas afficher le RIB sur les devis |
| `showIbanOnInvoices` | true | Afficher le RIB sur les factures |
| `showBicOnQuotes` | false | Idem BIC |
| `showBicOnInvoices` | true | Idem BIC |

## Devise

- Devise par defaut : **EUR** (champ `defaultCurrency` sur User)
- Formatage : `Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" })`
- Affichage : `48 250,00 EUR`

## Memoire des prestations (LineSuggestion)

- Chaque ligne sauvegardee est memorisee dans `LineSuggestion`
- Tracking : nombre d'utilisations, dernier prix, prix min/max/moyen, historique (20 derniers)
- Suggestions reutilisables lors de la creation de nouveaux documents
- Marquage favori / masque possible
