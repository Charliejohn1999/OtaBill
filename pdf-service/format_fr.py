"""
Formatage français des montants, quantités et dates pour le template OtaBill.

Le template reçoit des chaînes **déjà formatées** (cf. README/pdf-spec). On reste
maître de l'affichage côté serveur : séparateur de milliers et espace avant le
symbole monétaire en espace insécable (U+00A0), décimale virgule, dates JJ/MM/AAAA.
"""

from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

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


def to_decimal(value) -> Decimal:
    """Nombre du payload en décimal exact (jamais de flottant binaire)."""
    return _to_decimal(value)


def round_money(value, decimals: int = 2) -> Decimal:
    """Arrondi commercial : demi-centime vers le haut (en valeur absolue),
    comme `roundSigned` côté backend. `Decimal.quantize` arrondit « au pair »
    par défaut (0,025 -> 0,02), ce qui décalait une ligne d'un centime."""
    return _to_decimal(value).quantize(Decimal(10) ** -decimals, rounding=ROUND_HALF_UP)


MONEY_SYMBOLS = {"CHF": "CHF", "EUR": "€", "USD": "$", "GBP": "£"}


def format_money(value, *, currency: str = "EUR", decimals: int = 2) -> str:
    """1200 -> '1 200,00 €' (espaces insécables, virgule décimale)."""
    quantized = round_money(value, decimals)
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
    symbol = MONEY_SYMBOLS.get(currency)
    if symbol is None:
        raise ValueError(f"Devise non prise en charge: {currency!r}")
    return f"{sign}{body}{NBSP}{symbol}"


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


def _parse_date(value):
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    iso_candidate = str(value).replace("Z", "").split("T")[0].split(" ")[0]
    for fmt in _DATE_INPUT_FORMATS:
        try:
            return datetime.strptime(iso_candidate, fmt).date()
        except ValueError:
            continue
    return None


def format_date(value, *, fallback: str = "") -> str:
    """Formate une date en JJ/MM/AAAA.

    Accepte un datetime/date, un ISO 8601 ('2026-06-09', '2026-06-09T00:00:00Z'),
    ou une chaîne déjà française qu'on laisse passer telle quelle. None -> fallback.
    """
    if value is None or value == "":
        return fallback
    parsed = _parse_date(value)
    if parsed:
        return parsed.strftime("%d/%m/%Y")
    # déjà formaté JJ/MM/AAAA ou texte libre ("À réception") -> passthrough
    return str(value).strip()


def add_days(value, days: int, *, fallback: str = "") -> str:
    """Renvoie (date + N jours) en JJ/MM/AAAA, ou fallback si non parsable."""
    base = _parse_date(value)
    if base is None:
        return fallback
    return (base + timedelta(days=days)).strftime("%d/%m/%Y")


def _days_in_month(year: int, month: int) -> int:
    if month == 12:
        next_month = date(year + 1, 1, 1)
    else:
        next_month = date(year, month + 1, 1)
    return (next_month - timedelta(days=1)).day


def add_months(value, months: int, *, fallback: str = "") -> str:
    """Renvoie (date + N mois calendaires) en JJ/MM/AAAA.

    Exemple métier : 10/07/2026 + 1 mois -> 10/08/2026. Si le jour n'existe
    pas dans le mois cible, on utilise le dernier jour du mois cible.
    """
    base = _parse_date(value)
    if base is None:
        return fallback
    total_month = base.month - 1 + int(months)
    year = base.year + total_month // 12
    month = total_month % 12 + 1
    day = min(base.day, _days_in_month(year, month))
    return date(year, month, day).strftime("%d/%m/%Y")
