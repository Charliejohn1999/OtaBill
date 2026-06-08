# ADR 001 — Generation PDF 100 % client-side avec jsPDF

**Date** : 2026-06-08
**Statut** : Accepte

## Contexte

Le prototype initial du PDF facture/devis a ete realise en HTML/CSS rendu via **weasyprint** (Python). Cette approche necessitait un serveur Python et un pipeline de rendu cote serveur.

## Decision

Migrer vers **jsPDF** (v4.2) + **jspdf-autotable** (v5.0) pour generer les PDF entierement dans le navigateur.

## Raisons

- **Pas de dependance serveur Python** : le backend est en Node/Fastify, ajouter weasyprint imposerait un service Python separe
- **Rendu instantane** : preview live avec debounce 400ms, pas de round-trip serveur
- **Simplicite de deploiement** : tout est dans le bundle frontend
- **Offline** : le PDF peut etre genere meme sans connexion (si les donnees sont en cache)

## Consequences

- **Fonts limitees** : jsPDF n'embarque que 3 familles (Helvetica, Times, Courier). Pas de Geist, pas de custom fonts sans embedding
- **Pas de CSS** : le rendu est en appels API jsPDF (coordonnees, couleurs RGB, tailles en mm). Le design cible decrit en `docs/pdf-spec.md` doit etre traduit en code imperatif
- **Taille du code** : `src/utils/generatePdf.js` fait 876 lignes et concentre toute la logique de mise en page
- **Motifs decoratifs** : les formes SVG complexes doivent etre recrees avec les primitives jsPDF (circle, rect, line) — pas de rendu SVG natif

## Alternatives envisagees

| Option | Avantage | Inconvenient |
|---|---|---|
| weasyprint (serveur) | HTML/CSS complet, SVG natif | Serveur Python, latence, complexite deploy |
| Puppeteer/Playwright | HTML/CSS, Chrome headless | Serveur lourd, lent, memoire |
| @react-pdf/renderer | React-like API | API limitee, pas de autotable, communaute plus petite |
