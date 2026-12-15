import assert from "node:assert/strict";
import test from "node:test";
import { lineTotalCents, vatAmountCents } from "../domain/money.js";
import { packFor } from "./index.js";
import { VAT_SEED } from "./vatSeed.js";

// Fixtures de conformité : critère de sortie du refactor domaine.
// « Une facture CH assujettie et une facture FR en franchise sortent
// toutes deux justes » — calculs en entiers, taux versionnés, mentions.

// Stub prisma : reproduit la sémantique du where de vatRatesFor sur les
// données seedées (la même source que la migration SQL).
function prismaStub() {
  return {
    vatRateSchedule: {
      findMany: async ({ where, orderBy }: any) => {
        const at: Date = where.validFrom.lte;
        const rows = VAT_SEED
          .filter((r) => r.country === where.country)
          .filter((r) => new Date(r.validFrom) <= at)
          .filter((r) => r.validTo === null || new Date(r.validTo) >= at)
          .map((r) => ({ ...r, validFrom: new Date(r.validFrom), validTo: r.validTo ? new Date(r.validTo) : null }));
        if (orderBy?.ratePpm === "desc") rows.sort((a, b) => b.ratePpm - a.ratePpm);
        return rows;
      },
    },
  };
}

test("fixture — facture suisse assujettie 2026 : taux 8,1 %, total exact, arrondi 0,05", async () => {
  const pack = packFor("CH");
  const rates = await pack.vatRates(prismaStub(), new Date("2026-07-01"));

  const standard = rates.find((r) => r.code === "STANDARD");
  assert.ok(standard);
  assert.equal(standard.ratePpm, 81000);
  assert.equal(standard.label, "Taux normal");

  // 1,5 jour à 1 200.00 CHF + 1 forfait à 350.10 CHF
  const base = lineTotalCents(1500, 120000) + lineTotalCents(1000, 35010);
  assert.equal(base, 180000 + 35010); // 2 150.10 CHF

  const vat = vatAmountCents(base, standard.ratePpm);
  assert.equal(vat, 17416); // 174.16 CHF, arrondi au centime

  const total = base + vat;
  assert.equal(total, 232426); // 2 324.26 CHF
  // Arrondi commercial suisse du total espèces : 2 324.25
  assert.equal(pack.roundCashTotalCents(total), 232425);

  // Assujetti : pas de mention d'exonération, taux par défaut STANDARD.
  assert.equal(pack.vatExemptionMention("ASSUJETTI"), null);
  assert.equal(pack.defaultVatRateCode("ASSUJETTI"), "STANDARD");
});

test("fixture — facture française en franchise : TVA nulle, mention 293 B, pas d'arrondi espèces", async () => {
  const pack = packFor("FR");
  const rates = await pack.vatRates(prismaStub(), new Date("2026-07-01"));

  const zero = rates.find((r) => r.code === "ZERO");
  assert.ok(zero);
  assert.equal(zero.ratePpm, 0);

  // 3 × 33,33 € : le piège flottant classique — 99,99 exactement.
  const base = lineTotalCents(3000, 3333);
  assert.equal(base, 9999);
  assert.equal(vatAmountCents(base, zero.ratePpm), 0);

  assert.equal(pack.defaultVatRateCode("FRANCHISE"), "ZERO");
  assert.match(pack.vatExemptionMention("FRANCHISE") ?? "", /293 B du CGI/);
  // Pas d'arrondi à 5 centimes en France.
  assert.equal(pack.roundCashTotalCents(9999), 9999);
});

test("les taux sont versionnés par date : la Suisse de 2023 facture à 7,7 %", async () => {
  const pack = packFor("CH");
  const rates2023 = await pack.vatRates(prismaStub(), new Date("2023-06-01"));
  const rates2026 = await pack.vatRates(prismaStub(), new Date("2026-06-01"));

  assert.equal(rates2023.find((r) => r.code === "STANDARD")?.ratePpm, 77000);
  assert.equal(rates2026.find((r) => r.code === "STANDARD")?.ratePpm, 81000);
});

