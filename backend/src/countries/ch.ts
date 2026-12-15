import { fromCents, roundToFiveCents } from "../domain/money.js";
import { baseIssueIssues, vatRatesFor } from "./shared.js";
import { normalizeCountryCode } from "./isoCountries.js";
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
  // Deux chiffres de contrôle, cinq chiffres d'établissement, puis douze
  // caractères de compte qui peuvent être des lettres (« LI21 0881 0000 2324
  // 013A A », certains comptes suisses).
  if (!/^(CH|LI)\d{7}[0-9A-Z]{12}$/.test(compact)) return false;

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

// Pays d'une adresse (code de la fiche client, ou ancien texte libre reconnu)
// → code ISO pour la partie paiement.
const isoCountry = normalizeCountryCode;

function firstAddressLine(address: string | null | undefined): string {
  return (address ?? "").split("\n")[0]?.trim() ?? "";
}

// Adresse structurée d'une QR-facture (spec SIX, type S) : longueurs
// maximales en caractères. Au-delà, la partie paiement est refusée.
export const QR_BILL_LIMITS = { name: 70, street: 70, postalCode: 16, city: 35 } as const;

type QrAddress = { name: string; street: string; postalCode: string; city: string };

// Le code postal et la ville restent deux champs distincts jusqu'au rendu :
// « SW1A 1AA » + « London » ne se recolle pas puis ne se redécoupe pas.
function creditorAddress(emitter: PaymentSectionInput["emitter"]): QrAddress {
  return {
    name: (emitter.company || emitter.name || "").trim(),
    street: firstAddressLine(emitter.address),
    postalCode: (emitter.postalCode ?? "").trim(),
    city: (emitter.city ?? "").trim(),
  };
}

// Pays du créancier : celui du profil quand il est reconnu. Sans lui, celui
// du compte bancaire (un IBAN « LI » désigne le Liechtenstein), jamais « CH »
// d'office (audit de décembre 2026, PDF-05).
function creditorCountry(emitter: PaymentSectionInput["emitter"], account: string): string {
  return isoCountry(emitter.country) ?? (account.startsWith("LI") ? "LI" : "CH");
}

function debtorAddress(client: PaymentSectionInput["client"]): QrAddress {
  return {
    name: (client?.name ?? "").trim(),
    street: firstAddressLine(client?.addressLine1 || client?.address),
    postalCode: (client?.postalCode ?? "").trim(),
    city: (client?.city ?? "").trim(),
  };
}

const QR_FIELD_LABELS: Record<"creditor" | "debtor", Record<keyof QrAddress, [label: string, fix: string]>> = {
  creditor: {
    name: ["Le nom de ton entreprise", "Raccourcis-le dans Réglages > Profil."],
    street: ["La première ligne de ton adresse", "Raccourcis-la dans Réglages > Profil."],
    postalCode: ["Ton code postal", "Corrige-le dans Réglages > Profil."],
    city: ["Le nom de ta ville", "Raccourcis-le dans Réglages > Profil."],
  },
  debtor: {
    name: ["Le nom du client", "Raccourcis-le dans la fiche du client."],
    street: ["La première ligne de l'adresse du client", "Raccourcis-la dans la fiche du client."],
    postalCode: ["Le code postal du client", "Corrige-le dans la fiche du client."],
    city: ["La ville du client", "Raccourcis-la dans la fiche du client."],
  },
};

// Un message par champ trop long, qui nomme le champ et dit où le corriger.
function qrLengthIssues(role: "creditor" | "debtor", address: QrAddress): string[] {
  const issues: string[] = [];
  for (const field of Object.keys(QR_BILL_LIMITS) as Array<keyof QrAddress>) {
    const length = [...address[field]].length;
    const max = QR_BILL_LIMITS[field];
    if (length > max) {
      const [label, fix] = QR_FIELD_LABELS[role][field];
      issues.push(`${label} fait ${length} caractères : une QR-facture en accepte ${max} au plus. ${fix}`);
    }
  }
  return issues;
}

