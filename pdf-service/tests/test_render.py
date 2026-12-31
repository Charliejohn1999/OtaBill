import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from context import build_context

FIXTURES = Path(__file__).parent / "fixtures"

# WeasyPrint a des dépendances système (Pango/Cairo). Si absentes, on saute
# les tests de rendu plutôt que de faire échouer la suite du mapper.
weasyprint = pytest.importorskip("weasyprint", reason="WeasyPrint non installé")
from app import RenderRequest  # noqa: E402
from render import render_pdf_bytes, _render_html, safe_url_fetcher, SAMPLE, THEMES  # noqa: E402


def test_personalization_gates_apply_to_the_single_template():
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    payload["style"] = {
        "brand": "#C2410C", "decorations": False, "showColumnNumber": False,
        "showCompanyInfo": True, "showClientInfo": False, "showPaymentTerms": False,
        "showDocumentTitle": False,
    }
    payload["mentions"] = {"terms": "Pénalités de retard applicables.", "mediator": "Médiateur CM2C."}
    payload["footer"] = "Merci de votre confiance"
    html = _render_html(build_context(payload), theme="default")

    assert "#C2410C" in html                       # couleur de marque appliquée
    assert 'class="decor decor-top"' not in html   # décorations masquées
    assert '<th class="c">#</th>' not in html       # colonne # masquée
    assert '<p class="doctype">Devis</p>' not in html  # titre document masqué
    assert "Lausanne" in html                       # émetteur visible
    assert "Montreuil" not in html                  # client masqué
    assert "Conditions de paiement" not in html     # conditions masquées
    assert "Pénalités de retard" in html            # CGV rendue
    assert "CM2C" in html                           # médiation rendue
    assert "Merci de votre confiance" in html       # pied de page rendu


def test_render_request_accepts_active_personalization_blocks():
    req = RenderRequest(
        contractVersion=2,
        docType="devis",
        currency="CHF",
        document={},
        logo="data:image/png;base64,AAAA",
        footer="Merci",
        bank={"name": "PostFinance", "iban": "CH9300762011623852957", "bic": "POFICHBEXXX"},
        style={"brand": "#C2410C", "showDocumentTitle": False},
        mentions={"terms": "CGV"},
    )
    payload = req.model_dump()
    assert payload["logo"].startswith("data:image/png")
    assert payload["bank"]["iban"].startswith("CH93")
    assert payload["style"]["showDocumentTitle"] is False
    assert payload["mentions"]["terms"] == "CGV"


def test_render_request_rejects_unknown_blocks():
    with pytest.raises(ValidationError):
        RenderRequest(contractVersion=2, docType="devis", currency="CHF", document={}, legacyPdfOptions={"ignored": True})


def test_render_request_requires_the_versioned_contract():
    with pytest.raises(ValidationError):
        RenderRequest(docType="devis", currency="CHF", document={})
    with pytest.raises(ValidationError):
        RenderRequest(contractVersion=1, docType="devis", currency="CHF", document={})


def test_weasyprint_fetcher_blocks_network_and_arbitrary_files():
    with pytest.raises(ValueError):
        safe_url_fetcher("http://169.254.169.254/latest/meta-data")
    with pytest.raises(ValueError):
        safe_url_fetcher("file:///etc/passwd")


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
    pdf = render_pdf_bytes(build_context(payload), theme="default")
    assert _is_pdf(pdf)


@pytest.mark.parametrize("theme", sorted(THEMES.keys()))
def test_render_with_logo_bank_footer_single_template(theme):
    # Logo (data URI 1x1 PNG), RIB et pied de page rendent sur le template actif.
    png_1x1 = (
        "data:image/png;base64,"
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII="
    )
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    payload["logo"] = png_1x1
    payload["footer"] = "Document généré avec OtaBill"
    payload["bank"] = {"name": "PostFinance", "iban": "CH9300762011623852957", "bic": "POFICHBEXXX"}
    payload["document"]["subtitle"] = ""  # titre masqué -> numéro affiché une seule fois
    pdf = render_pdf_bytes(build_context(payload), theme=theme)
    assert _is_pdf(pdf)
    assert len(pdf) > 1000


def _items_header_widths_mm(payload):
    # Largeurs réelles des en-têtes du tableau des lignes, mesurées dans la
    # mise en page WeasyPrint (px CSS -> mm).
    from weasyprint import HTML
    from render import TEMPLATES_DIR

    html = _render_html(build_context(payload), theme="default")
    doc = HTML(string=html, base_url=str(TEMPLATES_DIR), url_fetcher=safe_url_fetcher).render()

    def walk(box):
        for child in getattr(box, "children", []):
            yield child
            yield from walk(child)

    widths = {}
    for box in walk(doc.pages[0]._page_box):
        if box.element_tag == "th":
            widths.setdefault("".join(box.element.itertext()).strip(), round(box.border_width() / 96 * 25.4, 1))
    return widths


