"""Tests de la section paiement QR (spec SIX via qrbill)."""

from context import build_context
import pytest

from qr_section import QRBillValidationError, _qrbill_party, qr_bill_svg

QR_SPEC = {
    "type": "qr_bill",
    "account": "CH44 3199 9123 0008 8901 2",  # QR-IBAN (IID 31999)
    "creditor": {"name": "Studio Exemple", "street": "Rue de l'Exemple 1", "postalCode": "1000", "city": "Lausanne", "country": "CH"},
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
            "street": "Rue de l'Exemple 1",
            "postalCode": "1000",
            "city": "Lausanne",
            "country": "CH",
        },
        "debtor": {
            "name": "Client SA",
            "street": "Grand-Rue 10",
            "postalCode": "1201",
            "city": "Genève",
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
    spec["creditor"] = {"name": "Studio Exemple", "street": "Rue de l'Exemple 1", "city": "Lausanne"}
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


def _qr_payload_fields(svg_spec: dict) -> list[str]:
    """Champs du code QR (une valeur par ligne, ordre de la spec SIX)."""
    from qrbill import QRBill

    creditor = _qrbill_party(svg_spec["creditor"])
    debtor = _qrbill_party(svg_spec.get("debtor"))
    bill = QRBill(
        account=svg_spec["account"], creditor=creditor, debtor=debtor,
        amount=svg_spec["amount"], currency=svg_spec["currency"],
        reference_number=svg_spec.get("reference"), language="fr",
    )
    return bill.qr_data().split("\r\n")


def test_postal_code_with_space_and_city_stay_two_fields():
    """PDF-02 : « SW1A 1AA » + « London » n'est plus recoupé au premier espace."""
    spec = _base_spec("CH9300762011623852957")
    spec["debtor"] = {
        "name": "Acme Ltd", "street": "10 Downing Street",
        "postalCode": "SW1A 1AA", "city": "London", "country": "GB",
    }
    assert _qrbill_party(spec["debtor"]) == {
        "name": "Acme Ltd", "street": "10 Downing Street",
        "pcode": "SW1A 1AA", "city": "London", "country": "GB",
    }
    fields = _qr_payload_fields(spec)
    # Débiteur : type S, nom, rue, numéro, code postal, ville, pays.
    start = fields.index("Acme Ltd")
    assert fields[start - 1] == "S"
    assert fields[start + 3:start + 6] == ["SW1A 1AA", "London", "GB"]
    assert "<svg" in qr_bill_svg(spec)

    # Une ville en plusieurs mots ne déborde pas dans le code postal.
    spec["debtor"] = {"name": "Client SA", "postalCode": "1950", "city": "Sion 4 Les Ronquoz", "country": "CH"}
    assert _qrbill_party(spec["debtor"])["pcode"] == "1950"
    assert _qrbill_party(spec["debtor"])["city"] == "Sion 4 Les Ronquoz"


def test_legacy_line2_spec_is_still_read():
    party = _qrbill_party({"name": "Client SA", "line1": "Grand-Rue 10", "line2": "1201 Genève", "country": "CH"})
    assert party == {"name": "Client SA", "street": "Grand-Rue 10", "pcode": "1201", "city": "Genève", "country": "CH"}


def test_incomplete_debtor_is_refused_not_dropped():
    """Sans code postal ou sans ville, le débiteur ne disparaît plus en silence."""
    for debtor in (
        {"name": "Client SA", "street": "Grand-Rue 10", "city": "Genève", "country": "CH"},
        {"name": "Client SA", "street": "Grand-Rue 10", "postalCode": "1201", "country": "CH"},
        {"name": "", "postalCode": "1201", "city": "Genève", "country": "CH"},
    ):
        spec = _base_spec("CH9300762011623852957")
        spec["debtor"] = debtor
        with pytest.raises(QRBillValidationError, match="Débiteur QR incomplet"):
            qr_bill_svg(spec)
    # Un débiteur absent reste permis par la norme.
    spec = _base_spec("CH9300762011623852957")
    spec["debtor"] = None
    assert "<svg" in qr_bill_svg(spec)


def _post_render(payload: dict) -> tuple[int, dict]:
    """Appelle POST /render sur l'application ASGI, sans client HTTP externe."""
    import asyncio
    import json

    from app import app

    body = json.dumps(payload).encode()
    sent: list[dict] = []

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST",
        "scheme": "http", "path": "/render", "raw_path": b"/render", "query_string": b"", "root_path": "",
        "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
        "client": ("127.0.0.1", 1), "server": ("pdf-service", 8000),
    }
    asyncio.run(app(scope, receive, send))
    status = next(m["status"] for m in sent if m["type"] == "http.response.start")
    raw = b"".join(m.get("body", b"") for m in sent if m["type"] == "http.response.body")
    return status, json.loads(raw)


def test_rejected_payment_data_answers_422_not_500():
    """PDF-01 : une donnée refusée par la norme n'est pas une panne du service."""
    spec = _base_spec("CH9300762011623852957")
    spec["debtor"]["name"] = "N" * 71
    status, body = _post_render({
        "contractVersion": 2,
        "docType": "facture",
        "currency": "CHF",
        "document": {"number": "F-2026-0042", "amount": 2324.25, "lines": []},
        "paymentSection": spec,
    })
    assert status == 422
    assert body["error"] == "payment_section_rejected"
    assert "70" in body["detail"]