export const chPack: CountryPack = {
  code: "CH",
  currency: "CHF",
  locale: "fr-CH",
  companyIdLabel: "IDE/UID",
  documentIdLabel: "N° IDE",
  countryNames: ["ch", "suisse", "switzerland", "schweiz", "svizzera"],
  // Une facture suisse annonce son délai, rien de plus : la mention
  // d'escompte est une exigence française, elle ne s'imprime pas ici.
  paymentLabels: { delay: "Délai de paiement", earlyPayment: null },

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

    // Les exigences QR ne concernent que les factures de paiement. Un avoir
    // reste émissible sans section paiement.
    if (input.document && input.document.kind !== "CREDIT_NOTE") {
      const qrIssuesStart = issues.length;
      const qrIban = normalizeIban(input.emitter.qrIban);
      const iban = normalizeIban(input.emitter.iban);
      const validQrIban = isQrIban(qrIban);
      const validIban = isValidChLiIban(iban) && !isQrIban(iban);

      if (qrIban && !validQrIban) {
        issues.push("Le QR-IBAN configuré est invalide ou n'utilise pas un IID QR (30000–31999).");
      }
      if (iban && !isValidChLiIban(iban)) {
        issues.push("L'IBAN configuré est invalide : utilise un IBAN CH ou LI avec une clé de contrôle correcte.");
      }
      if (!validQrIban && !validIban) {
        issues.push("Ajoute un IBAN CH/LI classique ou un QR-IBAN valide pour générer la QR-facture.");
      }
      if (!(["CHF", "EUR"] as string[]).includes(input.document.currency)) {
        issues.push("Une QR-facture suisse ne peut être émise qu'en CHF ou en EUR.");
      }
      if (input.document.amountCts <= 0 || input.document.amountCts > 99_999_999_999) {
        issues.push("Le montant de la QR-facture doit être compris entre 0.01 et 999 999 999.99.");
      }
      if (!input.client?.postalCode) {
        issues.push("Le code postal du client est requis pour l'adresse structurée de la QR-facture.");
      }
      if (!isoCountry(input.client?.country)) {
        const typed = (input.client?.country ?? "").trim();
        issues.push(typed
          ? `Le pays du client (« ${typed} ») n'est pas reconnu : choisis-le dans la liste de sa fiche pour émettre la QR-facture.`
          : "Le pays du client manque : choisis-le dans sa fiche pour émettre la QR-facture.");
      }
      issues.push(
        ...qrLengthIssues("creditor", creditorAddress(input.emitter)),
        ...qrLengthIssues("debtor", debtorAddress(input.client)),
      );
      if (issues.length === qrIssuesStart && !this.paymentSection({
        emitter: input.emitter,
        client: input.client,
        document: input.document,
      })) {
        issues.push("La section QR suisse ne peut pas être générée avec les données actuelles.");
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
    const account = isQrIban(qrIban)
      ? qrIban
      : (isValidChLiIban(iban) && !isQrIban(iban) ? iban : "");
    // Une QR-facture exige un compte CH/LI valide et une adresse émettrice complète.
    if (!account) return null;
    const creditor = creditorAddress(emitter);
    if (!creditor.name || !creditor.postalCode || !creditor.city) return null;
    // Une adresse que la norme refuse ne produit pas de section : l'émission
    // la signale champ par champ (validateForIssue), l'aperçu sort sans QR.
    if (qrLengthIssues("creditor", creditor).length) return null;

    // Montant : la spec SIX plafonne à 999 999 999.99 ; les montants nuls ou
    // négatifs (avoirs) ne produisent pas de section paiement.
    if (document.amountCts <= 0 || document.amountCts > 99_999_999_999) return null;

    const currency = document.currency;
    if (currency !== "CHF" && currency !== "EUR") return null;

    // QR-IBAN → référence QRR dérivée du numéro de document (reproductible,
    // unique par utilisateur) ; IBAN classique → sans référence.
    const reference = isQrIban(account) ? qrrReference(document.number) : null;

    // Débiteur : nom, code postal, ville et pays sont requis par la norme,
    // la rue est facultative. Incomplet, il est omis (facture en cours de
    // saisie) ; l'émission exige une adresse complète.
    const debtorFields = debtorAddress(client);
    if (qrLengthIssues("debtor", debtorFields).length) return null;
    const debtorCountry = isoCountry(client?.country);
    const debtor = debtorFields.name && debtorFields.postalCode && debtorFields.city && debtorCountry
      ? { ...debtorFields, country: debtorCountry }
      : null;

    return {
      type: "qr_bill",
      account,
      creditor: { ...creditor, country: creditorCountry(emitter, account) },
      amount: fromCents(document.amountCts).toFixed(2),
      currency,
      reference,
      additionalInformation: `Facture ${document.number}`,
      debtor,
      language: "fr",
    };
  },
};
