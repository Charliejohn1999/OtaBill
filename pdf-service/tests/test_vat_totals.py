"""Bloc totaux HT/TVA/TTC piloté par le régime (semaine 7)."""

from context import build_context
from render import render_pdf_bytes

BASE = {
    "contractVersion": 2,
    "docType": "facture",
    "currency": "CHF",
    "document": {"number": "F-2026-0050", "date": "2026-07-08", "amount": 1250,
                 "lines": [{"label": "Conseil", "quantity": 1, "unitPrice": 1200}]},
    "client": {"name": "Client SA", "postalCode": "1201", "city": "Genève"},
    "emitter": {"name": "Studio", "address": "Rue 1", "postalCode": "1000", "city": "Lausanne"},
    "settings": {},
}


def test_taxed_invoice_shows_ht_vat_ttc_rows():
    ctx = build_context({**BASE, "vat": {
        "regime": "ASSUJETTI", "exempt": False, "mention": None,
        "totals": {"net": 1250.0, "vat": 98.5, "total": 1348.5,
                   "byRate": [{"label": "TVA 8,1 %", "base": 1200.0, "amount": 97.2},
                              {"label": "TVA 2,6 %", "base": 50.0, "amount": 1.3}]}}})
    assert [r["label"] for r in ctx["total_rows"]] == ["Total HT", "TVA 8,1 %", "TVA 2,6 %", "Total TTC"]
    assert ctx["tva_note"] == ""
    assert render_pdf_bytes(ctx).startswith(b"%PDF")


def test_exempt_invoice_shows_single_total_and_mention():
    ctx = build_context({**BASE, "vat": {
        "regime": "FRANCHISE", "exempt": True,
        "mention": "TVA non applicable — prestataire non assujetti (art. 10 LTVA).",
        "totals": {"net": 1250.0, "vat": 0.0, "total": 1250.0, "byRate": []}}})
    assert [r["label"] for r in ctx["total_rows"]] == ["Total"]
    assert "LTVA" in ctx["tva_note"]


def test_no_vat_block_falls_back_to_single_total():
    ctx = build_context({"contractVersion": 2, "docType": "devis", "currency": "CHF", "document": {"number": "D-1", "amount": 500,
                         "lines": [{"label": "X", "quantity": 1, "unitPrice": 500}]}, "settings": {}})
    assert len(ctx["total_rows"]) == 1