test("la France expose ses quatre taux + zéro, la Suisse ses trois + zéro", async () => {
  const fr = await packFor("FR").vatRates(prismaStub(), new Date("2026-01-01"));
  const ch = await packFor("CH").vatRates(prismaStub(), new Date("2026-01-01"));

  assert.deepEqual(fr.map((r) => r.code).sort(), ["INTERMEDIATE", "REDUCED", "STANDARD", "SUPER_REDUCED", "ZERO"]);
  assert.deepEqual(ch.map((r) => r.code).sort(), ["LODGING", "REDUCED", "STANDARD", "ZERO"]);
});

test("un pays inconnu échoue explicitement", () => {
  assert.throws(() => packFor("DE"), /Country pack inconnu/);
});

test("les libellés suivent la locale du pack (de-CH prêt pour l'expansion)", async () => {
  // Le pack CH est fr-CH aujourd'hui ; les labels allemands sont déjà seedés.
  const rows = VAT_SEED.filter((r) => r.country === "CH" && r.validTo === null);
  for (const row of rows) {
    assert.ok(row.labels.fr, `label fr manquant pour ${row.id}`);
    assert.ok(row.labels.de, `label de manquant pour ${row.id}`);
  }
});

// ===================== QR-facture (semaine 6) =====================

import { isQrIban, isValidChLiIban, qrrReference, chPack } from "./ch.js";

test("qrrReference produit la clé de contrôle mod-10 récursif canonique", () => {
  // Vecteur de référence classique (BVR/QRR) : ...0901 → clé 7.
  assert.equal(qrrReference("21000000000313947143000901"), "210000000003139471430009017");
  // 26 zéros → clé 0.
  assert.equal(qrrReference(""), "0".repeat(27));
  // Dérivée d'un numéro de facture : 27 chiffres, stable.
  const ref = qrrReference("F-2026-0042");
  assert.equal(ref.length, 27);
  assert.equal(ref, qrrReference("F-2026-0042"));
  assert.match(ref, /^\d{27}$/);
});

test("isQrIban reconnaît la plage IID 30000-31999", () => {
  assert.equal(isQrIban("CH44 3199 9123 0008 8901 2"), true);
  assert.equal(isQrIban("CH93 0076 2011 6238 5295 7"), false); // IBAN classique
  assert.equal(isQrIban("FR76 3000 4009 6400 0007 6591 344"), false);
  assert.equal(isQrIban(""), false);
});

test("un IBAN CH/LI doit avoir une clé de contrôle valide", () => {
  assert.equal(isValidChLiIban("CH44 3199 9123 0008 8901 2"), true);
  assert.equal(isValidChLiIban("CH93 0076 2011 6238 5295 7"), true);
  assert.equal(isValidChLiIban("CH00 3199 9123 0008 8901 2"), false);
  assert.equal(isValidChLiIban("CH0000000000000000000"), false);
});

const emitterCH = {
  name: "Alex Exemple",
  company: "Studio Exemple",
  address: "Rue de l'Exemple 1",
  postalCode: "1000",
  city: "Lausanne",
  iban: "CH93 0076 2011 6238 5295 7",
  qrIban: "CH44 3199 9123 0008 8901 2",
  defaultCurrency: "CHF",
};

test("fixture — QR-facture avec QR-IBAN : référence QRR, créancier structuré, montant exact", () => {
  const spec = chPack.paymentSection({
    emitter: emitterCH,
    client: { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "1201", city: "Genève", country: "Suisse" },
    document: { number: "F-2026-0042", amountCts: 232425, currency: "CHF" },
  });

  assert.ok(spec);
  assert.equal(spec.type, "qr_bill");
  assert.equal(spec.account, "CH4431999123000889012");
  assert.equal(spec.creditor.name, "Studio Exemple");
  assert.deepEqual(spec.creditor, { name: "Studio Exemple", street: emitterCH.address, postalCode: "1000", city: "Lausanne", country: "CH" });
  assert.equal(spec.amount, "2324.25");
  assert.equal(spec.currency, "CHF");
  assert.match(spec.reference ?? "", /^\d{27}$/);
  assert.deepEqual(spec.debtor, { name: "Client SA", street: "Grand-Rue 10", postalCode: "1201", city: "Genève", country: "CH" });
  assert.equal(spec.additionalInformation, "Facture F-2026-0042");
});

