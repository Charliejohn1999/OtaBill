# ADR 002 — Palettes separees : UI teal / PDF bleu

**Date** : 2026-06-08
**Statut** : Accepte

## Contexte

OtaBill a deux surfaces visuelles distinctes :
1. L'**interface utilisateur** (SPA React) avec son Design System
2. Les **documents PDF** generes (factures et devis)

Le Design System UI utilise une palette teal (`#0E9C8A`) comme couleur brand. Le design valide du PDF utilise un bleu (`#1A73E8`).

## Decision

Maintenir deux palettes de couleurs distinctes et independantes :
- **UI** : teal `#0E9C8A` (tokens dans `OtaBill Design System/tokens/colors.css`)
- **PDF** : bleu `#1A73E8` comme couleur primaire par defaut (tokens documentes dans `docs/pdf-spec.md`)

## Raisons

- Le PDF est un document imprime/envoye : son design est **fige et professionnel**, optimise pour la lecture sur papier
- L'UI est une application interactive : son design est **evolutif**, avec dark mode, hover states, etc.
- Les contraintes techniques different : le PDF est limite a Helvetica et aux primitives jsPDF, l'UI a acces a Geist et a tout le CSS
- L'utilisateur peut personnaliser la couleur du PDF via la page Apparence — le bleu `#1A73E8` est la valeur par defaut, pas une contrainte absolue

## Consequences

- Les tokens PDF ne sont PAS dans le Design System — ils sont documentes dans `docs/pdf-spec.md` et codes dans `src/utils/generatePdf.js`
- Modifier la palette UI n'impacte pas le PDF et vice versa
- Le champ `DocumentSettings.primaryColor` (defaut `#5B57E0`) devra etre mis a jour vers `#1A73E8` lors de l'implementation de la spec cible
