# Design System — Tokens et fondations

Ce fichier documente les tokens de design utilises dans l'UI produit. Le PDF a ses propres tokens, documentes dans `docs/pdf-spec.md`.

Le Design System vit dans `OtaBill Design System/` et ses tokens CSS dans `OtaBill Design System/tokens/`.

## Palette UI — brand teal

Couleur primaire produit : **teal `#0E9C8A`** (calme, ocean, clin d'oeil a Otarie).

### Primitives teal

| Token | Valeur | Usage |
|---|---|---|
| `--teal-50` | `#ECFAF6` | Fond subtil brand |
| `--teal-100` | `#D2F2EB` | Fond subtil 2 |
| `--teal-200` | `#A6E7DA` | Bordure brand |
| `--teal-300` | `#6BD6C2` | — |
| `--teal-400` | `#2DBBA4` | — |
| `--teal-500` | `#0E9C8A` | **Brand primary** |
| `--teal-600` | `#0B8377` | Hover |
| `--teal-700` | `#0A6A61` | Active / texte brand |
| `--teal-800` | `#0A554E` | — |
| `--teal-900` | `#093E39` | — |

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
- **PDF** : Helvetica / Arial (voir `docs/pdf-spec.md`) — jsPDF ne supporte que les fonts standard

| Style | Taille | Poids | Usage |
|---|---|---|---|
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
- Mascotte : respiration lente (scale 1→1.045), jamais de wiggle
- Respecter `prefers-reduced-motion`

## PDF — Theme epure (tokens)

Tokens specifiques au theme PDF `epure`. Ne pas coder en dur : utiliser ces noms semantiques.

| Role | Token | Valeur | RGB |
|---|---|---|---|
| Marine (titres, en-tete tableau, noms, montants) | `--ep-navy` | `#15233F` | `21, 35, 63` |
| Bleu accent (numero, barre TTC, titres section) | `--ep-blue` | `#2563EB` | `37, 99, 235` |
| Encre (texte courant) | `--ep-ink` | `#1F2937` | `31, 41, 55` |
| Texte doux (adresses, SIRET/TVA) | `--ep-soft` | `#6B7280` | `107, 114, 128` |
| Filets (separateurs tableau) | `--ep-hair` | `#ECEFF4` | `236, 239, 244` |
| Fond lignes de totaux | `--ep-grey` | `#F5F7FA` | `245, 247, 250` |
| Sous-mention italique | `--ep-sub` | `#9AA3B2` | `154, 163, 178` |
| Lignes de signature | `--ep-sig` | `#D6DBE4` | `214, 219, 228` |

Police : **Manrope** (embarquee dans le PDF via base64, Regular 400 + ExtraBold 800).

Spec complete : `docs/theme-epure-spec.md`

## Dark mode

Active via la classe `.dark` ou l'attribut `[data-theme="dark"]`. Les overrides sont definis dans `OtaBill Design System/tokens/colors.css` en bas du fichier. Le toggle est dans la Topbar.

## Coexistence avec les anciens tokens

Les pages metier non encore migrees (P1+) utilisent encore les tokens de `src/data/theme.js` :
- `--accent` = `#5B57E0` (violet, legacy)
- `--bg`, `--surface`, `--text`, `--muted`, etc.

Ces tokens doivent rester disponibles tant que la migration P1 n'est pas terminee. Les nouveaux composants doivent utiliser les tokens semantiques du DS (voir aliases ci-dessus).
