import type { PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { moneyToNumber } from "../utils/serialization.js";

export type DocType = "devis" | "facture";

export class PdfDocumentNotFoundError extends Error {
  constructor(public readonly docType: DocType) {
    super(`${docType} introuvable`);
  }
}

export class PdfServiceError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
  }
}

export type GeneratedPdf = {
  buffer: Buffer;
  filename: string;
};

const lineInclude = { orderBy: { id: "asc" as const } };

function serializeLines(lines: Array<{ label: string; description: string | null; quantity: any; unitPrice: any }>) {
  return lines.map((l) => ({
    label: l.label,
    description: l.description,
    quantity: moneyToNumber(l.quantity),
    unitPrice: moneyToNumber(l.unitPrice),
  }));
}

/**
 * Récupère un devis/facture, le sérialise au format attendu par le microservice
 * Python (build_context) et renvoie les octets du PDF rendu par WeasyPrint.
 */
export async function generateDocumentPdf(
  prisma: PrismaClient,
  opts: { userId: string; docType: DocType; docId: string; theme?: string },
): Promise<GeneratedPdf> {
  const { userId, docType, docId } = opts;

  const [user, settings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true, company: true, email: true, phone: true,
        address: true, postalCode: true, city: true, country: true,
        siret: true, vatNumber: true, paymentTerms: true,
      },
    }),
    prisma.documentSettings.findUnique({ where: { userId } }),
  ]);

  let document: Record<string, unknown>;
  let client: { name: string; city: string | null; contact: string | null; email: string | null; phone: string | null };

  if (docType === "devis") {
    const devis = await prisma.devis.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude },
    });
    if (!devis) throw new PdfDocumentNotFoundError(docType);
    client = devis.client;
    document = {
      number: devis.number,
      date: devis.date,
      amount: moneyToNumber(devis.amount),
      payment: devis.payment,
      legal: devis.legal,
      subtitle: devis.subtitle,
      showSubtitle: devis.showSubtitle,
      lines: serializeLines(devis.lines),
    };
  } else {
    const facture = await prisma.facture.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude, devis: { select: { number: true } } },
    });
    if (!facture) throw new PdfDocumentNotFoundError(docType);
    client = facture.client;
    document = {
      number: facture.number,
      date: facture.date,
      amount: moneyToNumber(facture.amount),
      payment: facture.payment,
      legal: facture.legal,
      subtitle: facture.subtitle,
      showSubtitle: facture.showSubtitle,
      due: facture.due,
      dueDate: facture.dueDate ? facture.dueDate.toISOString() : null,
      sourceQuote: facture.devis?.number ?? null,
      lines: serializeLines(facture.lines),
    };
  }

  const theme = opts.theme || settings?.pdfTheme || "default";

  const payload = {
    docType,
    theme,
    document,
    client: {
      name: client.name,
      city: client.city,
      contact: client.contact,
      email: client.email,
      phone: client.phone,
    },
    emitter: user ?? {},
    settings: {
      vatMention: settings?.vatMention,
      showVatMention: settings?.showVatMention,
      approvalMention: settings?.approvalMention,
      showApprovalMention: settings?.showApprovalMention,
      paymentTerms: user?.paymentTerms ?? null,
    },
  };

  let response: Response;
  try {
    response = await fetch(`${config.pdfServiceUrl}/render`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    throw new PdfServiceError(`Service PDF injoignable: ${(error as Error).message}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new PdfServiceError(`Service PDF a renvoyé ${response.status}: ${detail}`, response.status);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  return { buffer, filename: `${document.number ?? docType}.pdf` };
}
