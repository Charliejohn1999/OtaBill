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

### Etat actuel

- **Champ `payment`** : texte libre decrivant les conditions (ex : « Paiement a reception par virement bancaire »)
- **Champ `dueDate`** : DateTime nullable, saisi manuellement
- **Pas de calcul automatique** : le systeme ne calcule pas « a reception → date d'emission » ni « 30 jours → date d'emission + 30j »

### Cible a implementer

- « A reception » → dueDate = date d'emission
- Delai en jours (ex : 30j) → dueDate = date d'emission + N jours
- Affichage dans le PDF : date calculee en clair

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
| address | Optionnel | Affiche dans le bloc client du PDF |
| postalCode | Optionnel | Affiche avec la ville |
| country | Optionnel | Affiche dans le bloc client du PDF |
| siret | Optionnel | Affiche en « N° SIRET : … » |
| vatNumber | Optionnel | Affiche en « N° TVA : … » |

### Champ `unit` sur les lignes

Le champ `unit` existe sur `LineSuggestion` mais est **absent de `DevisLine` et `FactureLine`** dans le schema Prisma. L'editeur le gere en state local. A ajouter au schema si l'unite doit etre persistee par document.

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

## Emails et relances

### Envoi de documents

- Devis et factures peuvent etre envoyes par email au client (`POST /api/devis/:id/send`, `POST /api/factures/:id/send`)
- L'email contient un **lien public de consultation** (`/?doc={token}`) — token aleatoire 24 octets, unique par document
- Les consultations sont tracees : `shareViewCount`, `shareFirstViewedAt`, `shareLastViewedAt` (affiche « Vu N× » dans les listes)
- A l'envoi : `sentAt` est renseigne ; un devis `brouillon` passe `envoye`, une facture non payee passe `envoyee`
- Tous les envois sont traces dans `EmailLog`

### Relances

- **Manuelle** : `POST /api/factures/:id/remind` (facture non payee uniquement)
- **Automatique** (opt-in par utilisateur, `autoRemind`) : balayage toutes les 6 h ;
  premiere relance `remindAfterDays` jours apres l'echeance, puis une relance tous les
  `remindAfterDays` jours, **maximum 3 relances** par facture (`reminderCount`)

### Comptes

- Verification d'email a l'inscription (token 48 h) ; non bloquante pour la connexion
- Reinitialisation de mot de passe par email (token 1 h, usage unique, hashe en base)
- L'envoi d'emails necessite un SMTP configure (`SMTP_HOST`) ; sans SMTP, les fonctionnalites email sont desactivees proprement

## Memoire des prestations (LineSuggestion)

- Chaque ligne sauvegardee est memorisee dans `LineSuggestion`
- Tracking : nombre d'utilisations, dernier prix, prix min/max/moyen, historique (20 derniers)
- Suggestions reutilisables lors de la creation de nouveaux documents
- Marquage favori / masque possible
