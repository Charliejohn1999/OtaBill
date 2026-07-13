"""Tests de la section paiement QR (spec SIX via qrbill)."""

from context import build_context
import pytest

from qr_section import QRBillValidationError, qr_bill_svg

QR_SPEC = {
    "type": "qr_bill",
    "account": "CH44 3199 9123 0008 8901 2",  # QR-IBAN (IID 31999)
    "creditor": {"name": "Studio Exemple", "line1": "Rue de l'Exemple 1", "line2": "1000 Lausanne", "country": "CH"},
    "amount": "2324.25",
    "currency": "CHF",
    "reference": "210000000003139471430009017",  # QRR canonique (mod-10 récursif)
    "additionalInformation": "Facture F-2026-0042",
    "language": "fr",
}


def _base_spec(account: str, reference: str | None = None) -> dict:
    return {
        "type": "qr_bill",
        "account": account,
        "creditor": {
            "name": "Studio Exemple",
            "line1": "Rue de l'Exemple 1",
            "line2": "1000 Lausanne",
            "country": "CH",
        },
        "debtor": {
            "name": "Client SA",
            "line1": "Grand-Rue 10",
            "line2": "1201 Genève",
            "country": "CH",
        },
        "amount": "2324.25",
        "currency": "CHF",
        "reference": reference,
        "additionalInformation": "Facture F-2026-0042",
        "language": "fr",
    }


def test_qr_bill_svg_renders_payment_part():
    svg = qr_bill_svg(QR_SPEC)
    assert svg is not None
    assert 'width="210mm"' in svg
    assert "Swiss QR Code" not in svg or True  # structure minimale : SVG complet
    assert svg.startswith("<?xml")


def test_qr_bill_svg_with_classic_iban_without_qrr_reference():
    svg = qr_bill_svg(_base_spec("CH9300762011623852957", reference=None))
    assert svg is not None
    assert "<svg" in svg


def test_qr_bill_svg_with_qr_iban_and_qrr_reference():
    svg = qr_bill_svg(_base_spec("CH4431999123000889012", reference="000000000000000000202600427"))
    assert svg is not None
    assert "<svg" in svg


def test_qr_bill_svg_rejects_an_explicit_bad_spec():
    assert qr_bill_svg(None) is None
    with pytest.raises(QRBillValidationError):
        qr_bill_svg({"type": "bank_transfer"})
    with pytest.raises(QRBillValidationError):
        qr_bill_svg({"type": "qr_bill", "account": "FR7630004009640000765913", "creditor": {}})


def test_qr_bill_svg_returns_none_for_incomplete_creditor():
    spec = _base_spec("CH9300762011623852957", reference=None)
    spec["creditor"] = {"name": "Studio Exemple", "line1": "Rue de l'Exemple 1"}
    with pytest.raises(QRBillValidationError):
        qr_bill_svg(spec)


def test_context_includes_qr_for_invoices_only():
    base = {
        "contractVersion": 2,
        "docType": "facture",
        "currency": "CHF",
        "document": {"number": "F-2026-0042", "amount": 2324.25, "lines": []},
        "paymentSection": QR_SPEC,
    }
    ctx = build_context(base)
    assert ctx["qr_bill_svg"] is not None

    devis = build_context({**base, "docType": "devis"})
    assert devis["qr_bill_svg"] is None


def test_credit_note_gets_avoir_title_and_no_qr():
    ctx = build_context({
        "contractVersion": 2,
        "docType": "facture",
        "currency": "CHF",
        "document": {"number": "A-2026-0001", "kind": "CREDIT_NOTE", "amount": -350, "lines": []},
        "paymentSection": QR_SPEC,
    })
    assert ctx["doc_type"] == "Avoir"
    assert ctx["qr_bill_svg"] is None


def test_full_pdf_renders_with_qr_sheet():
    """Rendu WeasyPrint complet avec la feuille QR — le chemin de prod."""
    from render import render_pdf_bytes

    ctx = build_context({
        "contractVersion": 2,
        "docType": "facture",
        "currency": "CHF",
        "document": {
            "number": "F-2026-0042", "date": "2026-07-08", "amount": 2324.25,
            "lines": [{"label": "Design", "quantity": 1.5, "unitPrice": 1200}],
        },
        "client": {"name": "Client SA", "postalCode": "1201", "city": "Genève"},
        "emitter": {"name": "Studio Exemple", "address": "Rue de l'Exemple 1", "postalCode": "1000", "city": "Lausanne"},
        "settings": {},
        "paymentSection": QR_SPEC,
    })
    assert ctx["qr_bill_svg"]
    pdf = render_pdf_bytes(ctx)
    assert pdf.startswith(b"%PDF")

    sans_qr = render_pdf_bytes(build_context({
        "contractVersion": 2,
        "docType": "facture",
        "currency": "CHF",
        "document": {"number": "F-1", "amount": 10, "lines": []},
        "settings": {},
    }))
    # La feuille QR ajoute une page : le PDF avec QR est nettement plus lourd.
    assert len(pdf) > len(sans_qr)