test("IBAN classique : QR-facture sans référence ; sans IBAN : pas de section", () => {
  const noQrIban = chPack.paymentSection({
    emitter: { ...emitterCH, qrIban: null },
    client: null,
    document: { number: "F-2026-0042", amountCts: 10000, currency: "CHF" },
  });
  assert.ok(noQrIban);
  assert.equal(noQrIban.reference, null);
  assert.equal(noQrIban.debtor, null);

  const noIban = chPack.paymentSection({
    emitter: { ...emitterCH, iban: null, qrIban: null },
    client: null,
    document: { number: "F-2026-0042", amountCts: 10000, currency: "CHF" },
  });
  assert.equal(noIban, null);
});

test("un QR-IBAN invalide se replie sur l'IBAN suisse valide", () => {
  const spec = chPack.paymentSection({
    emitter: { ...emitterCH, qrIban: "CH00 3199 9123 0008 8901 2" },
    client: null,
    document: { number: "F-2026-0042", amountCts: 10000, currency: "CHF" },
  });

  assert.ok(spec);
  assert.equal(spec.account, "CH9300762011623852957");
  assert.equal(spec.reference, null);
});

test("pas de QR pour un montant négatif (avoir) et pas de section paiement en France", () => {
  assert.equal(
    chPack.paymentSection({ emitter: emitterCH, client: null, document: { number: "A-2026-0001", amountCts: -35000, currency: "CHF" } }),
    null,
  );
  assert.equal(
    packFor("FR").paymentSection({ emitter: emitterCH, client: null, document: { number: "F-2026-0042", amountCts: 10000, currency: "CHF" } }),
    null,
  );
});

test("la devise suit le document : EUR autorisé sur une QR-facture", () => {
  const spec = chPack.paymentSection({
    emitter: { ...emitterCH, defaultCurrency: "EUR" },
    client: null,
    document: { number: "F-2026-0042", amountCts: 10000, currency: "EUR" },
  });
  assert.equal(spec?.currency, "EUR");
});

test("l'émission CH explique précisément les champs QR invalides", () => {
  const issues = chPack.validateForIssue({
    emitter: {
      ...emitterCH,
      qrIban: "CH00 3199 9123 0008 8901 2",
      iban: null,
      vatRegime: "FRANCHISE",
    },
    client: { name: "Client SA", addressLine1: "Grand-Rue 10", city: "Genève", country: "Atlantide" },
    lines: [{ label: "Conseil", vatRatePpm: 0 }],
    document: { number: "F-2026-0042", kind: "INVOICE", amountCts: 10000, currency: "USD" },
  });

  assert.ok(issues.some((issue) => issue.includes("QR-IBAN")));
  assert.ok(issues.some((issue) => issue.includes("code postal")));
  assert.ok(issues.some((issue) => issue.includes("pays du client")));
  assert.ok(issues.some((issue) => issue.includes("CHF ou en EUR")));
});

test("un avoir CH n'exige pas de compte QR", () => {
  const issues = chPack.validateForIssue({
    emitter: { ...emitterCH, iban: null, qrIban: null, vatRegime: "FRANCHISE" },
    client: { name: "Client SA", addressLine1: "Grand-Rue 10", city: "Genève" },
    lines: [{ label: "Correction", vatRatePpm: 0 }],
    document: { number: "A-2026-0001", kind: "CREDIT_NOTE", amountCts: -10000, currency: "CHF" },
  });
  assert.equal(issues.length, 0);
});

import { documentIdLabelFor, documentVatMention, packForCountryName } from "./index.js";

test("le libellé de l'identifiant suit le pays (IDE en Suisse, SIRET en France)", () => {
  assert.equal(documentIdLabelFor("CH"), "N° IDE");
  assert.equal(documentIdLabelFor(" Suisse "), "N° IDE");
  assert.equal(documentIdLabelFor("France"), "N° SIRET");
  assert.equal(documentIdLabelFor("Belgique"), "N° d'identification");
  assert.equal(documentIdLabelFor(null), "N° d'identification");
  assert.equal(packForCountryName("fr")?.code, "FR");
});

