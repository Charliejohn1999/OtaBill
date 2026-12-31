import json
from pathlib import Path

from context import build_context

FIXTURES = Path(__file__).parent / "fixtures"
NBSP = " "


def _load(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def test_build_context_devis():
    ctx = build_context(_load("devis.json"))

    assert ctx["doc_type"] == "Devis"
    assert ctx["number"] == "D-2026-0013"
    assert ctx["number"].startswith("D-2026-")
    assert ctx["title"] == "Maintenance technique et accompagnement du site web"

    # Devis -> date de validité = émission + 1 mois calendrier par défaut.
    assert ctx["due_label"] == "Date de validité"
    assert ctx["issue_date"] == "09/06/2026"
    assert ctx["due_date"] == "09/07/2026"

    # Émetteur : la raison sociale devient le nom, l'utilisateur le contact
    assert ctx["emitter"]["name"] == "SARFATI Charles-Henri EI"
    assert ctx["emitter"]["contact"] == "Charles SARFATI"
    assert "1007 Lausanne" in ctx["emitter"]["address_lines"]
    assert "Suisse" in ctx["emitter"]["address_lines"]

    # Émetteur : SIRET et N° TVA exposés
    assert ctx["emitter"]["siret"] == "90123456700019"
    assert ctx["emitter"]["vat_number"] == "CHE123456789"

    # Client : adresse détaillée reconstruite + SIRET + N° TVA
    assert ctx["client"]["name"] == "CPTS MONTREUIL"
    assert ctx["client"]["siret"] == "92338767400016"
    assert ctx["client"]["vat_number"] == "FR92338767400016"
    assert "12 rue de Paris" in ctx["client"]["address_lines"]
    assert "93100 Montreuil" in ctx["client"]["address_lines"]
    assert "France" in ctx["client"]["address_lines"]

    # Lignes : description multi-lignes -> bullets ; mono-ligne -> note
    assert len(ctx["items"]) == 2
    assert ctx["items"][0]["bullets"] and len(ctx["items"][0]["bullets"]) == 3
    assert ctx["items"][0]["note"] is None
    assert ctx["items"][0]["amount"] == f"400,00{NBSP}€"
    assert ctx["items"][1]["bullets"] == []
    assert ctx["items"][1]["note"] == "Cette prestation est limitée à un volume de 12 heures."

    # Total formaté FR avec espace insécable
    assert ctx["total_label"] == "Total HT"
    assert ctx["total"] == f"1{NBSP}200,00{NBSP}€"
    assert ctx["tva_note"] == "TVA non applicable, art. 293 B du CGI"

    # Bloc "Bon pour accord" présent sur un devis
    assert ctx["show_accord"] is True


def test_build_context_facture():
    ctx = build_context(_load("facture.json"))

    assert ctx["doc_type"] == "Facture"
    assert ctx["number"].startswith("F-2026-")
    assert ctx["title"] == "Développement application web"

    # Facture -> échéance depuis dueDate (ISO horodaté)
    assert ctx["due_label"] == "Date d’échéance"
    assert ctx["issue_date"] == "10/06/2026"
    assert ctx["due_date"] == "10/07/2026"

    assert ctx["emitter"]["name"] == "JD Studio"
    assert ctx["client"]["name"] == "Acme Corp"

    assert ctx["total"] == f"2{NBSP}500,00{NBSP}€"

    # Pas de "Bon pour accord" sur une facture
    assert ctx["show_accord"] is False


def test_currency_is_applied_to_every_amount():
    payload = _load("facture.json")
    payload["currency"] = "CHF"
    ctx = build_context(payload)
    assert ctx["currency"] == "CHF"
    assert ctx["items"][0]["unit_price"].endswith(f"{NBSP}CHF")
    assert ctx["items"][0]["amount"].endswith(f"{NBSP}CHF")
    assert ctx["total"].endswith(f"{NBSP}CHF")


def test_facture_echeance_fallback():
    payload = _load("facture.json")
    payload["document"]["dueDate"] = None
    payload["document"]["due"] = None
    ctx = build_context(payload)
    assert ctx["due_date"] == "À réception"


def test_emitter_toggles_hide_fields():
    payload = _load("devis.json")
    payload["settings"].update({
        "showSiret": False,
        "showVatNumber": False,
        "showAddress": False,
        "showEmail": False,
        "showPhone": False,
    })
    ctx = build_context(payload)

    assert ctx["emitter"]["siret"] is None
    assert ctx["emitter"]["vat_number"] is None
    assert ctx["emitter"]["address_lines"] == []
    assert ctx["emitter"]["email"] is None
    assert ctx["emitter"]["phone"] is None

    # Les interrupteurs émetteur ne masquent pas les informations du client.
    assert ctx["client"]["siret"] == "92338767400016"
    assert ctx["client"]["vat_number"] == "FR92338767400016"


def test_emitter_fields_visible_by_default():
    # Sans interrupteurs explicites, tout reste visible (compatibilité).
    payload = _load("devis.json")
    payload["settings"].pop("showSiret", None)
    payload["settings"].pop("showVatNumber", None)
    ctx = build_context(payload)
    assert ctx["emitter"]["siret"] == "90123456700019"
    assert ctx["emitter"]["vat_number"] == "CHE123456789"


def test_title_is_never_the_number_when_no_subtitle():
    # Régression : sans objet, le titre retombait sur « Devis D-... » et le
    # numéro apparaissait deux fois. Désormais le titre est vide.
    payload = _load("devis.json")
    payload["document"]["subtitle"] = ""
    ctx = build_context(payload)
    assert ctx["title"] is None
    assert ctx["number"] == "D-2026-0013"


def test_title_hidden_when_show_subtitle_false():
    payload = _load("devis.json")
    payload["document"]["showSubtitle"] = False
    ctx = build_context(payload)
    assert ctx["title"] is None


def test_validity_modes():
    payload = _load("devis.json")

    # À réception (0 jour)
    payload["document"]["validityDays"] = 0
    payload["document"]["validityDate"] = None
    assert build_context(payload)["due_date"] == "À réception"

    # 1 semaine = date d'émission + 7 jours.
    payload["document"]["date"] = "2026-07-10"
    payload["document"]["validityDays"] = 7
    payload["document"]["validityMonths"] = None
    assert build_context(payload)["due_date"] == "17/07/2026"

    # 1 mois = mois calendrier, pas 30 jours.
    payload["document"]["validityDays"] = None
    payload["document"]["validityMonths"] = 1
    payload["document"]["validityDate"] = None
    assert build_context(payload)["due_date"] == "10/08/2026"

    # Fin de mois : si le jour n'existe pas dans le mois cible, dernier jour.
    payload["document"]["date"] = "2026-01-31"
    assert build_context(payload)["due_date"] == "28/02/2026"

    # Personnalisé : date explicite
    payload["document"]["date"] = "2026-07-10"
    payload["document"]["validityMonths"] = None
    payload["document"]["validityDate"] = "2026-08-31"
    assert build_context(payload)["due_date"] == "31/08/2026"

    # Devis ancien (aucune info) : repli 1 mois
    payload["document"]["date"] = "2026-06-09"
    payload["document"]["validityDays"] = None
    payload["document"]["validityMonths"] = None
    payload["document"]["validityDate"] = None
    assert build_context(payload)["due_date"] == "09/07/2026"


def test_line_unit_passthrough():
    payload = _load("devis.json")
    payload["document"]["lines"][0]["unit"] = "Heure"
    ctx = build_context(payload)
    assert ctx["items"][0]["unit"] == "Heure"
    # Le service PDF reçoit déjà le libellé à afficher ; unité absente -> repli texte.
    payload["document"]["lines"][0]["unit"] = None
    assert build_context(payload)["items"][0]["unit"] == "Forfait"


def test_logo_bank_footer_passthrough():
    payload = _load("devis.json")
    payload["logo"] = "data:image/png;base64,AAAA"
    payload["footer"] = "Merci de votre confiance"
    payload["bank"] = {"name": "PostFinance", "iban": "CH93 0076 2011 6238 5295 7", "bic": "POFICHBEXXX"}
    ctx = build_context(payload)
    assert ctx["logo"].startswith("data:image/png")
    assert ctx["footer"] == "Merci de votre confiance"
    assert ctx["bank"]["iban"].startswith("CH93")


def test_client_reference_devis_only():
    payload = _load("devis.json")
    assert build_context(payload)["client_reference"] is None
    payload["document"]["clientReference"] = "  CMD-4521 "
    assert build_context(payload)["client_reference"] == "CMD-4521"
    facture = _load("facture.json")
    facture["document"]["clientReference"] = "CMD-4521"
    assert build_context(facture)["client_reference"] is None


# PDF-03 (audit de décembre 2026) : le montant de ligne était recalculé en
# nombres à virgule et arrondi « au pair ». 1,5 h à 33,35 donnait 50,02 sur la
# ligne alors que le backend totalisait 50,03.
def test_line_amount_comes_from_the_backend():
    payload = _load("facture.json")
    payload["currency"] = "CHF"
    payload["document"]["lines"] = [
        {"label": "Conseil", "quantity": 1.5, "unitPrice": 33.35, "amount": 50.03, "unit": "Heure"},
        # Un montant fourni fait foi, même s'il diffère du produit recalculé.
        {"label": "Forfait négocié", "quantity": 3, "unitPrice": 33.33, "amount": 100, "unit": "Forfait"},
    ]
    ctx = build_context(payload)
    assert [item["amount"] for item in ctx["items"]] == [f"50,03{NBSP}CHF", f"100,00{NBSP}CHF"]
    # Sans bloc TVA, le total de repli est la somme des montants imprimés.
    payload.pop("vat", None)
    assert build_context(payload)["total"] == f"150,03{NBSP}CHF"


def test_line_amount_without_backend_value_rounds_half_up():
    payload = _load("facture.json")
    payload["currency"] = "CHF"
    payload.pop("vat", None)
    payload["document"]["lines"] = [
        {"label": "Conseil", "quantity": 1.5, "unitPrice": 33.35},
        {"label": "Demi-centime", "quantity": 2.5, "unitPrice": 0.01},
        {"label": "Remise", "quantity": 1.5, "unitPrice": -33.35},
    ]
    ctx = build_context(payload)
    assert [item["amount"] for item in ctx["items"]] == [
        f"50,03{NBSP}CHF", f"0,03{NBSP}CHF", f"-50,03{NBSP}CHF",
    ]
    assert ctx["total"] == f"0,03{NBSP}CHF"


def test_money_rounds_half_up_not_to_even():
    from format_fr import format_money, round_money

    assert format_money(0.025, currency="CHF") == f"0,03{NBSP}CHF"
    assert format_money(0.035, currency="CHF") == f"0,04{NBSP}CHF"
    assert format_money(-0.025, currency="CHF") == f"-0,03{NBSP}CHF"
    assert str(round_money("50.025")) == "50.03"
