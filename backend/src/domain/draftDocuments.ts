import type { PrismaClient } from "@prisma/client";
import type { FastifyBaseLogger } from "fastify";
import { packFor } from "../countries/index.js";
import { createWithDocumentNumber } from "../utils/documentNumbers.js";
import { normalizeDocumentCurrency } from "./currency.js";
import { businessDay, middayOf } from "./calendar.js";
import { formatDocumentDate } from "./documentDate.js";
import { recordDocumentEvent } from "./documentEvents.js";
import { parseDueMode, resolveDue, type DueMode } from "./dueTerms.js";
import { assertDocumentTotalWithinLimit } from "./limits.js";
import { fromCents, fromMilli } from "./money.js";
import { normalizeLines, type ApiLineInput } from "./totals.js";
import { assignVatRates, computeVatTotals } from "./vat.js";
import { parseValidityMode } from "./validity.js";
import { revokeQuoteLinks } from "./quoteLifecycle.js";

// Création d'un brouillon de devis ou de facture hors de l'éditeur (connexion
// MCP, docs/mcp.md). Mêmes règles que POST /api/devis et POST /api/factures :
// TVA du Country Pack, numéro réservé dans la transaction, statut DRAFT
// imposé. Rien ici n'émet, n'envoie ni n'encaisse : l'émission reste
// POST /:id/issue, déclenchée par l'utilisateur dans OtaBill.

export type DraftDeps = { prisma: PrismaClient; userId: string; log?: FastifyBaseLogger; now?: Date };

export class DraftDocumentError extends Error {}

// Lignes saisies -> lignes du domaine (entiers, taux de TVA figé) et totaux.
export async function resolveDocumentLines(prisma: any, userId: string, rawLines: ApiLineInput[]) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { countryCode: true, vatRegime: true, defaultCurrency: true },
  });
  const pack = packFor(user?.countryCode ?? "CH");
  const lines = await assignVatRates(prisma, pack, user?.vatRegime ?? "FRANCHISE", normalizeLines(rawLines));
  const totals = computeVatTotals(lines);
  // Avant toute écriture : un total hors capacité est une erreur de saisie
  // (400), pas un dépassement d'entier en base (500).
  assertDocumentTotalWithinLimit(totals.totalCts);
  return { lines, totals, currency: normalizeDocumentCurrency(user?.defaultCurrency, pack.currency) };
}

