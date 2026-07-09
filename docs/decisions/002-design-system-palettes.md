# ADR 002 — Palettes separees : UI teal / PDF bleu

**Date** : 2026-06-08 (mis a jour 2026-07-10)
**Statut** : Accepte

## Contexte

OtaBill a deux surfaces visuelles distinctes :

1. L'**interface utilisateur** (SPA React) avec son Design System.
2. Les **documents PDF** generes (factures, devis, avoirs), rendus par le backend et `pdf-service/`.

Le Design System UI utilise une palette teal (`#0E9C8A`) comme couleur brand. Le rendu PDF actif utilise un bleu (`#1A73E8`) comme couleur principale par defaut, personnalisable par l'utilisateur via les reglages documentaires.

## Decision

Maintenir deux palettes de couleurs distinctes et independantes :

- **UI** : teal `#0E9C8A` (tokens dans `OtaBill Design System/tokens/colors.css`).
- **PDF** : bleu `#1A73E8` comme couleur primaire par defaut (tokens et regles documentes dans `docs/pdf-spec.md`).

La palette PDF est injectee dans le template WeasyPrint via le payload `style` construit par le backend. Le template actif reste dans `pdf-service/templates/devis.html.j2`.

## Raisons

- Le PDF est un document imprime/envoye : son design est professionnel, optimise pour la lecture et la conservation.
- L'UI est une application interactive : son design est evolutif, avec dark mode, hover states et feedbacks dynamiques.
- Les contraintes techniques different : le PDF est rendu par WeasyPrint/Jinja avec des polices embarquees, alors que l'UI a acces au CSS applicatif complet.
- L'utilisateur peut personnaliser la couleur du PDF via la page Apparence ; le bleu `#1A73E8` est la valeur par defaut, pas une contrainte absolue.

## Consequences

- Les tokens PDF ne sont pas la palette UI ; ils sont documentes dans `docs/pdf-spec.md` et appliques dans le pipeline `backend/src/services/pdfService.ts` -> `pdf-service/`.
- Modifier la palette UI n'impacte pas automatiquement le PDF, et inversement.
- Les options de personnalisation PDF visibles doivent traverser `DocumentSettings`, les overrides `pdfSettings`, le backend, `RenderRequest`, `context.py`, puis le template Jinja.
- Aucun rendu PDF client parallele ne doit etre ajoute pour contourner cette separation.
