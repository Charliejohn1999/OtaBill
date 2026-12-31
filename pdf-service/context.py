"""
Mapper Prisma -> context du template OtaBill.

`build_context(payload)` transforme un enregistrement (devis ou facture) tel que
sérialisé par le backend Fastify en dict attendu par `templates/devis.html.j2`.
Tous les montants/dates sont formatés ici (FR) : le template ne formate rien.

Forme du payload (cf. backend/src/services/pdfService.ts) :
{
  "docType": "devis" | "facture",
  "document": { number, date, amount, payment, legal, subtitle, showSubtitle,
                clientReference? (devis),
                dueDate?, due?, validityDays?, validityMonths?, sourceQuote?,
                lines: [{ label, description, quantity, unitPrice, amount, unit? }] },
  "client":  { name, contact?, email?, phone?, address?, postalCode?, city?,
               country?, siret?, vatNumber?, addressLines? },
  "emitter": { name, company?, contact?, email?, phone?, address?, postalCode?,
               city?, country?, siret?, vatNumber? },
  "settings": { vatMention?, showVatMention?, approvalMention?,
                showApprovalMention?, paymentTerms?,
                paymentLabels?: { delay, earlyPayment?: { label, text } },
                showEmail?, showPhone?, showAddress?, showSiret?, showVatNumber? }
}
"""

from decimal import Decimal

from format_fr import format_date, format_money, format_qty, add_days, add_months, round_money, to_decimal
from qr_section import qr_bill_svg

DEFAULT_VALIDITY_MONTHS = 1
DEFAULT_UNIT = "Forfait"
DEFAULT_VAT_MENTION = "TVA non applicable, art. 293 B du CGI"
DEFAULT_PAYMENT_DELAY_LABEL = "Délai de paiement"


def _non_empty(*parts) -> list:
    """Joint des morceaux non vides en une ligne d'adresse propre."""
    return [p for p in (str(x).strip() if x is not None else "" for x in parts) if p]


def _address_lines(source: dict) -> list:
    """Construit des lignes d'adresse propres à partir des champs bruts."""
    lines = []
    raw_address = (source.get("address") or "").strip()
    if raw_address:
        lines.extend(line.strip() for line in raw_address.splitlines() if line.strip())
    city_line = " ".join(_non_empty(source.get("postalCode"), source.get("city")))
    if city_line:
        lines.append(city_line)
    if source.get("country"):
        lines.append(str(source["country"]).strip())
    return lines


def _emitter_block(emitter: dict, settings: dict) -> dict:
    emitter = emitter or {}
    settings = settings or {}
    company = (emitter.get("company") or "").strip()
    user_name = (emitter.get("name") or "").strip()
    if company:
        name, contact = company, user_name
    else:
        name, contact = user_name, (emitter.get("contact") or "").strip()

    # Les interrupteurs « Coordonnées émetteur » (Réglages > Documents PDF)
    # pilotent l'affichage. Absent -> visible (compatibilité ascendante).
    show_address = settings.get("showAddress", True)
    show_email = settings.get("showEmail", True)
    show_phone = settings.get("showPhone", True)
    show_siret = settings.get("showSiret", True)
    show_vat = settings.get("showVatNumber", True)

    return {
        "name": name,
        "contact": contact or None,
        "email": (emitter.get("email") or None) if show_email else None,
        "phone": (emitter.get("phone") or None) if show_phone else None,
        "address_lines": _address_lines(emitter) if show_address else [],
        "siret": (emitter.get("siret") or None) if show_siret else None,
        # Libellé fourni par le backend selon le pays (« N° IDE », « N° SIRET »).
        "id_label": emitter.get("idLabel") or "N° d'identification",
        "vat_number": (emitter.get("vatNumber") or None) if show_vat else None,
    }


def _client_block(client: dict) -> dict:
    client = client or {}
    address_lines = client.get("addressLines")
    if not address_lines:
        address_lines = _address_lines(client)
        if not address_lines:
            # Repli sur la ville seule si aucune adresse détaillée n'est saisie.
            address_lines = _non_empty(client.get("city"))
    return {
        "name": client.get("name") or "",
        "address_lines": list(address_lines),
        "siret": client.get("siret") or None,
        "id_label": client.get("idLabel") or "N° d'identification",
        "vat_number": client.get("vatNumber") or None,
    }


