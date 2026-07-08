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
