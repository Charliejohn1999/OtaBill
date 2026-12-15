# Conventions UI

## Layout principal

```text
┌──────────┬─────────────────────────────────────┐
│ Sidebar  │  Panneau arrondi, fond quadrillé    │
│ (252px)  │  ┌ En-tête (64px) : titre, thème,   │
│ blanche  │  │ action principale + touche C     │
│ hidden   │  └ Contenu, padding 32px            │
│ < md     │                                     │
├──────────┴─────────────────────────────────────┤
│        Mobile bottom nav (< md, fixed, z-30)   │
└────────────────────────────────────────────────┘
```

- Sidebar : logo, recherche (Ctrl K), navigation (À traiter avec son compteur, Devis, Factures, Clients, Suivi financier), vues rapides (factures en retard, devis à facturer, devis en attente), Otarie IA, Réglages, carte du compte ; cachée en mobile
- En-tête : titre de la page (la date sur l'accueil), toggle thème ; bouton d'action seulement sur les pages sans action principale propre (accueil, suivi : « Nouveau devis », touche C hors saisie), jamais en double avec la barre d'une liste
- Contenu : panneau `.shell-panel` (bord arrondi, quadrillage qui s'estompe), `overflow-y-auto`

## Navigation

Le routeur est dans `App.jsx` — c'est un routeur maison base sur `useState('route')`, pas React Router.

Vues : `dashboard`, `clients`, `client`, `devis`, `devis-new`, `devis-edit`, `factures`, `facture-new`, `facture-edit`, `apparence`, `settings`, `assistant`, `login`, `register`.

## Patterns d'ecran

### Listes (Clients, Devis, Factures)

- Toolbar : titre + meta a gauche, bouton action primaire a droite
- Clients : tableau (client, activite, a encaisser, encaisse, derniere activite, menu « … ») avec recherche et tri ; tri par defaut : retards puis montants dus puis activite (`src/utils/clientStats.js`) ; montants jamais additionnes entre devises
- Pays d'un client : liste deroulante (noms francais, pays frequents en tete, `src/data/countries.js`), jamais un texte libre ; la fiche enregistre le code ISO ; un nouveau client prend le pays du compte ; un ancien texte reconnu (« Belgique ») retrouve son pays, un texte non reconnu reste propose avec « Pays non reconnu : choisissez-le dans la liste »
- Fiche client : actions Nouveau devis / Nouvelle facture (editeur pre-rempli avec le client), chiffres Encaisse / A encaisser / En retard / Devis en cours, coordonnees completes, historique avec titres et echeances
- Devis / Factures : tableau avec colonnes triables
- Ligne de liste devis / factures : titre (objet, sinon premiere prestation + nombre d'autres) au-dessus de « client · numero » (`src/utils/documentTitle.js`), puis validite ou echeance, date, montant dans la devise du document, statut ; meme titre sur les cartes du suivi financier
- Colonne validite / echeance (`src/utils/documentDeadline.js`) : ce qui appelle une action (« Expire dans 3 jours », « A facturer », « Facture F-… », « En retard de 5 jours », « Payee le … ») ; tons warning / danger / success du DS
- Dates des listes au format unique « 1 oct. 2026 »
- E-mail non remis (dernier envoi rejete par la messagerie du client, champ `deliveryIssue`) : repere « Non remis » en tete de la ligne « client · numero » (petit carre rouge, libelle en encre), prochaine etape « Renvoyer » et entree « Corriger l'adresse et renvoyer » dans le menu « … » ; le document s'ouvre sur l'envoi, champ Destinataire actif, texte de premier envoi (pas de relance) et bascule « Enregistrer cette adresse sur la fiche du client » des que l'adresse saisie differe ; l'editeur porte le meme avis en tete (`src/utils/deliveryIssue.js`)
- Toute la ligne ouvre le document (le titre est le bouton clavier) ; case, statut et menu ne declenchent pas l'ouverture
- Actions secondaires dans un menu « … » (`RowActionsMenu`) : Dupliquer, Telecharger le PDF, Supprimer en dernier et en rouge
- Onglets de statut : chaque onglet charge ses pages cote serveur (`/page?status=`), fusionnees dans la liste globale ; « En retard » suit la meme definition que le tableau de bord (`backend/src/domain/followUp.ts`), « Emise » et « Envoyee » excluent les factures en retard
- Vue « Tous » groupée par statut, du plus urgent au moins urgent (factures : En retard, À encaisser, Brouillons, Payées ; devis : À facturer, En attente de réponse, Brouillons, Refusés) ; chaque groupe se replie et affiche le total de ses documents affichés, par devise
- Colonne « Prochaine étape » : un bouton neutre par ligne lance l'action suivante (Relancer, Encaisser ouvre la saisie du paiement, Facturer, Terminer)
- Clavier : flèches ou J/K pour parcourir, Entrée pour ouvrir, A pour la prochaine étape, X pour cocher, C pour créer
- Actions en masse : `BulkActionBar` en bas de l'ecran
- Recherche globale : `SearchPanel` (Cmd+K / Ctrl+K), overlay z-90

### Editeurs (DevisEditor, FactureEditor)

- `EditorShared.jsx` mutualise la logique commune
- Onglets : Document, Articles, Paiement, Apparence
- Lignes dynamiques : ajout, suppression, duplication, reordonnancement (drag-and-drop)
- Ligne de prestation compacte (`ArticleCard`) : titre pleine largeur avec le total et les actions, puis quantite, unite, prix (et TVA) sur une rangee, description dessous qui s'agrandit avec le texte ; sous 480 px de large (container query), les champs passent en grille avec etiquettes au-dessus
- Saisie rapide d'une ligne : en tapant le titre, les prestations déjà facturées sont proposées (Entrée reprend titre, unité, prix, description) ; Entrée passe au champ suivant puis crée la ligne suivante
- Étapes du document dans la barre (devis : Rédaction, Envoi, Accord du client, Facturation ; facture : Rédaction, Émission, Envoi, Encaissement), lues sur le statut, à partir de 1180 px
- Selection client avec autocomplete (`ServicePicker`)
- Preview PDF live a droite via `DocPreview` + `PdfCanvasPreview`
- Le preview PDF appelle le backend (`renderPreviewBlob`) ; il ne rend pas le PDF dans le navigateur
- Le preview est affiche des la creation, sans client ni ligne : le gabarit PDF invite a ajouter des elements
- Auto-save : timestamp affiche (« Sauvegarde il y a 30s »)
- Brouillon dans une autre devise que celle du compte : bandeau « Brouillon en EUR » avec « Passer en CHF », puis « Revenir a EUR » (`DraftCurrencyNotice`) ; jamais sur une facture issue d'un devis ni sur un document fige
- Bouton telecharger PDF + plein ecran
- Barre de l'editeur : statut en badge (lu, jamais choisi : il decoule des actions), une seule action principale, « Enregistrer » secondaire (l'enregistrement est automatique), le reste dans le menu « … » (Dupliquer, Marquer accepte / refuse, Supprimer en dernier et en rouge) ; boutons a icone seule sur mobile avec un nom accessible (`Btn label`)
- Devis : action principale Envoyer, puis Relancer une fois envoye. « Marquer accepte » (accord hors ligne) et « Marquer refuse » passent par une confirmation. Accepte, refuse ou annule : formulaire en lecture seule (`EditorFieldset`), bandeau d'etat, action principale « Creer la facture » ou « Voir la facture » ; les pieces jointes restent modifiables (preuve de signature)
- Facture : « Emettre » ouvre une confirmation qui explique ce que fige l'emission, avec « Emettre seulement » ou « Emettre et envoyer » ; emise : Envoyer, puis Relancer (email de relance pre-rempli) et « Marquer payee » ; l'echeance est dans Informations generales, la date au format « 1 oct. 2026 »
 ouvre un editeur pre-rempli (client, lignes, conditions, mentions, objet, apparence) ; rien n'est cree avant Enregistrer ; numero, dates, statut, paiement, pieces jointes et lien devis ne sont jamais repris ; un avoir ne se duplique pas

### Tableau de bord et suivi financier

- Chiffres serveur (`/api/dashboard/summary`) sur tout le compte, jamais sur les seuls documents charges ; le suivi financier affiche les memes totaux que le tableau de bord
- Accueil « À traiter » (`Dashboard.jsx`, `src/styles/home.css`) : salutation et orbe Otarie IA (dégradé vert qui tourne lentement, lueur continue en sombre, immobile si `prefers-reduced-motion`), trois chiffres (à encaisser avec la part en retard, chiffre d'affaires encaissé, devis en attente), puis la liste groupée par statut avec une pastille de groupe : Non remis (devis et factures dont le dernier e-mail a été rejeté, action « Renvoyer », touche E), En retard (factures, les plus anciennes d'abord), À facturer (devis acceptés sans facture), Sans réponse (devis envoyés qui expirent sous 7 jours ou ont expiré) ; 3 lignes par groupe, « Tout voir » ouvre la liste filtrée
- Chaque ligne commence par le logo du client (`ClientLogo` : vrai logo si disponible, sinon tuile à son initiale d'une teinte stable tirée de son nom, `src/data/clientColors.js`) et porte son action en bouton neutre avec sa touche (E renvoyer, R relancer, F facturer, O ouvrir) ; flèches ou J/K pour parcourir, Entrée pour ouvrir ; à partir de 1440 px, un volet à droite détaille la ligne sélectionnée et dit ce que l'action va faire
- « Activité récente » : cinq derniers mouvements, statut en petit carré de couleur et libellé
- Plus de graphique ni de pipeline sur l'accueil : ils vivent dans le suivi financier
- Suivi financier : devis (brouillons, envoyes, acceptes) et factures (brouillons, a encaisser, en retard, payees) ; une colonne montre les documents charges et « N de plus · afficher la suite » quand le serveur en compte davantage (la suite se charge dans la colonne, page par page ; « voir la liste » seulement s'il n'y a plus rien a charger) ; chaque carte porte sa prochaine etape en un clic (Terminer, Relancer, Facturer, Encaisser) ; glisser-deposer limite aux transitions acceptees par le serveur (accepter, facturer, encaisser)

### Otarie IA

- Acces : bouton Otarie IA de la barre laterale (en-tete sur mobile), orbe Otarie de l'accueil, « Preparer avec Otarie » dans la barre de la liste des devis
- Page assistant sans brouillon : trois etapes (decrire, brouillon propose sans rien creer, validation dans l'editeur) sous le compositeur

### Settings (Apparence, Settings)

- Reglages : trois colonnes sur grand ecran (Entreprise, Facturation, Communication), une seule sur mobile ; en-tete et bouton Enregistrer collants
- Devise de facturation : confirmee une fois a la premiere connexion (`CurrencyConfirmModal`, choix segmente, devise du pays proposee d'abord sauf si le compte facture deja dans une autre) ; « Plus tard » la repousse a la prochaine ouverture ; ensuite modifiable dans les reglages
- Un champ vide n'empeche jamais d'enregistrer : un bandeau liste les informations requises pour emettre (pastilles cliquables vers le champ) ; seules les valeurs mal formees bloquent, avec un message qui nomme le champ
- Apparence : sections visibles d'un coup (Couleur, Logo, Elements visuels, Sections visibles), apercu PDF reel a cote, sans onglets
- Toggles switch pour chaque option visible et supportee
- Picker couleur pour accent
- Reset aux valeurs par defaut

## Etats d'interface

### Loading
- Global : `AppLoader`, symbole de la marque et barre fine, sans orbe
- Pas de spinner generique

### Empty state
- Texte amical et constructif : « Pas encore de devis — demandez a Otarie d'en creer un. »
- Jamais de blame. Toujours un call-to-action.

### Erreur
- `Toast` avec tone `danger` si le message commence par « Erreur »
- Dire ce qui s'est passe + prochaine etape possible

## Formulaires

- **Pas de librairie de formulaire** (pas React Hook Form, pas Formik)
- Inputs controles avec `useState`
- Validation manuelle dans le handler `save()`
- Composants : `Input`, `Textarea`, `Select`, `Switch`, `Checkbox` du DS
- Layout : grille responsive, 2 colonnes sur desktop

## Modales

- Basees sur `Dialog` du DS (Radix UI sous le capot)
- Pattern : `DialogShell` wrapper avec header (titre + close), body, footer
- Fermeture au clic overlay via `onClose`
- Animations : `otb-dialog-fade` + `otb-dialog-pop`
- Z-index : 80 pour modales, 90 pour search panel

## State management

- **Pas de librairie** (pas Redux, Zustand, Jotai)
- Suivi financier : quand le compte a des documents dans plusieurs devises, un sélecteur segmenté « Devise » (`FinancialCurrencyView`, `src/styles/currency-switch.css`) choisit celle des indicateurs, jamais un `<select>` natif ; par défaut la devise du compte si elle a des documents, sinon la plus utilisée. Une seule devise : pas de sélecteur
- Listes entre 1024 et 1439 px : le tableau reste un tableau, la colonne Date puis la colonne Statut se retirent (`src/styles/p1-lists.css`)
- State global dans `App.jsx` via `useState` : user, route, clients, devis, factures, documentSettings, dark
- Callbacks passes en props : `onAdd`, `onUpdate`, `onDelete`, `onSave`
- `usePersistedState` pour la persistence localStorage non sensible
- API via `src/utils/api.js` (fetch wrapper + credentials cookie)

## Composants du Design System

Proviennent de `OtaBill Design System/components/` :

| Groupe | Composants |
|---|---|
| Forms | Button, IconButton, Input, Textarea, Select, Switch, Checkbox |
| Display | Card, StatCard, Badge, Avatar, Tag |
| Navigation | Tabs |
| Feedback | Dialog, Toast, Tooltip, ProgressBar |
| Otarie | OtarieMascot (mascotte), OtarieOrb (orbe IA), AiPromptBar (compositeur IA) |

## Regles de style

- **Sentence case** partout : boutons, titres, menus, en-tetes de tableau
- **Pas d'emoji** — personnalite via mascotte, couleurs, motion
- **Verbes d'action** specifiques : Creer, Envoyer, Dupliquer, Marquer comme paye, Demander a Otarie. Eviter Soumettre / OK / Gerer.
- **Montants** : formates avec symbole et groupement (`48 250,00 EUR`), en mono tabulaire
- **Dates** : format humain (`12 mars 2025`)
- **IDs** : en mono (`D-2025-0143`)
- **Bouton** : 1-3 mots. **Toast** : 2-4 mots titre. **Helper text** : une ligne max.

## Responsive

- Mobile : sidebar cachee, bottom nav, padding 24px
- Desktop (>= md) : sidebar 252px, pas de bottom nav, padding 32px
- Breakpoint principal : `md` (768px, Tailwind default)
