# ADR 001 - Generation PDF 100 % client-side avec jsPDF

**Date** : 2026-06-08
**Statut** : Remplacee le 2026-06-17 par [ADR 002 - PDF rendering strategy](002-pdf-rendering-strategy.md)

> **Archive uniquement.** Cette ADR documente une décision historique et ne
> décrit aucun chemin exécutable. Le rendu serveur WeasyPrint est l'unique
> moteur ; jsPDF, `generatePdf.js` et le thème `epure` ont été supprimés.

## Contexte

Le prototype initial du PDF facture/devis a ete realise en HTML/CSS rendu via **weasyprint** (Python). Cette approche necessitait un serveur Python et un pipeline de rendu cote serveur.

## Decision historique

Migrer vers **jsPDF** (v4.2) + **jspdf-autotable** (v5.0) pour generer les PDF entierement dans le navigateur.

## Raisons de la decision initiale

- **Pas de dependance serveur Python** : le backend etait en Node/Fastify, ajouter weasyprint imposait un service Python separe.
- **Rendu instantane** : preview live avec debounce 400ms, pas de round-trip serveur.
- **Simplicite de deploiement** : tout etait dans le bundle frontend.
- **Offline** : le PDF pouvait etre genere meme sans connexion si les donnees etaient en cache.

## Consequences observees

- **Fonts limitees** : jsPDF n'embarque que 3 familles (Helvetica, Times, Courier). Pas de Geist, pas de custom fonts sans embedding.
- **Pas de CSS** : le rendu est en appels API jsPDF (coordonnees, couleurs RGB, tailles en mm). Le design cible decrit en `docs/pdf-spec.md` doit etre traduit en code imperatif.
- **Taille du code historique** : `src/utils/generatePdf.js` concentrait la logique de mise en page legacy.
- **Maintenance double observée** : les changements PDF divergeaient entre WeasyPrint et jsPDF.

## Alternatives envisagees a l'epoque

| Option | Avantage | Inconvenient |
|---|---|---|
| weasyprint (serveur) | HTML/CSS complet, SVG natif | Serveur Python, latence, complexite deploy |
| Puppeteer/Playwright | HTML/CSS, Chrome headless | Serveur lourd, lent, memoire |
| @react-pdf/renderer | React-like API | API limitee, pas de autotable, communaute plus petite |

## Etat actuel

Le chemin WeasyPrint est l'unique chemin actif. Pour comprendre le runtime,
ignorer cette ADR et suivre exclusivement
[ADR 002](002-pdf-rendering-strategy.md).