async function draftDefaults(prisma: PrismaClient, userId: string, clientId: string) {
  const [client, user] = await Promise.all([
    prisma.client.findFirst({ where: { id: clientId, userId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { paymentTerms: true, legalMentions: true } }),
  ]);
  if (!client) throw new DraftDocumentError("Ce client n'existe pas sur ce compte.");
  return { payment: user?.paymentTerms ?? null, legal: user?.legalMentions ?? null };
}

export type DraftQuoteInput = {
  clientId: string;
  title?: string | null;
  clientReference?: string | null;
  validityMode?: string | null;
  lines: ApiLineInput[];
};

export async function createDraftQuote({ prisma, userId, log, now = new Date() }: DraftDeps, input: DraftQuoteInput) {
  const defaults = await draftDefaults(prisma, userId, input.clientId);
  const { lines, totals, currency } = await resolveDocumentLines(prisma, userId, input.lines);
  if (totals.totalCts <= 0) throw new DraftDocumentError("Le montant du devis doit être strictement positif.");
  const validityMode = parseValidityMode(input.validityMode);
  if (validityMode === "CUSTOM") throw new DraftDocumentError("La validité personnalisée se règle dans l'éditeur OtaBill.");
  const title = input.title?.trim() || null;
  const devis = await createWithDocumentNumber<{ id: string }>({
    prisma, userId, prefix: "D", log, now,
    create: (tx, number) => tx.devis.create({
      data: {
        number,
        status: "DRAFT",
        amountCts: totals.totalCts,
        currency,
        // Même format que l'éditeur de devis : le jour ISO, en heure suisse.
        date: businessDay(now),
        issueDate: middayOf(businessDay(now)),
        payment: defaults.payment,
        legal: defaults.legal,
        clientReference: input.clientReference?.trim() || null,
        subtitle: title,
        showSubtitle: true,
        validityMode,
        validityDate: null,
        clientId: input.clientId,
        userId,
        lines: { create: lines },
      },
      select: { id: true },
    }),
  });
  await recordDocumentEvent(prisma, { userId, docType: "devis", docId: devis.id, type: "CREATED", source: "system" });
  return devis.id;
}

export type DraftInvoiceInput = {
  clientId?: string | null;
  quoteId?: string | null;
  title?: string | null;
  dueMode?: string | null;
  lines?: ApiLineInput[] | null;
};

export const DRAFT_DUE_MODES: DueMode[] = ["RECEPTION", "NET_15", "NET_30", "NET_45", "NET_60"];

export async function createDraftInvoice({ prisma, userId, log, now = new Date() }: DraftDeps, input: DraftInvoiceInput) {
  const quote = input.quoteId
    ? await prisma.devis.findFirst({
      where: { id: input.quoteId, userId },
      select: {
        id: true, clientId: true, currency: true, status: true, subtitle: true, payment: true, legal: true,
        facture: { select: { id: true } },
        lines: { orderBy: { id: "asc" }, select: { label: true, description: true, quantityMilli: true, unitPriceCts: true, vatRateCode: true, unit: true } },
      },
    })
    : null;
  if (input.quoteId) {
    if (!quote) throw new DraftDocumentError("Ce devis n'existe pas sur ce compte.");
    if (input.clientId && input.clientId !== quote.clientId) throw new DraftDocumentError("Le client de la facture doit correspondre au devis source.");
    if (quote.status !== "ACCEPTED") throw new DraftDocumentError("Seul un devis accepté peut être converti en facture.");
    if (quote.facture) throw new DraftDocumentError("Ce devis a déjà été converti en facture.");
  }
  const clientId = quote?.clientId ?? input.clientId;
  if (!clientId) throw new DraftDocumentError("Indique le client de la facture (clientId) ou un devis accepté (quoteId).");
  const rawLines: ApiLineInput[] | undefined = input.lines?.length
    ? input.lines
    : quote?.lines.map((line) => ({
      label: line.label, description: line.description, quantity: fromMilli(line.quantityMilli),
      unitPrice: fromCents(line.unitPriceCts), vatRateCode: line.vatRateCode, unit: line.unit,
    }));
  if (!rawLines?.length) throw new DraftDocumentError("Une facture a besoin d'au moins une ligne.");

  const defaults = await draftDefaults(prisma, userId, clientId);
  const { lines, totals, currency } = await resolveDocumentLines(prisma, userId, rawLines);
  if (totals.totalCts <= 0) throw new DraftDocumentError("Le montant de la facture doit être strictement positif.");
  const dueMode = parseDueMode(input.dueMode);
  if (dueMode === "CUSTOM") throw new DraftDocumentError("L'échéance personnalisée se règle dans l'éditeur OtaBill.");
  const due = resolveDue(dueMode, now);
  const title = (input.title?.trim() || quote?.subtitle?.trim()) || null;
  const facture = await createWithDocumentNumber<{ id: string }>({
    prisma, userId, prefix: "F", log, now,
    create: (tx, number) => tx.facture.create({
      data: {
        number,
        // Invariant absolu : un brouillon. L'émission passe par POST /:id/issue.
        status: "DRAFT",
        amountCts: totals.totalCts,
        currency: quote?.currency ?? currency,
        date: formatDocumentDate(now),
        issueDate: now,
        dueMode: due.dueMode,
        dueDays: due.dueDays,
        dueDate: due.dueDate,
        due: due.due,
        paidAt: null,
        paymentMethod: null,
        payment: quote?.payment ?? defaults.payment,
        legal: quote?.legal ?? defaults.legal,
        subtitle: title,
        showSubtitle: Boolean(title),
        clientId,
        devisId: quote?.id ?? null,
        userId,
        lines: { create: lines },
      },
      select: { id: true },
    }),
  });
  await recordDocumentEvent(prisma, { userId, docType: "facture", docId: facture.id, type: "CREATED", source: "system" });
  return facture.id;
}

export type DraftUpdateInput = {
  type: "quote" | "invoice";
  id: string;
  // Version affichée à l'utilisateur : la mise à jour échoue si le document a
  // changé entre-temps (compare-and-swap, comme les éditeurs).
  version: number;
  title?: string | null;
  lines: ApiLineInput[];
};

// Remplace l'objet et les lignes d'un BROUILLON. Un devis envoyé ou une
// facture émise ne passent jamais par ici ; le statut ne change pas.
export async function updateDraftDocument({ prisma, userId }: DraftDeps, input: DraftUpdateInput) {
  const { lines, totals } = await resolveDocumentLines(prisma, userId, input.lines);
  const label = input.type === "quote" ? "du devis" : "de la facture";
  if (totals.totalCts <= 0) throw new DraftDocumentError(`Le montant ${label} doit être strictement positif.`);
  const title = input.title === undefined ? undefined : (input.title?.trim() || null);
  const conflict = "Ce document a été modifié ailleurs entre-temps. Recharge l'aperçu avant de réessayer.";
  const locked = "Seul un brouillon peut être modifié ici.";

  if (input.type === "quote") {
    const existing = await prisma.devis.findFirst({ where: { id: input.id, userId }, select: { id: true, status: true } });
    if (!existing) throw new DraftDocumentError("Ce devis n'existe pas sur ce compte.");
    if (existing.status !== "DRAFT") throw new DraftDocumentError(locked);
    await prisma.$transaction(async (tx) => {
      const changed = await tx.devis.updateMany({
        where: { id: existing.id, userId, version: input.version, status: "DRAFT" },
        data: { version: { increment: 1 }, amountCts: totals.totalCts, publicTokenHash: null, ...(title === undefined ? {} : { subtitle: title }) },
      });
      if (changed.count !== 1) throw new DraftDocumentError(conflict);
      // Même règle que l'éditeur : modifier un devis désactive ses liens.
      await revokeQuoteLinks(tx, userId, existing.id);
      await tx.devisLine.deleteMany({ where: { devisId: existing.id } });
      await tx.devisLine.createMany({ data: lines.map((line) => ({ ...line, devisId: existing.id })) });
    });
    return existing.id;
  }

  const existing = await prisma.facture.findFirst({ where: { id: input.id, userId }, select: { id: true, status: true, issuedAt: true, issuanceToken: true, kind: true } });
  if (!existing) throw new DraftDocumentError("Cette facture n'existe pas sur ce compte.");
  if (existing.status !== "DRAFT" || existing.issuedAt || existing.issuanceToken || existing.kind !== "INVOICE") throw new DraftDocumentError(locked);
  await prisma.$transaction(async (tx) => {
    const changed = await tx.facture.updateMany({
      where: { id: existing.id, userId, version: input.version, status: "DRAFT", issuedAt: null, issuanceToken: null },
      data: { version: { increment: 1 }, amountCts: totals.totalCts, ...(title === undefined ? {} : { subtitle: title, showSubtitle: Boolean(title) }) },
    });
    if (changed.count !== 1) throw new DraftDocumentError(conflict);
    await tx.factureLine.deleteMany({ where: { factureId: existing.id } });
    await tx.factureLine.createMany({ data: lines.map((line) => ({ ...line, factureId: existing.id })) });
  });
  return existing.id;
}
