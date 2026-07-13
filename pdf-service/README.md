# OtaBill — pdf-service (WeasyPrint)

Microservice Python qui rend les PDF de devis/facture OtaBill à partir du template HTML/CSS/Jinja2 actif (`templates/devis.html.j2`). Le backend Fastify est la seule porte d'entrée produit : il normalise les données métier, puis ce service mappe, formate et rend le PDF.

## Architecture retenue

WeasyPrint est en Python ; le backend OtaBill est en Node (Fastify). On déploie un **microservice HTTP séparé** (comme `ollama`), plutôt que d'embarquer Python dans l'image Node. Flux :

```text
Frontend
  ├─ GET /api/devis|factures/:id/pdf        (PDF final)
  └─ POST /api/devis|factures/preview-pdf   (live preview)
        ↓
backend/src/services/pdfService.ts
  ├─ lit/valide Prisma ou l'état d'éditeur
  ├─ applique DocumentSettings + pdfSettings document
  ├─ construit TVA, paiement et QR suisse
  └─ POST /render
        ↓
pdf-service
  build_context() → templates/devis.html.j2 → render_pdf_bytes() (WeasyPrint)
```

Le live preview et le PDF final utilisent donc le même moteur, le même template et les mêmes règles de rendu.

## Contenu

```text
pdf-service/
├── app.py            # FastAPI : POST /render, GET /health, GET /render/sample
├── render.py         # render_pdf_bytes / render_pdf + thème actif unique
├── context.py        # build_context(payload) : payload backend -> contexte template
├── format_fr.py      # montants, quantités, dates, + jours/mois calendaires
├── qr_section.py     # adaptation paymentSection -> SVG QR-facture suisse
├── templates/
│   ├── devis.html.j2 # template actif devis/facture/avoir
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

`GET /health` → `{ "status": "ok", "themes": ["default"] }`
`GET /render/sample?theme=default` → PDF d'exemple.

## Endpoint `POST /render`

Corps JSON = payload sérialisé par `backend/src/services/pdfService.ts` :

```json
{
  "contractVersion": 2,
  "docType": "devis",
  "currency": "CHF",
  "theme": "default",
  "document": {
    "number": "D-2026-0013",
    "date": "2026-06-09",
    "amount": 1200,
    "payment": "30 jours",
    "subtitle": "…",
    "showSubtitle": true,
    "validityMonths": 1,
    "lines": [{ "label": "…", "description": "…", "quantity": 1, "unitPrice": 400, "unit": "Forfait" }]
  },
  "client": { "name": "…", "city": "…", "siret": "…" },
  "emitter": { "name": "…", "company": "…", "email": "…", "postalCode": "…", "city": "…", "country": "…" },
  "settings": { "vatMention": "…", "showVatMention": true, "showApprovalMention": true },
  "logo": "data:image/png;base64,…",
  "footer": "Merci de votre confiance",
  "bank": { "name": "PostFinance", "iban": "CH…", "bic": "…" },
  "style": { "brand": "#1A73E8", "showDocumentTitle": true, "showColumnNumber": true },
  "mentions": { "terms": "…", "mediator": "…" },
  "paymentSection": { "type": "qr_bill", "account": "CH…", "creditor": { "name": "…", "line1": "…", "line2": "1007 Lausanne", "country": "CH" } },
  "vat": { "regime": "…", "exempt": true, "totals": { "total": 1200 } }
}
```

Réponse : `application/pdf`.

### Devis ↔ facture

| | Devis | Facture |
|---|---|---|
| `doc_type` | `Devis` | `Facture` ou `Avoir` |
| Préfixe numéro | `D-2026-XXXX` | `F-2026-XXXX` / avoir selon backend |
| `due_label` | « Date de validité » | « Date d'échéance » |
| Date affichée | `validityDate`, ou émission + `validityDays`, ou émission + `validityMonths`, sinon 1 mois | `dueDate`, sinon `due`, sinon « À réception » |
| « Bon pour accord » | oui selon `showApprovalMention` | non |
| QR suisse | non | obligatoire à l'émission CH si `paymentSection.type == "qr_bill"` ; jamais sur avoir |

## Formatage

- Montants : `format_money` applique la devise contractuelle (`CHF`, `EUR`, `USD`, `GBP`) à chaque ligne et total.
- Quantités : `format_qty` → `1`, `1,5`.
- Dates : `format_date` → `JJ/MM/AAAA` (accepte ISO, datetime, ou passthrough FR).
- Validité devis : `add_days` pour 1 semaine, `add_months` pour 1 mois calendrier.

## Thème actif

`render.py > THEMES` expose uniquement `default`. Les personnalisations visibles côté produit arrivent par le payload : couleur principale, décorations, titre document, colonne numéro, sections émetteur/client/paiement, logo, RIB, pied de page et mentions.

## Tests

```bash
cd pdf-service
pytest                         # mapper + rendu
pytest tests/test_context.py    # mapper seul (pas besoin de WeasyPrint)
```

`test_render.py` est automatiquement sauté si WeasyPrint (libs système) n'est pas disponible ; `test_context.py` tourne toujours.

## Pièges WeasyPrint

- `base_url` calé sur `templates/` pour résoudre `fonts/*.ttf` (`render.py`).
- Couleurs des motifs injectées via Jinja, pas `var(--…)` dans les `<svg>`.
- Décorations en `position: fixed` (répétées à chaque page) — ne pas passer en `absolute`.
- Une section QR absente est autorisée hors facture CH et sur les avoirs. Une
  section QR explicitement fournie mais invalide fait échouer le rendu : aucun
  artefact légal n'est figé silencieusement sans son QR.
- Le chargeur WeasyPrint interdit `http:`, `https:` et les fichiers arbitraires.
  Seules les images PNG/JPEG/WebP en data URI et les polices versionnées sous
  `templates/fonts/` sont lisibles.
