# Design system P0 foundations

Ce document liste le périmètre migré pour la première étape d'intégration du design system OtaBill.

## Périmètre

P0 couvre uniquement les fondations transverses :

- Topbar
- Toast global
- Loader global
- Dialog
- Modales existantes

Les pages métier ne sont pas migrées dans cette étape :

- Clients
- Devis
- Factures
- DevisEditor
- FactureEditor

## Composants design system utilisés

| Surface | Ancien composant | Composant DS | Notes |
| --- | --- | --- | --- |
| Topbar | `IconBtn` + styles inline | `IconButton` + tokens DS | Conserve titre, sous-titre, recherche, notifications et theme toggle. |
| Loader global | Texte simple `Chargement...` | `OtarieOrb`, `ProgressBar` | Charge l'identité Otarie sans modifier la logique de bootstrap. |
| Toast global | Bloc custom fixe | `Toast` | Tone `danger` si le message commence par `Erreur`, sinon `success`. |
| Confirmation | Overlay custom + `Btn` | `Dialog`, `Button` | Même contrat `onConfirm` / `onCancel`. |
| Client modal | Overlay custom + `InputField` | `Dialog`, `Input`, `Button` | Même payload de sauvegarde, grille responsive. |
| Payment modal | Overlay custom + input/select natifs | `Dialog`, `Input`, `Select`, `Button` | Même payload `{ paidAt, paymentMethod }`. |
| PDF preview modal | Overlay custom | `Dialog`, `Button` | Iframe PDF et téléchargement inchangés. |

## Risques surveillés

- Les pages métier utilisent encore les anciens tokens `--text`, `--muted`, `--accent`, `--surface2`.
- Les modales migrées sont appelées depuis les pages métier non migrées : le contrat de props doit rester strictement compatible.
- Le `Dialog` DS ferme au clic overlay via `onClose`, comme les modales précédentes.
- Le loader global doit garder les anciens tokens disponibles tant que les pages métier ne sont pas migrées.
