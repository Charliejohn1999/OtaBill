import asyncio
import threading
import time

import app as app_module


def test_pdf_rendering_never_exceeds_configured_concurrency(monkeypatch):
    active = 0
    maximum = 0
    lock = threading.Lock()

    def fake_render(_context, _theme):
        nonlocal active, maximum
        with lock:
            active += 1
            maximum = max(maximum, active)
        time.sleep(0.04)
        with lock:
            active -= 1
        return b"%PDF-1.7"

    monkeypatch.setattr(app_module, "render_pdf_bytes", fake_render)

    async def exercise():
        await asyncio.gather(*(
            app_module.render_with_limit({"number": str(index)}, "default")
            for index in range(app_module.PDF_MAX_CONCURRENCY * 3)
        ))

    asyncio.run(exercise())

    assert maximum <= app_module.PDF_MAX_CONCURRENCY
    assert maximum == app_module.PDF_MAX_CONCURRENCY


def test_health_exposes_pdf_capacity():
    health = app_module.health()
    assert health["maxConcurrency"] == app_module.PDF_MAX_CONCURRENCY
    assert "inFlight" in health


def test_metrics_expose_capacity_without_document_data():
    response = app_module.metrics()
    body = response.body.decode("utf-8")
    assert "otabill_pdf_render_total" in body
    assert "otabill_pdf_render_duration_seconds_sum" in body
    assert "number" not in body
