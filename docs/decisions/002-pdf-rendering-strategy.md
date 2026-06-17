# ADR 002 - PDF rendering strategy

**Date**: 2026-06-17
**Status**: Accepted
**Supersedes**: [ADR 001 - Generation PDF 100 % client-side avec jsPDF](001-jspdf-client-side.md)

## Context

OtaBill currently has two PDF rendering engines:

- `pdf-service/` renders HTML/CSS with WeasyPrint. The Fastify backend calls it through `backend/src/services/pdfService.ts` for the `default` theme and for server preview endpoints.
- `src/utils/generatePdf.js` renders PDFs in the browser with jsPDF. It is still routed by `src/utils/pdfRender.js` for the legacy `epure` theme to preserve the historical design.

This split is a transition state. It is useful for compatibility, but it is not a good long-term architecture: layout rules, data mapping, fonts, tests, and visual QA can diverge between two engines.

## Decision

Use WeasyPrint as the target rendering engine for maintainable PDF output. Keep jsPDF only as a legacy compatibility path for the `epure` theme until the design is either ported to WeasyPrint or explicitly removed after visual/product validation.

New PDF behavior should be implemented first in the server rendering path:

- backend mapping: `backend/src/services/pdfService.ts`;
- PDF context/template/rendering: `pdf-service/context.py`, `pdf-service/templates/devis.html.j2`, `pdf-service/render.py`;
- PDF tests: `pdf-service/tests/`.

Do not add new PDF features only to `src/utils/generatePdf.js` unless the change fixes an existing `epure` regression.

## Current routing

| Use case | Engine today | Notes |
|---|---|---|
| Saved document, `default` theme | WeasyPrint via Fastify and `pdf-service/` | Preferred path and target architecture. |
| Saved document, `epure` theme | jsPDF in the browser | Legacy compatibility path. |
| Editor preview, `default` theme | WeasyPrint preview endpoint | Uses the same backend/Python pipeline as saved PDFs. |
| Editor preview, `epure` theme | jsPDF in the browser | Legacy instant preview. |
| Bulk ZIP export | Routed by theme through `src/utils/pdfRender.js` | Can mix engines in the same export. |

## Consequences

- The product has a real maintenance cost while both engines exist.
- Any PDF change must state which engine it touches and whether the other engine intentionally remains different.
- Visual QA is required before moving `epure` to WeasyPrint, because customers may already rely on the historical output.
- Once `epure` is ported or removed, remove `jspdf` and `jspdf-autotable` from the frontend dependencies if no other route uses them.

## Testing policy

Changes to the WeasyPrint path should run the Python PDF tests and render at least one representative sample. Changes to routing should also run the frontend build. Backend PDF endpoint changes should keep the timeout/rate-limit behavior intact.

## Follow-up plan

1. Add visual fixtures for one quote and one invoice in `default` and `epure`.
2. Port the `epure` template to WeasyPrint, or remove the theme if it is no longer a supported product requirement.
3. Delete the jsPDF route and dependencies only after visual validation and migration of existing saved document settings.
