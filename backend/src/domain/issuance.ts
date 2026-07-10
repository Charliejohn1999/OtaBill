import { createHash } from "node:crypto";
import { packFor } from "../countries/index.js";

// Émission d'une facture : le moment où elle devient un document légal.
// Le contenu (émetteur, client, lignes, montants, réglages) est figé dans un
// snapshot JSON, le PDF est rendu une dernière fois puis stocké avec son hash
// SHA-256 — il ne sera plus jamais re-rendu. Toute correction ultérieure
// passe par un avoir.

export type RenderPdf = () => Promise<Buffer>;

// Émission refusée : le document ne respecte pas les règles du pays.
export class IssueValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues[0] ?? "Document non conforme.");
    this.name = "IssueValidationError";
  }
}

const factureInclude = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  devis: { include: { lines: { orderBy: { id: "asc" as const } } } },
};

function buildSnapshot(facture: any, user: any, settings: any, issuedAt: Date) {
  return {
    version: 1,
    issuedAt: issuedAt.toISOString(),
    number: facture.number,
    kind: facture.kind,
    amountCts: facture.amountCts,
    date: facture.date,
    dueDate: facture.dueDate ? new Date(facture.dueDate).toISOString() : null,
    payment: facture.payment,
    legal: facture.legal,
    subtitle: facture.subtitle,
    relatedFactureId: facture.relatedFactureId ?? null,
    client: facture.client && {
      id: facture.client.id,
      name: facture.client.name,
      companyName: facture.client.companyName,
      email: facture.client.email,
      address: facture.client.address,
      addressLine1: facture.client.addressLine1,
      addressLine2: facture.client.addressLine2,
      postalCode: facture.client.postalCode,
      city: facture.client.city,
      country: facture.client.country,
      siret: facture.client.siret,
      registryNumber: facture.client.registryNumber,
      vatNumber: facture.client.vatNumber,
    },
    lines: facture.lines.map((l: any) => ({
      label: l.label,
      description: l.description,
      quantityMilli: l.quantityMilli,
      unitPriceCts: l.unitPriceCts,
      vatRateCode: l.vatRateCode,
      vatRatePpm: l.vatRatePpm,
    })),
    emitter: user && {
      name: user.name,
      company: user.company,
      email: user.email,
      phone: user.phone,
      address: user.address,
      postalCode: user.postalCode,
      city: user.city,
      country: user.country,
      siret: user.siret,
      vatNumber: user.vatNumber,
      iban: user.iban,
      bic: user.bic,
      countryCode: user.countryCode,
      vatRegime: user.vatRegime,
    },
    settings: settings && {
      vatMention: settings.vatMention,
      showVatMention: settings.showVatMention,
      footerText: settings.footerText,
    },
  };
}

// Émet la facture si elle ne l'est pas déjà. Idempotent : une facture déjà
// émise est renvoyée telle quelle, sans nouveau rendu PDF.
export async function issueFactureIfNeeded(
  prisma: any,
  userId: string,
  factureId: string,
  renderPdf: RenderPdf,
) {
  const facture = await prisma.facture.findFirst({
    where: { id: factureId, userId },
    include: factureInclude,
  });
  if (!facture) return null;
  if (facture.issuedAt) return facture;

  const [user, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.documentSettings.findUnique({ where: { userId } }),
  ]);

  // Contrôle pré-émission : un document non conforme aux règles du pays
  // (adresses, n° TVA si assujetti, taux par ligne…) est refusé AVANT tout
  // rendu — c'est le verrou "conformité réglée" de la promesse produit.
  if (user) {
    const pack = packFor(user.countryCode ?? "CH");
    const issues = pack.validateForIssue({
      emitter: { ...user, vatRegime: user.vatRegime },
      client: facture.client,
      lines: facture.lines,
    });
    if (issues.length > 0) {
      throw new IssueValidationError(issues);
    }
  }

  // Le rendu PDF précède la transaction : s'il échoue (pdf-service
  // indisponible), rien n'est écrit et l'émission peut être retentée.
  const pdf = await renderPdf();
  const sha256 = createHash("sha256").update(pdf).digest("hex");
  const issuedAt = new Date();
  // NB : l'échéance reste ancrée sur la date de facture (createdAt), qui est
  // aussi la « Date d'émission » imprimée. On ne re-ancre pas sur issuedAt,
  // sinon dueDate ne collerait plus à la date affichée et au PDF déjà figé.
  const snapshot = buildSnapshot(facture, user, settings, issuedAt);

  const [, updated] = await prisma.$transaction([
    prisma.factureArtifact.create({
      data: {
        factureId: facture.id,
        pdf: new Uint8Array(pdf),
        sha256,
        sizeBytes: pdf.length,
      },
    }),
    prisma.facture.update({
      where: { id: facture.id },
      data: { issuedAt, snapshot },
      include: factureInclude,
    }),
  ]);

  return updated;
}
