"""
Microservice de génération PDF OtaBill (WeasyPrint).

Le backend Fastify récupère l'enregistrement en base, le sérialise et l'envoie
ici ; ce service mappe (build_context), formate (FR) et rend le PDF (render_pdf_bytes).

Lancement :
    uvicorn app:app --host 0.0.0.0 --port 8000
"""

import asyncio
import os
import time

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from starlette.concurrency import run_in_threadpool
from typing import Any, Optional, Literal

from context import build_context
from qr_section import QRBillValidationError
from render import THEMES, render_pdf_bytes, SAMPLE

app = FastAPI(title="OtaBill PDF service", version="1.0.0")


@app.exception_handler(QRBillValidationError)
async def payment_section_rejected(_request: Request, exc: QRBillValidationError) -> JSONResponse:
    """Données refusées par la norme QR : 422, pas une panne du service (500).

    Le backend distingue ainsi « corrige la donnée » de « réessaie plus tard ».
    """
    return JSONResponse(
        status_code=422,
        content={"error": "payment_section_rejected", "detail": str(exc)[:500]},
    )


def _positive_int_env(name: str, fallback: int) -> int:
    try:
        value = int(os.getenv(name, str(fallback)))
        return value if value > 0 else fallback
    except ValueError:
        return fallback


PDF_MAX_CONCURRENCY = _positive_int_env("PDF_MAX_CONCURRENCY", 2)
render_slots = asyncio.Semaphore(PDF_MAX_CONCURRENCY)
render_in_flight = 0
render_total = 0
render_failures = 0
render_duration_seconds = 0.0


async def render_with_limit(context: dict[str, Any], theme: str) -> bytes:
    """Run the CPU-heavy WeasyPrint renderer off-loop with bounded concurrency."""
    global render_in_flight, render_total, render_failures, render_duration_seconds
    started = time.monotonic()
    try:
        async with render_slots:
            render_in_flight += 1
            try:
                return await run_in_threadpool(render_pdf_bytes, context, theme)
            finally:
                render_in_flight -= 1
    except Exception:
        render_failures += 1
        raise
    finally:
        render_total += 1
        render_duration_seconds += time.monotonic() - started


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
    return {
        "status": "ok",
        "themes": sorted(THEMES.keys()),
        "maxConcurrency": PDF_MAX_CONCURRENCY,
        "inFlight": render_in_flight,
    }


@app.get("/metrics")
def metrics() -> Response:
    body = "\n".join([
        "# TYPE otabill_pdf_render_in_flight gauge",
        f"otabill_pdf_render_in_flight {render_in_flight}",
        "# TYPE otabill_pdf_render_total counter",
        f"otabill_pdf_render_total {render_total}",
        "# TYPE otabill_pdf_render_failures_total counter",
        f"otabill_pdf_render_failures_total {render_failures}",
        "# TYPE otabill_pdf_render_duration_seconds summary",
        f"otabill_pdf_render_duration_seconds_count {render_total}",
        f"otabill_pdf_render_duration_seconds_sum {render_duration_seconds:.6f}",
        "",
    ])
    return Response(content=body, media_type="text/plain; version=0.0.4")


@app.post("/render")
async def render(req: RenderRequest) -> Response:
    """Rend un devis/facture en PDF à partir d'un enregistrement sérialisé."""
    theme = req.theme if req.theme in THEMES else "default"
    context = build_context(req.model_dump())
    pdf_bytes = await render_with_limit(context, theme)
    number = context.get("number") or "document"
    filename = f"{number}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@app.get("/render/sample")
async def render_sample(theme: str = "default") -> Response:
    """Rend l'exemple intégré (utile pour vérifier le rendu de référence)."""
    theme = theme if theme in THEMES else "default"
    pdf_bytes = await render_with_limit(SAMPLE, theme)
    return Response(content=pdf_bytes, media_type="application/pdf")
