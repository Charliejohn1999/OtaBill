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


def qr_bill_svg(spec: dict) -> str | None:
    """Rend la partie paiement en SVG, ou None si la spec est inutilisable."""
    if not spec or spec.get("type") != "qr_bill":
        return None
    try:
        bill = QRBill(
            account=spec["account"],
            creditor=spec["creditor"],
            amount=spec.get("amount"),
            currency=spec.get("currency") or "CHF",
            reference_number=spec.get("reference") or None,
            additional_information=spec.get("additionalInformation") or None,
            debtor=spec.get("debtor") or None,
            language=spec.get("language") or "fr",
        )
        out = StringIO()
        bill.as_svg(out)
        return out.getvalue()
    except Exception:  # noqa: BLE001 — le rendu du document prime sur le QR
        logger.exception("QR-facture ignorée : spec invalide")
        return None
