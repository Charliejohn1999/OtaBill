# ADR 002 - PDF rendering strategy

**Date**: 2026-06-17 (mis a jour 2026-07-09)
**Status**: Accepted - transition terminee
**Supersedes**: [ADR 001 - Generation PDF 100 % client-side avec jsPDF](001-jspdf-client-side.md)

## Context

OtaBill avait deux moteurs PDF :

- `pdf-service/` rendait le template HTML/CSS/Jinja avec WeasyPrint pour le theme `default` et certains apercus serveur.
- `src/utils/generatePdf.js` rendait un ancien modele dans le navigateur avec jsPDF, principalement pour le theme `epure`.

Ce partage rendait les evolutions fragiles : mapping des donnees, options d'apparence, TVA, QR suisse, unites et dates pouvaient diverger entre live preview et PDF final.

## Decision

OtaBill utilise desormais un seul chemin de rendu actif :

- le frontend appelle `src/utils/pdfRender.js` / `src/utils/serverPdf.js` ;
- Fastify construit le payload dans `backend/src/services/pdfService.ts` ;
- `pdf-service/` rend le PDF avec WeasyPrint et `templates/devis.html.j2` ;
- le theme actif unique est `default`.

Le live preview et le PDF final doivent utiliser ce meme pipeline. Aucune nouvelle option PDF ne doit etre ajoutee uniquement cote client.

## Current routing

| Use case | Engine | Notes |
|---|---|---|
| Saved quote | WeasyPrint via Fastify et `pdf-service/` | `GET /api/devis/:id/pdf` |
| Saved invoice / credit note | WeasyPrint via Fastify et `pdf-service/` | `GET /api/factures/:id/pdf` |
| Quote editor preview | WeasyPrint via Fastify et `pdf-service/` | `POST /api/devis/preview-pdf` |
| Invoice editor preview | WeasyPrint via Fastify et `pdf-service/` | `POST /api/factures/preview-pdf` |
| Bulk ZIP export | WeasyPrint via Fastify et `pdf-service/` | `src/utils/pdfRender.js` ne route plus par theme |

## Consequences

- `epure` n'est plus un modele produit actif.
- L'ancien module jsPDF `src/utils/generatePdf.js` a ete retire.
- Les personnalisations visibles doivent traverser `DocumentSettings` / `pdfSettings`, le backend, `RenderRequest`, `build_context`, puis le template Jinja.
- Les donnees metier restent normalisees cote backend : codes d'unite, TVA, paiement suisse et validite des devis ne sont pas deduits dans le template.
- Toute nouvelle option doit etre testee sur le preview serveur et le PDF final, pas seulement dans l'interface.

## Testing policy

Changes to the PDF path should run:

- backend tests that cover payload construction or validation;
- frontend tests/build when editor state or preview payload changes;
- `pdf-service` mapper tests;
- `pdf-service` render tests when WeasyPrint and its system libraries are available.

## Follow-up policy

Do not reintroduce a second PDF renderer without a new ADR. If another visual model is needed, add it inside the server-side PDF architecture first, with shared payload rules and explicit tests.
