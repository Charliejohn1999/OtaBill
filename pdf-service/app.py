"""
Microservice de génération PDF OtaBill (WeasyPrint).

Le backend Fastify récupère l'enregistrement en base, le sérialise et l'envoie
ici ; ce service mappe (build_context), formate (FR) et rend le PDF (render_pdf_bytes).

Lancement :
    uvicorn app:app --host 0.0.0.0 --port 8000
"""

from fastapi import FastAPI, Response
from pydantic import BaseModel, ConfigDict
from typing import Any, Optional, Literal

from context import build_context
from render import THEMES, render_pdf_bytes, SAMPLE

app = FastAPI(title="OtaBill PDF service", version="1.0.0")


class RenderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    contractVersion: Literal[2]
    docType: str
    currency: Literal["CHF", "EUR", "USD", "GBP"]
    document: dict[str, Any]
    client: Optional[dict[str, Any]] = None
    emitter: Optional[dict[str, Any]] = None
    settings: Optional[dict[str, Any]] = None
    paymentSection: Optional[dict[str, Any]] = None
    vat: Optional[dict[str, Any]] = None
    logo: Optional[str] = None
    footer: Optional[str] = None
    bank: Optional[dict[str, Any]] = None
    style: Optional[dict[str, Any]] = None
    mentions: Optional[dict[str, Any]] = None
    theme: str = "default"


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "themes": sorted(THEMES.keys())}


@app.post("/render")
def render(req: RenderRequest) -> Response:
    """Rend un devis/facture en PDF à partir d'un enregistrement sérialisé."""
    theme = req.theme if req.theme in THEMES else "default"
    context = build_context(req.model_dump())
    pdf_bytes = render_pdf_bytes(context, theme=theme)
    number = context.get("number") or "document"
    filename = f"{number}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@app.get("/render/sample")
def render_sample(theme: str = "default") -> Response:
    """Rend l'exemple intégré (utile pour vérifier le rendu de référence)."""
    theme = theme if theme in THEMES else "default"
    pdf_bytes = render_pdf_bytes(SAMPLE, theme=theme)
    return Response(content=pdf_bytes, media_type="application/pdf")
