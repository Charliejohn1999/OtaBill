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

    # Devis -> date de validité = émission + 30 jours
    assert ctx["due_label"] == "Date de validité"
    assert ctx["issue_date"] == "09/06/2026"
    assert ctx["due_date"] == "09/07/2026"

    # Émetteur : la raison sociale devient le nom, l'utilisateur le contact
    assert ctx["emitter"]["name"] == "SARFATI Charles-Henri EI"
    assert ctx["emitter"]["contact"] == "Charles SARFATI"
    assert "1007 Lausanne" in ctx["emitter"]["address_lines"]
    assert "Suisse" in ctx["emitter"]["address_lines"]

    # Client
    assert ctx["client"]["name"] == "CPTS MONTREUIL"
    assert ctx["client"]["siret"] == "92338767400016"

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


def test_facture_echeance_fallback():
    payload = _load("facture.json")
    payload["document"]["dueDate"] = None
    payload["document"]["due"] = None
    ctx = build_context(payload)
    assert ctx["due_date"] == "À réception"