def _parse_description(description) -> tuple:
    """Découpe une description multi-lignes en (bullets, note).

    Plusieurs lignes -> liste à puces ; une seule ligne -> note (paragraphe).
    Les puces décoratives en tête de ligne (•, -, *) sont retirées.
    """
    text = (description or "").strip()
    if not text:
        return [], None
    lines = []
    for raw in text.splitlines():
        cleaned = raw.strip().lstrip("-*•–— ").strip()
        if cleaned:
            lines.append(cleaned)
    if not lines:
        return [], None
    if len(lines) == 1:
        return [], lines[0]
    return lines, None


def _line_amount(line: dict, qty: Decimal, unit_price: Decimal) -> Decimal:
    """Montant d'une ligne, au centime.

    Le backend l'envoie déjà calculé (`amount`, en entiers avec son arrondi
    commercial) : on l'imprime tel quel, sans refaire la multiplication, pour
    que la colonne « Montant » et le total ne diffèrent jamais d'un centime
    (audit de décembre 2026, PDF-03). Sans `amount` (ancien appelant), le
    produit est calculé en décimal exact et arrondi au demi-centime supérieur,
    comme le backend, jamais « au pair ».
    """
    provided = line.get("amount")
    if provided is not None:
        return round_money(provided)
    return round_money(qty * unit_price)


def _items_block(lines: list, currency: str) -> tuple:
    items = []
    total = Decimal(0)
    for idx, line in enumerate(lines or [], start=1):
        qty = to_decimal(line.get("quantity") or 0)
        unit_price = to_decimal(line.get("unitPrice") or 0)
        amount = _line_amount(line, qty, unit_price)
        total += amount
        bullets, note = _parse_description(line.get("description"))
        items.append({
            "num": idx,
            "title": line.get("label") or "",
            "subtitle": line.get("subtitle") or None,
            "bullets": bullets,
            "note": note,
            "unit": line.get("unit") or DEFAULT_UNIT,
            "qty": format_qty(qty),
            "unit_price": format_money(unit_price, currency=currency),
            "amount": format_money(amount, currency=currency),
        })
    return items, total


def _is_vat_exempt(mention: str) -> bool:
    text = (mention or "").lower()
    return "293 b" in text or "non applicable" in text


def _total_rows(vat: dict, fallback_label: str, fallback_total: str, currency: str) -> tuple:
    """Lignes de la barre de total + note TVA.

    `vat` (calculé par le backend) pilote l'affichage : la détection du régime
    ne se fait plus par recherche de "293 B" dans le texte.
    Retour : (rows, tva_note) où rows = [{"label", "value", "emphasis"}].
    """
    if not vat:
        return [{"label": fallback_label, "value": fallback_total, "emphasis": True}], ""

    totals = vat.get("totals") or {}
    by_rate = totals.get("byRate") or []
    if vat.get("exempt") or not by_rate:
        return (
            [{"label": "Total", "value": format_money(totals.get("total", 0), currency=currency), "emphasis": True}],
            vat.get("mention") or "",
        )

    rows = [{"label": "Total HT", "value": format_money(totals.get("net", 0), currency=currency), "emphasis": False}]
    for entry in by_rate:
        rows.append({
            "label": entry.get("label") or "TVA",
            "value": format_money(entry.get("amount", 0), currency=currency),
            "emphasis": False,
        })
    rows.append({"label": "Total TTC", "value": format_money(totals.get("total", 0), currency=currency), "emphasis": True})
    return rows, ""


def _resolve_validity(document: dict) -> str:
    """Date de validité affichée d'un devis, d'après l'instruction du backend :

    - `validityDate` (mode personnalisé) -> date explicite ;
    - `validityDays == 0` -> « À réception » ;
    - `validityDays` (7…) -> date d'émission + N jours ;
    - `validityMonths` (1…) -> date d'émission + N mois calendaires ;
    - rien (devis anciens) -> repli 1 mois, comportement produit actuel.
    """
    validity_date = document.get("validityDate")
    if validity_date:
        return format_date(validity_date)
    validity_days = document.get("validityDays")
    if validity_days == 0:
        return "À réception"
    if validity_days is not None:
        return add_days(document.get("date"), int(validity_days), fallback="")
    months = int(document.get("validityMonths") or DEFAULT_VALIDITY_MONTHS)
    return add_months(document.get("date"), months, fallback="")