@pytest.mark.parametrize("show_num", [True, False])
def test_designation_column_gets_the_remaining_width(show_num):
    # Régression : avec table-layout:fixed, des largeurs posées sur les <td>
    # du corps sont ignorées et les six colonnes faisaient toutes ~31 mm.
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    payload["style"] = {"showColumnNumber": show_num}
    widths = _items_header_widths_mm(payload)

    designation = widths["Désignation et description"]
    assert designation > 85
    assert designation > 3 * widths["Montant HT"]
    assert widths["Montant HT"] > 25          # « 248 456,25 CHF » sur une ligne
    assert ("#" in widths) is show_num


@pytest.mark.parametrize("fixture,label", [("devis", "devis"), ("facture", "facture")])
def test_empty_document_preview_invites_to_add_lines(fixture, label):
    # Aperçu à la création : le gabarit est rendu et le tableau invite à
    # ajouter des éléments ; la ligne disparaît dès qu'une ligne existe.
    payload = json.loads((FIXTURES / f"{fixture}.json").read_text(encoding="utf-8"))
    hint = f"Ajoutez des éléments à votre {label} pour les voir apparaître ici."
    assert hint not in _render_html(build_context(payload), theme="default")

    payload["document"]["lines"] = []
    payload["document"]["amount"] = 0
    payload["client"] = {"name": "—"}
    html = _render_html(build_context(payload), theme="default")
    assert hint in html
    assert 'colspan="6"' in html
    assert _is_pdf(render_pdf_bytes(build_context(payload), theme="default"))

    payload["style"] = {"showColumnNumber": False}
    assert 'colspan="5"' in _render_html(build_context(payload), theme="default")


def test_identifier_labels_follow_the_payload():
    # Le libellé de l'identifiant vient du Country Pack (IDE suisse, SIRET
    # français) ; sans libellé, un intitulé neutre remplace « N° SIRET ».
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    payload["emitter"]["idLabel"] = "N° IDE"
    payload["client"]["idLabel"] = "N° SIRET"
    html = _render_html(build_context(payload), theme="default")
    assert f"N° IDE : {payload['emitter']['siret']}" in html
    assert f"N° SIRET : {payload['client']['siret']}" in html

    payload["emitter"].pop("idLabel")
    payload["client"].pop("idLabel")
    html = _render_html(build_context(payload), theme="default")
    assert "N° SIRET" not in html
    assert "N° d'identification" in html or "N° d&#39;identification" in html



def test_payment_labels_follow_the_country_pack():
    # Audit de décembre 2026, PDF-04 : « Escompte » est une mention française.
    # Le bloc paiement imprime ce que le pack du pays envoie, rien d'autre.
    payload = json.loads((FIXTURES / "facture.json").read_text(encoding="utf-8"))
    payload["settings"]["paymentLabels"] = {"delay": "Délai de paiement", "earlyPayment": None}
    html = _render_html(build_context(payload), theme="default")
    assert "Délai de paiement" in html
    assert "Escompte" not in html and "escompte" not in html

    payload["settings"]["paymentLabels"] = {
        "delay": "Délai de paiement",
        "earlyPayment": {"label": "Escompte", "text": "Pas d’escompte en cas de paiement anticipé"},
    }
    html = _render_html(build_context(payload), theme="default")
    assert "<h4>Escompte</h4>" in html
    assert "Pas d’escompte en cas de paiement anticipé" in html

    # Charge utile sans libellés (ancien backend) : le délai seul, sans escompte.
    payload["settings"].pop("paymentLabels")
    html = _render_html(build_context(payload), theme="default")
    assert "Délai de paiement" in html
    assert "Escompte" not in html


def test_document_legal_mention_is_printed_at_the_bottom():
    # La mention saisie dans l'éditeur était enregistrée, jamais imprimée.
    payload = json.loads((FIXTURES / "facture.json").read_text(encoding="utf-8"))
    payload["mentions"] = {"legal": "Autoliquidation de la TVA\nMotif de l'avoir : erreur de prix", "terms": None, "mediator": None}
    html = _render_html(build_context(payload), theme="default")
    assert '<p class="m-title">Mentions</p>' in html
    assert "Autoliquidation de la TVA\nMotif de l" in html

    payload["mentions"] = {"legal": None, "terms": None, "mediator": None}
    html = _render_html(build_context(payload), theme="default")
    assert 'class="mentions"' not in html


def test_user_text_cannot_inject_html_into_jinja_pdf_template():
    payload = json.loads((FIXTURES / "devis.json").read_text(encoding="utf-8"))
    attack = '<style>body{display:none}</style><img src="https://example.invalid/track">'
    payload["client"]["name"] = attack
    payload["document"]["lines"][0]["label"] = attack
    html = _render_html(build_context(payload), theme="default")
    assert attack not in html
    assert "&lt;style&gt;body{display:none}&lt;/style&gt;" in html
    assert b"%PDF-" == render_pdf_bytes(build_context(payload), theme="default")[:5]
