# Design System — Tokens et fondations

Ce fichier documente les tokens de design utilises dans l'UI produit. Le PDF a ses propres tokens, documentes dans `docs/pdf-spec.md`.

Le Design System vit dans `OtaBill Design System/` et ses tokens CSS dans `OtaBill Design System/tokens/`.

## Palette UI — direction « File » (déc. 2026)

L'application connectée n'utilise plus le teal ni le violet Aurora. Les valeurs sont posées dans `src/index.css` (bloc « Jetons File »), par-dessus les primitives du Design System.

| Rôle | Jeton | Clair | Usage |
|---|---|---|---|
| Encre | `--text-strong`, `--ink` | `#0E1F3D` | Titres, texte fort, sélection de navigation |
| Action principale | `--brand` | `#0E7C5A` (vert sapin ; `#17A374` en sombre) | Un seul bouton vert par écran |
| Sélection | `--selected`, `--brand-subtle` | `#FFF6DB` | Ligne sélectionnée, compteur « À traiter » (`--ball` `#FFB800`) |
| Panneau | `--panel-bg`, `--grid-line` | `#FBFCFE`, `#EAF0F6` | Fond quadrillé du panneau de contenu (`.shell-panel`) |
| Pastilles | `--pill-{red,green,yellow,blue,gray}-{bg,fg}` | tons doux | Groupes de statut et actions de ligne (`.pill--late/ok/wait/info`) |
| Salutation | `--hello-grad` | vert sapin vers vert tendre | Deuxième ligne de la salutation de l'accueil uniquement |

Règles : le vert sapin est l'action principale et la couleur de la marque (logo, favicon, landing, connexion) ; le rouge ne sert plus qu'à l'état « en retard » et aux actions destructrices. Un statut se lit par un petit carré de 8 px aux coins à peine arrondis suivi d'un libellé en encre (`src/styles/status.css`), jamais par une pastille à fond coloré ; les boutons de prochaine étape sont neutres, à filet fin. Le mode sombre est neutre (graphite `#101011`, cartes `#171718`), sans bleu ; pas de dégradé décoratif ailleurs que sur la salutation et l'orbe Otarie.

Les primitives teal ci-dessous restent dans le Design System mais ne sont plus branchées sur `--brand`.

### Primitives teal (historique)

| Token | Valeur | Usage |
|---|---|---|
| `--teal-500` | `#0E9C8A` | Ancienne couleur primaire |

### Neutrals (cool slate)

| Token | Valeur | Usage |
|---|---|---|
| `--gray-0` | `#FFFFFF` | Blanc pur |
| `--gray-50` | `#F6F8FA` | Fond subtil |
| `--gray-100` | `#EEF1F4` | Bordure subtile, surface sunken |
| `--gray-150` | `#E5E9ED` | Bordure par defaut |
| `--gray-200` | `#DCE1E7` | Bordure forte |
| `--gray-300` | `#C3CAD2` | — |
| `--gray-400` | `#9AA3AE` | Texte subtle |
| `--gray-500` | `#6B7480` | Texte muted |
| `--gray-600` | `#4E5762` | — |
| `--gray-700` | `#3A424C` | — |
| `--gray-800` | `#272D35` | Texte body |
| `--gray-900` | `#181C22` | Texte strong |
| `--gray-950` | `#0E1116` | — |

### Otarie IA — accent sunset (reserve exclusivement a l'IA)

| Token | Valeur | Usage |
|---|---|---|
| `--coral-400` | `#FF9E6B` | Debut du gradient IA |
| `--pink-500` | `#FF5470` | Fin du gradient IA |
| `--ai-grad` | `coral → pink 135deg` | Orbe, boutons IA, generation |
| `--ai-fg` | `--pink-600` (`#ED3F63`) | Texte IA |

Ne jamais utiliser le gradient IA comme decoration generique.

### Otarie brand character — ocean blues (mascotte et logo uniquement)

| Token | Valeur | Usage |
|---|---|---|
| `--ota-navy-700` | `#173461` | Marine brand |
| `--ota-electric` | `#2E6BFF` | Bleu electrique |
| `--ota-sky` | `#39A9FF` | Bleu ciel |

Ces tokens (`--ota-*`) sont reserves a la mascotte, au logo et aux loaders. Teal = UI produit ; ocean blue = identite Otarie.

### Semantiques status

