"""
Rendu d'un devis/facture OtaBill en PDF via WeasyPrint.

Usage:
    python render.py                      # rend l'exemple -> out/devis.pdf
    from render import render_pdf         # à intégrer dans OtaBill

Le template attend un dict `context` (voir SAMPLE plus bas).
Pour la facture : doc_type="Facture", number="F-2026-XXXX",
due_label="Date d'échéance", due_date="À réception".
"""

from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape
from weasyprint import HTML

TEMPLATES_DIR = Path(__file__).parent / "templates"

# Thèmes disponibles (bleu par défaut, navy "Épuré")
THEMES = {
    "default": {
        "brand": "#1A73E8", "brand_text": "#FFFFFF",
        "decor": "#D2D9E3", "decor_fill": "#E4EBF4",
    },
    "epure": {  # navy "Épuré"
        "brand": "#1B2A4A", "brand_text": "#FFFFFF",
        "row": "#F2F4F8", "decor": "#C9D2E0", "decor_fill": "#E6EAF2",
    },
}


def _render_html(context: dict, theme: str = "default") -> str:
    """Rend le template Jinja en HTML, thème injecté (WeasyPrint ne résout pas
    var(--…) dans les <svg> : les couleurs des motifs passent par {{ theme.* }})."""
    env = Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=select_autoescape(["html", "xml"]),
    )
    ctx = dict(context)
    ctx.setdefault("theme", THEMES.get(theme, THEMES["default"]))
    ctx.setdefault("style", {})
    ctx.setdefault("mentions", {})
    return env.get_template("devis.html.j2").render(**ctx)


def render_pdf_bytes(context: dict, theme: str = "default") -> bytes:
    """Génère le PDF en mémoire et renvoie ses octets (pour le microservice HTTP)."""
    html_str = _render_html(context, theme)
    # base_url = dossier des templates pour résoudre fonts/*.ttf
    return HTML(string=html_str, base_url=str(TEMPLATES_DIR)).write_pdf()


def render_pdf(context: dict, out_path: str, theme: str = "default") -> str:
    """Génère le PDF et renvoie le chemin de sortie."""
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "wb") as fh:
        fh.write(render_pdf_bytes(context, theme))
    return out_path


SAMPLE = {
    "doc_type": "Devis",
    "number": "D-2026-0013",
    "title": "Maintenance technique et accompagnement du site web",
    "issue_date": "09/06/2026",
    "due_label": "Date de validité",
    "due_date": "09/07/2026",
    "emitter": {
        "name": "SARFATI Charles-Henri EI",
        "contact": "Charles SARFATI",
        "email": "sarfaticharlie@gmail.com",
        "phone": "+33 6 26 15 95 93",
        "address_lines": ["42 Avenue de cour", "1007 Lausanne, Suisse"],
    },
    "client": {
        "name": "CPTS MONTREUIL",
        "address_lines": ["18 RUE DE VINCENNES", "93100 MONTREUIL France"],
        "siret": "92338767400016",
    },
    "items": [
        {
            "num": 1,
            "title": "Maintenance et sécurité",
            "subtitle": "Prestation de service",
            "bullets": [
                "Surveillance des performances et de l\u2019état du site (temps de chargement, disponibilité)",
                "Mises à jour du cœur WordPress",
                "Mises à jour des extensions et du thème",
                "Corrections de bugs bloquants",
                "Sauvegardes régulières",
                "Restauration du site en cas de dysfonctionnement",
            ],
            "unit": "Forfait", "qty": 1, "unit_price": "400,00 €", "amount": "400,00 €",
        },
        {
            "num": 2,
            "title": "Support et accompagnement opérationnel (forfait 1,5 jour / 12 h)",
            "subtitle": "Prestation de service",
            "bullets": [
                "Rédaction et échanges par email liés au projet",
                "Réponses aux questions fonctionnelles et techniques",
                "Appels et visioconférences",
                "Ajustements mineurs de contenu et de design sur les pages existantes",
                "Corrections et améliorations légères liées à l\u2019usage du site",
            ],
            "note": "Cette prestation est limitée à un volume de 12 heures. Toute demande "
                    "dépassant ce périmètre fera l\u2019objet d\u2019un devis complémentaire.",
            "unit": "Forfait", "qty": 1, "unit_price": "800,00 €", "amount": "800,00 €",
        },
    ],
    "total_label": "Total HT",
    "total": "1 200,00 €",
    "tva_note": "TVA non applicable, art. 293 B du CGI",
    "payment": {
        "delay_label": "Délai de paiement", "delay": "30 jours",
        "escompte_label": "Escompte", "escompte": "Pas d\u2019escompte en cas de paiement anticipé",
    },
    "show_accord": True,
}


if __name__ == "__main__":
    out = render_pdf(SAMPLE, "out/devis.pdf", theme="default")
    print("PDF généré :", out)