def build_context(payload: dict) -> dict:
    """Construit le context du template à partir d'un enregistrement sérialisé."""
    doc_type_key = (payload.get("docType") or "devis").lower()
    is_facture = doc_type_key == "facture"
    doc_type = "Facture" if is_facture else "Devis"
    currency = (payload.get("currency") or "").upper()
    if currency not in {"CHF", "EUR", "USD", "GBP"}:
        raise ValueError("Le contrat PDF exige une devise CHF, EUR, USD ou GBP.")

    document = payload.get("document") or {}
    # Un avoir (note de crédit) est rendu comme une facture, mais son titre
    # légal est « Avoir » et il ne porte jamais de section paiement.
    if is_facture and (document.get("kind") == "CREDIT_NOTE"):
        doc_type = "Avoir"
    settings = payload.get("settings") or {}

    issue_date = format_date(document.get("date"))

    if is_facture:
        due_label = "Date d’échéance"
        if document.get("dueDate"):
            due_date = format_date(document.get("dueDate"))
        else:
            due_date = (document.get("due") or "").strip() or "À réception"
    else:
        due_label = "Date de validité"
        due_date = _resolve_validity(document)

    items, computed_total = _items_block(document.get("lines"), currency)
    total_value = computed_total if document.get("lines") else (document.get("amount") or 0)

    vat_block = payload.get("vat")
    total_rows, vat_note = _total_rows(
        vat_block,
        "Total HT" if _is_vat_exempt(settings.get("vatMention") or DEFAULT_VAT_MENTION) else "Total TTC",
        format_money(total_value, currency=currency),
        currency,
    )
    show_vat = settings.get("showVatMention", True)
    if show_vat and settings.get("vatMention"):
        vat_note = settings.get("vatMention")
    tva_note = vat_note if show_vat else ""

    # Titre (objet) du document : UNIQUEMENT l'objet saisi, jamais un repli sur
    # « {type} {numéro} » (le numéro est déjà affiché seul dans l'en-tête, ce
    # repli le dupliquait). Affiché par défaut ; masquable via showSubtitle.
    show_subtitle = document.get("showSubtitle", True)
    subtitle = (document.get("subtitle") or "").strip()
    title = subtitle if (show_subtitle and subtitle) else None

    payment_delay = (
        (document.get("payment") or "").strip()
        or (settings.get("paymentTerms") or "").strip()
        or "30 jours"
    )

    # Libellés du bloc paiement : fournis par le pack du pays de l'émetteur
    # (backend). Sans mention d'escompte dans la charge utile, rien ne
    # s'imprime : le service ne porte aucun texte propre à un pays.
    payment_labels = settings.get("paymentLabels") or {}
    early_payment = payment_labels.get("earlyPayment") or {}
    early_label = (early_payment.get("label") or "").strip()
    early_text = (early_payment.get("text") or "").strip()

    client_reference = ((document.get("clientReference") or "").strip() or None) if not is_facture else None

    show_accord = (not is_facture) and bool(settings.get("showApprovalMention", True))

    return {
        "doc_type": doc_type,
        "currency": currency,
        "number": document.get("number") or "",
        "title": title,
        "client_reference": client_reference,
        "issue_date": issue_date,
        "due_label": due_label,
        "due_date": due_date,
        "emitter": _emitter_block(payload.get("emitter"), settings),
        "client": _client_block(payload.get("client")),
        "items": items,
        "total_rows": total_rows,
        "total_label": total_rows[-1]["label"],
        "total": total_rows[-1]["value"],
        "tva_note": tva_note,
        "payment": {
            "delay_label": (payment_labels.get("delay") or "").strip() or DEFAULT_PAYMENT_DELAY_LABEL,
            "delay": payment_delay,
            "escompte_label": early_label if early_text else None,
            "escompte": early_text or None,
        },
        "show_accord": show_accord,
        # Options documentaires (logo, RIB, pied de page, style, mentions).
        "logo": payload.get("logo"),
        "bank": payload.get("bank"),
        "footer": payload.get("footer"),
        "style": payload.get("style") or {},
        "mentions": payload.get("mentions") or {},
        # Section paiement QR suisse (factures uniquement, jamais les avoirs).
        "qr_bill_svg": (
            qr_bill_svg(payload.get("paymentSection"))
            if is_facture and document.get("kind") != "CREDIT_NOTE"
            else None
        ),
    }