| Token | Valeur | Usage |
|---|---|---|
| `--success` / `--success-fg` / `--success-subtle` | `#1FA463` / `#0F6B40` / `#D6F3E4` | Succes, paye |
| `--warning` / `--warning-fg` / `--warning-subtle` | `#F0A413` / `#9C6206` / `#FCEFC7` | Attention, en retard |
| `--danger` / `--danger-fg` / `--danger-subtle` | `#E5484D` / `#A31E2A` / `#FBE0DF` | Erreur, impaye |
| `--info` / `--info-fg` / `--info-subtle` | `#2563EB` / `#1D4FCB` / `#DCE8FE` | Information |

## Aliases semantiques — toujours utiliser ceux-ci

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--brand` | `#0E9C8A` | `#20C7AC` | Actions primaires, nav active, selection |
| `--brand-hover` | `#0B8377` | `#38D3BA` | Hover actions primaires |
| `--brand-active` | `#0A6A61` | `#14A78F` | Press actions primaires |
| `--brand-subtle` | `#ECFAF6` | `rgba(31,194,168,0.14)` | Fond subtil brand |
| `--bg-app` | `#F7F9FB` | `#0B0E12` | Canvas page |
| `--surface` | `#FFFFFF` | `#14191F` | Carte / panneau |
| `--surface-raised` | `#FFFFFF` | `#181E25` | Surface sureleve |
| `--text-strong` | `#181C22` | `#F3F6F9` | Titres |
| `--text-body` | `#272D35` | `#DBE1E8` | Corps de texte |
| `--text-muted` | `#6B7480` | `#8A93A0` | Secondaire |
| `--text-subtle` | `#9AA3AE` | `#626C78` | Tertiaire |
| `--border` | `#E5E9ED` | `#262D36` | Bordure par defaut |
| `--ring` | `rgba(14,156,138,0.35)` | `rgba(32,199,172,0.45)` | Focus ring |

## Typographie

- **UI** : Geist (sans-serif), Geist Mono (montants, IDs, code)
- **PDF** : Lato embarquee dans `pdf-service/templates/fonts/`, rendue par WeasyPrint (voir `docs/pdf-spec.md`)

| Style | Taille | Poids | Usage |
|---|---|---|
| Display | 36px | 600 | — |
| H1 | 28px | 600 | Titre de page |
| H2 | 22px | 600 | Section |
| H3 | 18px | 600 | Sous-section |
| Body | 14-15px | 400 | Texte courant |
| Caption | 12px | 400 | Etiquettes, meta |
| Metric | 32px mono | 600 | KPIs dashboard |

Numeraux toujours en tabular. Tracking serre sur les grandes tailles.

## Espacement

Grille de base : **4px** (`--space-*`).

| Token | Valeur |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |

## Rayons de coin

| Token | Valeur | Usage |
|---|---|---|
| `--radius-sm` | 6px | Petits elements |
| `--radius-md` | 8px | Controles (boutons, inputs) |
| `--radius-lg` | 12px | Cartes, panneaux |
| `--radius-xl` | 16px | Modales |
| `--radius-pill` | 9999px | Chips, tags, avatars, toggles |

## Ombres

Douces, multi-couches, low-contrast. 5 niveaux xs → xl.

| Niveau | Usage |
|---|---|
| xs | Elements discrets |
| sm | Cartes |
| md-lg | Menus, popovers |
| xl | Modales |

## Motion

Calme et confiant. Entrees ease-out (`cubic-bezier(0.22,1,0.36,1)`), 120–320ms.

- Pas de bounce, pas de spring sur l'UI
- Hover : shift de fond/contraste subtil ; cartes lift 2px
- Press : nudge 0.5px vers le bas (boutons)
- Mascotte : respiration lente (scale 1→1.045), jamais de wiggle ; dans l'application, uniquement pendant une activité d'Otarie ou au survol, jamais en boucle au repos (cout de rendu, voir `docs/performance-and-concurrency.md`)
- Respecter `prefers-reduced-motion`

## PDF

Les tokens PDF actifs sont documentes dans `docs/pdf-spec.md`. Le theme produit actif est `default`, rendu par le backend et `pdf-service/`; les anciens tokens `epure` ne sont plus une surface maintenue.

## Dark mode

Active via la classe `.dark` ou l'attribut `[data-theme="dark"]`. Les overrides sont definis dans `OtaBill Design System/tokens/colors.css` en bas du fichier. Le sombre est le theme par defaut pour tout le monde ; le bouton de la Topbar permet de passer en clair, choix garde dans `localStorage` (`otabill_theme` = `light`).

## Coexistence avec les anciens tokens

Les anciens noms (`--accent`, `--bg`, `--surface`, `--text`, `--muted`…) restent disponibles par un pont dans `src/index.css`. `--accent` vaut désormais l'encre (plus de violet) ; `--accent-grad` vaut le rouge de l'action principale. Les nouveaux composants utilisent les jetons sémantiques ci-dessus.
