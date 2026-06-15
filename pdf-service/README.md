# OtaBill — pdf-service (WeasyPrint)

Microservice Python qui rend les PDF de devis/facture OtaBill à partir du template
HTML/CSS/Jinja2 « style bleu ». Le **design est figé** : le template
(`templates/devis.html.j2`), les polices Lato et les motifs ne doivent pas changer.
Ce service ajoute la mécanique autour (mapping des données, formatage FR, HTTP).

## Architecture retenue

WeasyPrint est en Python ; le backend OtaBill est en Node (Fastify). On déploie un
**microservice HTTP séparé** (comme `ollama`), plutôt que d'embarquer Python dans
l'image Node. Flux :

```
Fastify  ──(GET /api/devis|factures/:id/pdf)──►  backend/src/services/pdfService.ts
  └─ lit l'enregistrement Prisma, le sérialise en JSON
       └──(POST /render)──►  pdf-service (FastAPI)
              build_context() → render_pdf_bytes() (WeasyPrint)
       ◄────────────────────  application/pdf
```

## Contenu

```
pdf-service/
├── app.py            # FastAPI : POST /render, GET /health, GET /render/sample
├── render.py         # render_pdf_bytes / render_pdf + THEMES (default, epure)
├── context.py        # build_context(payload) : enregistrement -> context template
├── format_fr.py      # montants (1 200,00 €), quantités, dates (JJ/MM/AAAA)
├── templates/
│   ├── devis.html.j2 # template figé (HTML + CSS + Jinja2)
│   └── fonts/        # Lato Regular / Bold / Black / Italic
├── tests/            # test_context.py (mapper), test_render.py (PDF)
├── requirements.txt
└── Dockerfile
```

## Lancer en local

```bash
cd pdf-service
pip install -r requirements.txt          # + libs système (cf. Dockerfile)
uvicorn app:app --host 0.0.0.0 --port 8000
```

`GET /health` → `{ "status": "ok", "themes": ["default", "epure"] }`
`GET /render/sample?theme=epure` → PDF d'exemple.

## Endpoint `POST /render`

Corps JSON = enregistrement sérialisé (cf. `backend/src/services/pdfService.ts`) :

```json
{
  "docType": "devis",
  "theme": "default",
  "document": { "number": "D-2026-0013", "date": "2026-06-09", "amount": 1200,
                "payment": "30 jours", "subtitle": "…", "showSubtitle": true,
                "lines": [{ "label": "…", "description": "…", "quantity": 1, "unitPrice": 400 }] },
  "client":  { "name": "…", "city": "…", "siret": "…" },
  "emitter": { "name": "…", "company": "…", "email": "…", "phone": "…",
               "address": "…", "postalCode": "…", "city": "…", "country": "…" },
  "settings": { "vatMention": "…", "showVatMention": true, "showApprovalMention": true }
}
```

Réponse : `application/pdf`.

### Devis ↔ facture

| | Devis | Facture |
|---|---|---|
| `doc_type` | `Devis` | `Facture` |
| Préfixe numéro | `D-2026-XXXX` | `F-2026-XXXX` |
| `due_label` | « Date de validité » | « Date d'échéance » |
| Date d'échéance | émission + `validityDays` (30 j) | `dueDate`, sinon `due`, sinon « À réception » |
| « Bon pour accord » | oui (selon `showApprovalMention`) | non |

## Formatage (côté serveur, pas dans le template)

- Montants : `format_money` → `1 200,00 €` (espace insécable U+00A0, virgule décimale).
- Quantités : `format_qty` → `1`, `1,5`.
- Dates : `format_date` → `JJ/MM/AAAA` (accepte ISO, datetime, ou passthrough FR).

## Thèmes

Définis dans `render.py > THEMES` : `default` (bleu `#1A73E8`) et `epure` (navy).
Pour en ajouter un, étendre `THEMES` — **ne pas toucher au template**. Les couleurs
des motifs SVG sont injectées via `{{ theme.decor }}` car WeasyPrint ne résout pas
`var(--…)` dans les `<svg>`.

## Tests

```bash
cd pdf-service
pytest                     # mapper + rendu
pytest tests/test_context.py   # mapper seul (pas besoin de WeasyPrint)
```

`test_render.py` est automatiquement sauté si WeasyPrint (libs système) n'est pas
disponible ; `test_context.py` tourne toujours.

## Pièges WeasyPrint (déjà traités, ne pas régresser)

- `base_url` calé sur `templates/` pour résoudre `fonts/*.ttf` (`render.py`).
- Couleurs des motifs injectées via Jinja, pas `var(--…)`.
- Décorations en `position: fixed` (répétées à chaque page) — ne pas passer en `absolute`.