test("la mention TVA suit le pays et le régime de l'émetteur", () => {
  const ch = packFor("CH");
  const fr = packFor("FR");
  const legacy = "TVA non applicable, art. 293 B du CGI";
  // Suisse non assujettie : l'ancien texte par défaut ne masque plus la mention suisse.
  assert.equal(documentVatMention({ exempt: true, mention: ch.vatExemptionMention("FRANCHISE") }, legacy), ch.vatExemptionMention("FRANCHISE"));
  assert.equal(documentVatMention({ exempt: true, mention: ch.vatExemptionMention("FRANCHISE") }, `${legacy}.`), ch.vatExemptionMention("FRANCHISE"));
  // France en franchise : mention 293 B.
  assert.equal(documentVatMention({ exempt: true, mention: fr.vatExemptionMention("FRANCHISE") }, null), "TVA non applicable, art. 293 B du CGI.");
  // TVA facturée : jamais de mention d'exonération, même personnalisée.
  assert.equal(documentVatMention({ exempt: false, mention: null }, legacy), null);
  assert.equal(documentVatMention({ exempt: false, mention: null }, "Exonéré"), null);
  // Assujetti avec lignes à 0 % : pas de mention 293 B héritée.
  assert.equal(documentVatMention({ exempt: true, mention: ch.vatExemptionMention("ASSUJETTI") }, legacy), null);
  // Texte personnalisé conservé.
  assert.equal(documentVatMention({ exempt: true, mention: fr.vatExemptionMention("FRANCHISE") }, "Franchise en base de TVA."), "Franchise en base de TVA.");
});

// PDF-02 (audit 12/2026) : le code postal et la ville voyagent dans deux
// champs. Réunis puis redécoupés au premier espace, « SW1A 1AA London »
// devenait code postal « SW1A » et ville « 1AA London ».
test("QR-facture : un code postal avec espace et une ville restent deux champs", () => {
  const document = { number: "F-2026-0042", amountCts: 10000, currency: "CHF" };
  const spec = chPack.paymentSection({
    emitter: emitterCH,
    client: { name: "Acme Ltd", addressLine1: "10 Downing Street", postalCode: " SW1A 1AA ", city: "London", country: "GB" },
    document,
  });
  assert.deepEqual(spec?.debtor, { name: "Acme Ltd", street: "10 Downing Street", postalCode: "SW1A 1AA", city: "London", country: "GB" });

  // La rue est facultative dans la norme ; sans code postal ou sans ville,
  // le débiteur est incomplet et l'émission le dit.
  const noStreet = chPack.paymentSection({ emitter: emitterCH, client: { name: "Client SA", postalCode: "1201", city: "Genève", country: "CH" }, document });
  assert.deepEqual(noStreet?.debtor, { name: "Client SA", street: "", postalCode: "1201", city: "Genève", country: "CH" });
  for (const client of [
    { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "", city: "Genève", country: "CH" },
    { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "1201", city: " ", country: "CH" },
  ]) {
    assert.equal(chPack.paymentSection({ emitter: emitterCH, client, document })?.debtor, null);
    assert.ok(chPack.validateForIssue({ emitter: emitterCH, client, lines: [{ label: "x" }], document }).length > 0);
  }
  // Créancier : code postal ET ville, pas l'un des deux.
  assert.equal(chPack.paymentSection({ emitter: { ...emitterCH, city: "" }, client: null, document }), null);
  assert.equal(chPack.paymentSection({ emitter: { ...emitterCH, postalCode: null }, client: null, document }), null);
});

