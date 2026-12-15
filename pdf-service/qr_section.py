"""
Section paiement QR-facture suisse (spec SIX).

Le backend envoie une spec `paymentSection` de type `qr_bill` (construite par
le Country Pack CH) ; ce module la transforme en SVG de partie paiement
(récépissé + section paiement, 210 × 105 mm) via la librairie `qrbill`.

Une section absente reste autorisée. En revanche, une section explicitement
fournie mais invalide fait échouer le rendu : une facture ne doit jamais être
émise silencieusement sans son moyen de paiement.
"""

import logging
from io import StringIO

from qrbill import QRBill

logger = logging.getLogger("uvicorn.error")


class QRBillValidationError(ValueError):
    pass


def _legacy_postal_city(line2: str | None) -> tuple[str | None, str | None]:
    """Ancien format `line2` (« 1000 Lausanne ») : coupe au premier espace.

    Conservé pour les specs d'un backend antérieur à la séparation des champs
    (fenêtre de déploiement). Un code postal avec espace y est mal découpé :
    le backend courant envoie `postalCode` et `city`, jamais `line2`.
    """
    text = (line2 or "").strip()
    if not text:
        return None, None
    parts = text.split(maxsplit=1)
    if len(parts) == 1:
        return parts[0], None
    return parts[0], parts[1]


def _qrbill_party(party: dict | None) -> dict | None:
    """Convertit une adresse OtaBill vers le format attendu par qrbill.

    Le Country Pack envoie une adresse structurée : `name`, `street`,
    `postalCode`, `city`, `country`. Le code postal et la ville ne sont jamais
    déduits l'un de l'autre. Retourne None si l'adresse est absente ou
    incomplète ; l'appelant décide si c'est acceptable.
    """
    if not party:
        return None

    name = (party.get("name") or "").strip()
    pcode = (party.get("postalCode") or party.get("pcode") or "").strip() or None
    city = (party.get("city") or "").strip() or None
    if not pcode and not city and party.get("line2"):
        pcode, city = _legacy_postal_city(party.get("line2"))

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
    """Rend la partie paiement en SVG ; une spec fournie doit être valide."""
    if not spec:
        return None
    if spec.get("type") != "qr_bill":
        raise QRBillValidationError("Type de section paiement non pris en charge.")

    creditor = _qrbill_party(spec.get("creditor"))
    if not creditor:
        raise QRBillValidationError("Créancier QR incomplet.")

    # Un débiteur fourni mais inutilisable n'est jamais retiré en silence : la
    # facture partirait sans le nom du payeur dans la partie paiement.
    debtor = _qrbill_party(spec.get("debtor"))
    if spec.get("debtor") and not debtor:
        raise QRBillValidationError("Débiteur QR incomplet.")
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
    except Exception as exc:  # noqa: BLE001 — adaptation d'une bibliothèque tierce
        logger.exception("QR-facture invalide : rendu refusé")
        raise QRBillValidationError(f"QR-facture invalide: {exc}") from exc
