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
from base64 import b64decode
from urllib.parse import unquote, urlparse
from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML
from weasyprint.urls import URLFetcherResponse

TEMPLATES_DIR = Path(__file__).parent / "templates"

# Thème actif unique. La personnalisation vient du payload (`style.brand`,
# décorations, sections, logo, RIB, mentions), pas d'un second moteur/modèle.
THEMES = {
    "default": {
        "brand": "#1A73E8", "brand_text": "#FFFFFF",
        "decor": "#D2D9E3", "decor_fill": "#E4EBF4",
    },
}


def safe_url_fetcher(url: str):
    """Autorise uniquement les data URI d'image et les polices embarquées.

    Les schémas réseau sont interdits afin qu'un logo ou du CSS utilisateur ne
    puisse transformer WeasyPrint en client SSRF. Les fichiers locaux sont
    limités au répertoire versionné des templates.
    """
    parsed = urlparse(url)
    if parsed.scheme == "data":
        header, separator, encoded = parsed.path.partition(",")
        media_type = header.split(";", 1)[0].lower()
        if media_type not in {"image/png", "image/jpeg", "image/webp"}:
            raise ValueError("Seules les images PNG, JPEG et WebP embarquées sont autorisées.")
        if not separator or ";base64" not in header.lower():
            raise ValueError("L'image PDF doit être une data URI base64.")
        return URLFetcherResponse(url, b64decode(encoded, validate=True), {"Content-Type": media_type})
    if parsed.scheme == "file":
        requested = Path(unquote(parsed.path)).resolve()
        root = TEMPLATES_DIR.resolve()
        try:
            requested.relative_to(root)
            inside_templates = True
        except ValueError:
            inside_templates = False
        if requested.is_file() and inside_templates and requested.suffix.lower() in {".ttf", ".otf", ".woff", ".woff2"}:
            mime = {
                ".ttf": "font/ttf", ".otf": "font/otf",
                ".woff": "font/woff", ".woff2": "font/woff2",
            }[requested.suffix.lower()]
            return URLFetcherResponse(url, requested.read_bytes(), {"Content-Type": mime})
    raise ValueError(f"Ressource PDF externe interdite: {parsed.scheme or 'chemin local'}")


def _render_html(context: dict, theme: str = "default") -> str:
    """Rend le template Jinja en HTML, thème injecté (WeasyPrint ne résout pas
    var(--…) dans les <svg> : les couleurs des motifs passent par {{ theme.* }})."""
    env = Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        # The template ends in .html.j2: extension-based selection would
        # silently disable escaping. Only server-generated QR SVG is trusted.
        autoescape=True,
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
    return HTML(string=html_str, base_url=str(TEMPLATES_DIR), url_fetcher=safe_url_fetcher).write_pdf()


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

