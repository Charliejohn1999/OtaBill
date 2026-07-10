import { fromCents, roundToFiveCents } from "../domain/money.js";
import { baseIssueIssues, vatRatesFor } from "./shared.js";
import type { CountryPack, IssueValidationInput, PaymentSectionInput, PaymentSectionSpec, VatRegime } from "./types.js";

// Suisse : TVA LTVA (franchise sous 100 000 CHF de CA), arrondi commercial
// à 5 centimes, identification d'entreprise par IDE/UID, paiement par
// QR-facture (spec SIX).

// Référence QRR : 26 chiffres + clé de contrôle mod-10 récursif.
const MOD10_TABLE = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5];

export function qrrReference(seed: string): string {
  const digits = seed.replace(/\D/g, "").slice(-26).padStart(26, "0");
  let carry = 0;
  for (const d of digits) {
    carry = MOD10_TABLE[(carry + Number(d)) % 10];
  }
  return digits + String((10 - carry) % 10);
}

function normalizeIban(value: string | null | undefined): string {
  return (value ?? "").replace(/\s/g, "").toUpperCase();
}

// Contrôle ISO 13616 / mod-97. La forme CHxx… seule ne suffit pas : une
// valeur avec une clé erronée était acceptée ici puis rejetée silencieusement
// par qrbill au moment du rendu.
export function isValidChLiIban(value: string | null | undefined): boolean {
  const compact = normalizeIban(value);
  if (!/^(CH|LI)\d{19}$/.test(compact)) return false;

  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (const character of rearranged) {
    const numeric = character >= "A" && character <= "Z"
      ? String(character.charCodeAt(0) - 55)
      : character;
    for (const digit of numeric) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }
  return remainder === 1;
}

// QR-IBAN : IBAN CH/LI valide dont l'IID (positions 5-9) est dans
// 30000-31999. Il impose une référence QRR ; un IBAN classique part sans
// référence.
export function isQrIban(iban: string): boolean {
  const compact = normalizeIban(iban);
  if (!isValidChLiIban(compact)) return false;
  const iid = Number(compact.slice(4, 9));
  return iid >= 30000 && iid <= 31999;
}

// Pays d'une adresse en texte libre → code ISO pour la partie paiement.
function isoCountry(raw: string | null | undefined): string | null {
  const text = (raw ?? "").trim().toLowerCase();
  if (!text || text === "suisse" || text === "schweiz" || text === "switzerland" || text === "ch") return "CH";
  if (text === "france" || text === "fr") return "FR";
  if (text === "liechtenstein" || text === "li") return "LI";
  if (text === "allemagne" || text === "deutschland" || text === "de") return "DE";
  if (text === "italie" || text === "italia" || text === "it") return "IT";
  if (text === "autriche" || text === "at") return "AT";
  return null;
}

function firstAddressLine(address: string | null | undefined): string {
  return (address ?? "").split("\n")[0]?.trim() ?? "";
}

export const chPack: CountryPack = {
  code: "CH",
  currency: "CHF",
  locale: "fr-CH",
  companyIdLabel: "IDE/UID",

  vatRates(prisma, at = new Date()) {
    return vatRatesFor(prisma, "CH", at, this.locale);
  },

  defaultVatRateCode(regime: VatRegime) {
    return regime === "ASSUJETTI" ? "STANDARD" : "ZERO";
  },

  vatExemptionMention(regime: VatRegime) {
    if (regime === "ASSUJETTI") return null;
    return "TVA non applicable — prestataire non assujetti (art. 10 LTVA).";
  },

  roundCashTotalCents(cents: number) {
    return roundToFiveCents(cents);
  },

  validateForIssue(input: IssueValidationInput): string[] {
    const issues = baseIssueIssues(input);
    if ((input.emitter?.vatRegime ?? "FRANCHISE") === "ASSUJETTI") {
      const vatId = (input.emitter?.vatNumber ?? "").replace(/[\s.-]/g, "").toUpperCase();
      if (!/^CHE\d{9}(TVA|MWST|IVA)?$/.test(vatId)) {
        issues.push("Assujetti à la TVA : le numéro IDE au format CHE-xxx.xxx.xxx TVA est obligatoire (Réglages > Profil).");
      }
      if (input.lines?.some((l) => l.vatRatePpm === null || l.vatRatePpm === undefined)) {
        issues.push("Chaque ligne doit porter un taux de TVA.");
      }
    }
    return issues;
  },

  paymentSection(input: PaymentSectionInput): PaymentSectionSpec | null {
    const { emitter, client, document } = input;

    // Un QR-IBAN erroné ne doit jamais masquer un IBAN classique valide.
    // Le champ QR-IBAN reste prioritaire seulement lorsqu'il est réellement
    // utilisable par qrbill.
    const qrIban = normalizeIban(emitter.qrIban);
    const iban = normalizeIban(emitter.iban);
    const account = isValidChLiIban(qrIban)
      ? qrIban
      : (isValidChLiIban(iban) ? iban : "");
    // Une QR-facture exige un compte CH/LI valide et une adresse émettrice complète.
    if (!account) return null;
    const creditorName = (emitter.company || emitter.name || "").trim();
    const creditorLine1 = firstAddressLine(emitter.address);
    const creditorLine2 = [emitter.postalCode, emitter.city].filter(Boolean).join(" ").trim();
    if (!creditorName || !creditorLine2) return null;

    // Montant : la spec SIX plafonne à 999 999 999.99 ; les montants nuls ou
    // négatifs (avoirs) ne produisent pas de section paiement.
    if (document.amountCts <= 0 || document.amountCts > 99_999_999_999) return null;

    const currency = emitter.defaultCurrency === "EUR" ? "EUR" : "CHF";

    // QR-IBAN → référence QRR dérivée du numéro de document (reproductible,
    // unique par utilisateur) ; IBAN classique → sans référence.
    const reference = isQrIban(account) ? qrrReference(document.number) : null;

    const debtorName = (client?.name ?? "").trim();
    const debtorLine1 = firstAddressLine(client?.addressLine1 || client?.address);
    const debtorLine2 = [client?.postalCode, client?.city].filter(Boolean).join(" ").trim();
    const debtorCountry = isoCountry(client?.country) ?? "CH";
    const debtor = debtorName && debtorLine2
      ? { name: debtorName, line1: debtorLine1, line2: debtorLine2, country: debtorCountry }
      : null;

    return {
      type: "qr_bill",
      account,
      creditor: { name: creditorName, line1: creditorLine1, line2: creditorLine2, country: "CH" },
      amount: fromCents(document.amountCts).toFixed(2),
      currency,
      reference,
      additionalInformation: `Facture ${document.number}`,
      debtor,
      language: "fr",
    };
  },
};
