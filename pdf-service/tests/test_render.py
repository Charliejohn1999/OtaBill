import json
from pathlib import Path

import pytest

from context import build_context

FIXTURES = Path(__file__).parent / "fixtures"

# WeasyPrint a des dépendances système (Pango/Cairo). Si absentes, on saute
# les tests de rendu plutôt que de faire échouer la suite du mapper.
weasyprint = pytest.importorskip("weasyprint", reason="WeasyPrint non installé")
from render import render_pdf_bytes, SAMPLE, THEMES  # noqa: E402


def _is_pdf(data: bytes) -> bool:
    return bool(data) and data[:5] == b"%PDF-"


def test_render_sample_non_empty():
    pdf = render_pdf_bytes(SAMPLE, theme="default")
    assert _is_pdf(pdf)
    assert len(pdf) > 1000


@pytest.mark.parametrize("theme", sorted(THEMES.keys()))
def test_render_each_theme(theme):
    pdf = render_pdf_bytes(SAMPLE, theme=theme)
    assert _is_pdf(pdf)


def test_render_from_devis_fixture():
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    pdf = render_pdf_bytes(build_context(payload), theme="default")
    assert _is_pdf(pdf)


def test_render_devis_with_very_long_line_text():
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    long_token = "AuditSEO" * 18
    payload["document"]["lines"] = [
        {
            "label": long_token,
            "description": f"{long_token}{long_token}",
            "quantity": 1,
            "unitPrice": 900,
        }
    ]
    pdf = render_pdf_bytes(build_context(payload), theme="default")
    assert _is_pdf(pdf)
    assert len(pdf) > 1000


def test_render_from_facture_fixture():
    payload = json.loads((FIXTURES / "facture.json").read_text(encoding="utf-8"))
    pdf = render_pdf_bytes(build_context(payload), theme="epure")
    assert _is_pdf(pdf)
