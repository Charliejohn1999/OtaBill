"""
Formatage français des montants, quantités et dates pour le template OtaBill.

Le template reçoit des chaînes **déjà formatées** (cf. README/pdf-spec). On reste
maître de l'affichage côté serveur : séparateur de milliers et espace avant le
symbole monétaire en espace insécable (U+00A0), décimale virgule, dates JJ/MM/AAAA.
"""

from datetime import date, datetime
from decimal import Decimal, InvalidOperation

NBSP = " "  # espace insécable


def _to_decimal(value) -> Decimal:
    if isinstance(value, Decimal):
        return value
    if isinstance(value, (int, float)):
        return Decimal(str(value))
    if isinstance(value, str):
        # tolère "1 200,50" ou "1200.50"
        cleaned = value.replace(NBSP, "").replace(" ", "").replace(",", ".")
        return Decimal(cleaned)
    raise InvalidOperation(f"Montant invalide: {value!r}")


def format_money(value, *, symbol: str = "€", decimals: int = 2) -> str:
    """1200 -> '1 200,00 €' (espaces insécables, virgule décimale)."""
    amount = _to_decimal(value)
    quantized = amount.quantize(Decimal(10) ** -decimals)
    sign = "-" if quantized < 0 else ""
    digits = f"{abs(quantized):.{decimals}f}"
    int_part, _, frac_part = digits.partition(".")
    # groupes de milliers séparés par espace insécable
    groups = []
    while len(int_part) > 3:
        groups.insert(0, int_part[-3:])
        int_part = int_part[:-3]
    groups.insert(0, int_part)
    grouped = NBSP.join(groups)
    body = f"{grouped},{frac_part}" if decimals else grouped
    return f"{sign}{body}{NBSP}{symbol}" if symbol else f"{sign}{body}"


def format_qty(value) -> str:
    """1 -> '1' ; 1.5 -> '1,5' (entier sans décimale, sinon virgule)."""
    amount = _to_decimal(value)
    if amount == amount.to_integral_value():
        return str(int(amount))
    text = format(amount.normalize(), "f")
    return text.replace(".", ",")


_DATE_INPUT_FORMATS = (
    "%Y-%m-%d",
    "%Y/%m/%d",
    "%d/%m/%Y",
    "%d-%m-%Y",
)


def format_date(value, *, fallback: str = "") -> str:
    """Formate une date en JJ/MM/AAAA.

    Accepte un datetime/date, un ISO 8601 ('2026-06-09', '2026-06-09T00:00:00Z'),
    ou une chaîne déjà française qu'on laisse passer telle quelle. None -> fallback.
    """
    if value is None or value == "":
        return fallback
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, date):
        return value.strftime("%d/%m/%Y")
    text = str(value).strip()
    # ISO avec horodatage : on tronque sur la partie date
    iso_candidate = text.replace("Z", "").split("T")[0].split(" ")[0]
    for fmt in _DATE_INPUT_FORMATS:
        try:
            parsed = datetime.strptime(iso_candidate, fmt)
            return parsed.strftime("%d/%m/%Y")
        except ValueError:
            continue
    # déjà formaté JJ/MM/AAAA ou texte libre ("À réception") -> passthrough
    return text


def add_days(value, days: int, *, fallback: str = "") -> str:
    """Renvoie (date + N jours) en JJ/MM/AAAA, ou fallback si non parsable."""
    if value is None or value == "":
        return fallback
    base = None
    if isinstance(value, (datetime, date)):
        base = value if isinstance(value, date) else value.date()
    else:
        iso_candidate = str(value).replace("Z", "").split("T")[0].split(" ")[0]
        for fmt in _DATE_INPUT_FORMATS:
            try:
                base = datetime.strptime(iso_candidate, fmt).date()
                break
            except ValueError:
                continue
    if base is None:
        return fallback
    from datetime import timedelta

    return (base + timedelta(days=days)).strftime("%d/%m/%Y")
