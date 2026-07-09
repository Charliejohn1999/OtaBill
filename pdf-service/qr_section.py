"""
Section paiement QR-facture suisse (spec SIX).

Le backend envoie une spec `paymentSection` de type `qr_bill` (construite par
le Country Pack CH) ; ce module la transforme en SVG de partie paiement
(récépissé + section paiement, 210 × 105 mm) via la librairie `qrbill`.

Un échec de génération ne doit JAMAIS faire échouer le rendu du document :
le backend valide en amont, et en dernier recours le PDF sort sans section QR.
"""

import logging
from io import StringIO

from qrbill import QRBill

logger = logging.getLogger("uvicorn.error")


def _split_postal_city(line2: str | None) -> tuple[str | None, str | None]:
    text = (line2 or "").strip()
    if not text:
        return None, None
    parts = text.split(maxsplit=1)
    if len(parts) == 1:
        return parts[0], None
    return parts[0], parts[1]


def _qrbill_party(party: dict | None) -> dict | None:
    """Convertit l'adresse OtaBill line1/line2 vers le format attendu par qrbill.

    `qrbill.QRBill` attend des clés structurées comme `pcode` et `city`.
    Le Country Pack garde volontairement une spec simple `line1` + `line2`
    pour le domaine ; l'adaptation à la librairie reste ici, au bord PDF.
    """
    if not party:
        return None

    name = (party.get("name") or "").strip()
    pcode = (party.get("pcode") or party.get("postalCode") or "").strip() or None
    city = (party.get("city") or "").strip() or None
    if not pcode or not city:
        parsed_pcode, parsed_city = _split_postal_city(party.get("line2"))
        pcode = pcode or parsed_pcode
        city = city or parsed_city

    if not name or not pcode or not city:
        return None

    result = {
        "name": name,
        "pcode": pcode,
        "city": city,
        "country": (party.get("country") or "CH").strip() or "CH",
    }
    street = (party.get("street") or party.get("line1") or "").strip()
    if street:
        result["street"] = street
    return result


def qr_bill_svg(spec: dict) -> str | None:
    """Rend la partie paiement en SVG, ou None si la spec est inutilisable."""
    if not spec or spec.get("type") != "qr_bill":
        return None

    creditor = _qrbill_party(spec.get("creditor"))
    if not creditor:
        logger.warning("QR-facture ignorée : créancier incomplet")
        return None

    debtor = _qrbill_party(spec.get("debtor"))
    try:
        bill = QRBill(
            account=spec["account"],
            creditor=creditor,
            amount=spec.get("amount"),
            currency=spec.get("currency") or "CHF",
            reference_number=spec.get("reference") or None,
            additional_information=spec.get("additionalInformation") or None,
            debtor=debtor,
            language=spec.get("language") or "fr",
        )
        out = StringIO()
        bill.as_svg(out)
        return out.getvalue()
    except Exception:  # noqa: BLE001 — le rendu du document prime sur le QR
        logger.exception("QR-facture ignorée : spec invalide")
        return None
