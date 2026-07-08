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

import type { IssueValidationInput } from "./types.js";

// Règles d'émission communes à tous les pays : identité et adresses
// complètes, au moins une ligne. Les packs ajoutent leurs règles fiscales.
export function baseIssueIssues(input: IssueValidationInput): string[] {
  const issues: string[] = [];
  const emitter = input.emitter ?? {};

  if (!(emitter.company || emitter.name)) {
    issues.push("Renseigne le nom de ton entreprise dans les réglages.");
  }
  if (!emitter.address || !emitter.postalCode || !emitter.city) {
    issues.push("Ton adresse complète (rue, code postal, ville) est requise sur une facture.");
  }

  const client = input.client ?? {};
  if (!client.name) {
    issues.push("La facture doit désigner un client.");
  }
  if (!(client.addressLine1 || client.address) || !client.city) {
    issues.push("L'adresse du client (rue et ville) est obligatoire sur une facture.");
  }

  if (!input.lines?.length) {
    issues.push("La facture doit contenir au moins une ligne.");
  }

  return issues;
}
