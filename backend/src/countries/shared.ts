import type { VatRate } from "./types.js";

// Lecture des taux en vigueur à une date donnée. Partagé par les packs :
// la logique de versionnement est identique, seules les données diffèrent.
export async function vatRatesFor(prisma: any, country: string, at: Date, locale: string): Promise<VatRate[]> {
  const rows = await prisma.vatRateSchedule.findMany({
    where: {
      country,
      validFrom: { lte: at },
      OR: [{ validTo: null }, { validTo: { gte: at } }],
    },
    orderBy: { ratePpm: "desc" },
  });

  const lang = locale.split("-")[0];
  return rows.map((row: any) => ({
    code: row.code,
    ratePpm: row.ratePpm,
    label: row.labels?.[lang] ?? row.labels?.fr ?? row.code,
  }));
}