// PDF-01 (audit 12/2026) : un nom de 71 caractères faisait échouer le rendu,
// et l'utilisateur lisait « le service PDF ne répond pas ».
test("QR-facture : une longueur refusée par la norme bloque l'émission en nommant le champ", () => {
  const document = { number: "F-2026-0042", amountCts: 10000, currency: "CHF" };
  const client = { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "1201", city: "Genève", country: "CH" };
  const issuesFor = (emitter: typeof emitterCH, c: typeof client) => chPack.validateForIssue({ emitter, client: c, lines: [{ label: "x" }], document });

  assert.deepEqual(issuesFor(emitterCH, client), []);
  assert.deepEqual(issuesFor(emitterCH, { ...client, name: "N".repeat(70), addressLine1: "R".repeat(70), postalCode: "1".repeat(16), city: "V".repeat(35) }), []);

  const longName = { ...client, name: "N".repeat(71) };
  assert.deepEqual(issuesFor(emitterCH, longName), [
    "Le nom du client fait 71 caractères : une QR-facture en accepte 70 au plus. Raccourcis-le dans la fiche du client.",
  ]);
  // Hors émission (aperçu, brouillon), pas de section plutôt qu'un rendu en échec.
  assert.equal(chPack.paymentSection({ emitter: emitterCH, client: longName, document }), null);

  assert.deepEqual(issuesFor(emitterCH, { ...client, addressLine1: "R".repeat(71), postalCode: "1".repeat(17), city: "V".repeat(36) }), [
    "La première ligne de l'adresse du client fait 71 caractères : une QR-facture en accepte 70 au plus. Raccourcis-la dans la fiche du client.",
    "Le code postal du client fait 17 caractères : une QR-facture en accepte 16 au plus. Corrige-le dans la fiche du client.",
    "La ville du client fait 36 caractères : une QR-facture en accepte 35 au plus. Raccourcis-la dans la fiche du client.",
  ]);
  assert.deepEqual(issuesFor({ ...emitterCH, company: "E".repeat(71) }, client), [
    "Le nom de ton entreprise fait 71 caractères : une QR-facture en accepte 70 au plus. Raccourcis-le dans Réglages > Profil.",
  ]);
  assert.equal(chPack.paymentSection({ emitter: { ...emitterCH, company: "E".repeat(71) }, client, document }), null);

  // Les caractères accentués comptent pour un, comme dans la norme.
  assert.deepEqual(issuesFor(emitterCH, { ...client, name: "é".repeat(70) }), []);
  // Un avoir n'a pas de partie paiement : rien à contrôler.
  assert.deepEqual(chPack.validateForIssue({ emitter: emitterCH, client: longName, lines: [{ label: "x" }], document: { ...document, kind: "CREDIT_NOTE" } }), []);
});

// Audit de décembre 2026, MET-04 : la devise d'un compte se déduit de son
// pays, et l'euro n'est plus le repli d'un compte suisse.
test("MET-04 an account's currency comes from its country when it has chosen none", async () => {
  const { accountCurrency, countryCurrency } = await import("./index.js");

  assert.equal(countryCurrency("CH"), "CHF");
  assert.equal(countryCurrency("FR"), "EUR");
  assert.equal(countryCurrency(), "CHF");
  assert.equal(countryCurrency(null), "CHF");
  assert.equal(countryCurrency("ZZ"), "CHF");

  // Pas de devise choisie : celle du pays, jamais l'euro pour la Suisse.
  assert.equal(accountCurrency({ defaultCurrency: null, countryCode: "CH" }), "CHF");
  assert.equal(accountCurrency({ defaultCurrency: null, countryCode: "FR" }), "EUR");
  assert.equal(accountCurrency({ defaultCurrency: "", countryCode: "CH" }), "CHF");
  assert.equal(accountCurrency({ defaultCurrency: "XXX", countryCode: "FR" }), "EUR");
  assert.equal(accountCurrency(null), "CHF");
  assert.equal(accountCurrency(undefined), "CHF");

  // Une devise choisie est respectée, quel que soit le pays.
  assert.equal(accountCurrency({ defaultCurrency: "EUR", countryCode: "CH" }), "EUR");
  assert.equal(accountCurrency({ defaultCurrency: "chf", countryCode: "FR" }), "CHF");
  assert.equal(accountCurrency({ defaultCurrency: "USD", countryCode: "CH" }), "USD");
});

// MET-09 (audit de décembre 2026) : « Belgique » bloquait l'émission d'une
// QR-facture alors que « BE » passait, sans que le message le dise.
test("MET-09 a client country is read whatever the way it was typed, and stored as its ISO code", async () => {
  const { countryName, ISO_COUNTRIES, normalizeCountryCode, storedCountry } = await import("./index.js");
  for (const typed of ["Belgique", " belgique ", "BE", "be", "Belgium", "Belgien", "Belgio"]) {
    assert.equal(normalizeCountryCode(typed), "BE", typed);
  }
  assert.equal(normalizeCountryCode("Schweiz"), "CH");
  assert.equal(normalizeCountryCode("Etats-Unis"), "US");
  assert.equal(normalizeCountryCode("Côte d’Ivoire"), "CI");
  assert.equal(normalizeCountryCode("UK"), "GB");
  assert.equal(normalizeCountryCode("Kosovo"), "XK");
  // Deux lettres qui ne sont pas un pays, ou une faute de frappe : non reconnu.
  for (const typed of ["XX", "ZZ", "Belgik", "", null, undefined]) assert.equal(normalizeCountryCode(typed), null, String(typed));

  assert.equal(storedCountry("Belgique"), "BE");
  assert.equal(storedCountry("  "), null);
  // Un texte non reconnu n'est pas effacé : l'émission dira quoi corriger.
  assert.equal(storedCountry("Belgik"), "Belgik");
  assert.equal(countryName("BE"), "Belgique");
  assert.equal(countryName("Deutschland"), "Allemagne");
  assert.equal(countryName("Belgik"), "Belgik");

  // La liste proposée par la fiche client : 249 codes officiels et le Kosovo.
  assert.equal(ISO_COUNTRIES.length, 250);
  assert.equal(new Set(ISO_COUNTRIES.map((country) => country.code)).size, 250);
  assert.equal(ISO_COUNTRIES.every((country) => /^[A-Z]{2}$/.test(country.code) && country.name.length > 1 && country.name !== country.code), true);
  assert.deepEqual(ISO_COUNTRIES.find((country) => country.code === "CH"), { code: "CH", name: "Suisse" });
});

test("MET-09 a Belgian client typed in full gets its QR-bill, and an unknown country is named in the refusal", () => {
  const emitter = { ...emitterCH, vatRegime: "FRANCHISE" as const };
  const document = { number: "F-2026-0042", kind: "INVOICE" as const, amountCts: 10000, currency: "CHF" };
  const lines = [{ label: "Conseil", vatRatePpm: 0 }];
  const client = (country: string | null) => ({ name: "Client SA", addressLine1: "Rue de la Loi 16", postalCode: "1000", city: "Bruxelles", country });

  assert.deepEqual(chPack.validateForIssue({ emitter, client: client("Belgique"), lines, document }), []);
  assert.equal(chPack.paymentSection({ emitter: emitterCH, client: client("Belgique"), document })?.debtor?.country, "BE");

  assert.deepEqual(chPack.validateForIssue({ emitter, client: client("Belgik"), lines, document }), [
    "Le pays du client (« Belgik ») n'est pas reconnu : choisis-le dans la liste de sa fiche pour émettre la QR-facture.",
  ]);
  assert.deepEqual(chPack.validateForIssue({ emitter, client: client(null), lines, document }), [
    "Le pays du client manque : choisis-le dans sa fiche pour émettre la QR-facture.",
  ]);
});

test("PDF-05 the QR-bill creditor country comes from the profile, then from the account, never CH by default", () => {
  const client = { name: "Client SA", addressLine1: "Grand-Rue 10", postalCode: "1201", city: "Genève", country: "CH" };
  const document = { number: "F-2026-0042", amountCts: 10000, currency: "CHF" };
  const creditor = (emitter: Record<string, unknown>) => chPack.paymentSection({ emitter: { ...emitterCH, ...emitter }, client, document })?.creditor.country;

  // Profil renseigné : le pays qu'il indique, écrit en toutes lettres ou en code.
  assert.equal(creditor({ country: "Liechtenstein" }), "LI");
  assert.equal(creditor({ country: "LI" }), "LI");
  assert.equal(creditor({ country: "Suisse" }), "CH");
  // Profil vide ou illisible : le pays du compte bancaire.
  const liechtensteinAccount = { qrIban: null, iban: "LI21 0881 0000 2324 013A A" };
  assert.equal(creditor({ ...liechtensteinAccount, country: null }), "LI");
  assert.equal(creditor({ ...liechtensteinAccount, country: "Pays inconnu" }), "LI");
  assert.equal(creditor({ country: null }), "CH");
  assert.equal(creditor({}), "CH");
});

test("PDF-05 a Swiss or Liechtenstein IBAN may carry letters in its account part", () => {
  // Exemple du registre IBAN pour le Liechtenstein, et un compte suisse à lettre.
  assert.equal(isValidChLiIban("LI21 0881 0000 2324 013A A"), true);
  assert.equal(isValidChLiIban("CH30 0020 6206 P097 4630 0"), true);
  assert.equal(isValidChLiIban("CH31 0020 6206 P097 4630 0"), false);
  assert.equal(isValidChLiIban("CH93 0076 2011 6238 5295 7"), true);
  // Les lettres ne sont admises que dans le numéro de compte.
  assert.equal(isValidChLiIban("CH30 00A0 6206 P097 4630 0"), false);
  assert.equal(isValidChLiIban("FR76 3000 4009 6400 0007 6591 344"), false);
});
