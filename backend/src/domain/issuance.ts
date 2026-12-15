import { createHash, randomUUID } from "node:crypto";
import { packFor } from "../countries/index.js";
import { businessDay, formatDay, parseDateOnly } from "./calendar.js";
import { formatDocumentDate } from "./documentDate.js";
import { isDueMode, parseDueMode, resolveDue } from "./dueTerms.js";
import { assertStatusTransition, type DocStatusValue } from "./status.js";
import { isNumberUniqueConstraint, peekNextDocumentNumber, reserveDocumentNumber } from "../utils/documentNumbers.js";
import { ConcurrentDocumentUpdateError } from "./statusCommands.js";

// Émission d'une facture : le moment où elle devient un document légal.
// Création/autosave et émission sont deux commandes distinctes. Une réservation
// courte empêche deux rendus concurrents ; un worker mort ne bloque pas la
// facture définitivement car la réservation expire.
//
// C'est aussi le moment où la facture reçoit son numéro (audit de décembre
// 2026, MET-03). Un brouillon n'en a pas : le numéro est pris au compteur dans
// la transaction qui fige la facture, donc une émission qui échoue ou un
// brouillon supprimé ne consomment rien, et la suite des numéros n'a pas de
// trou. Le PDF doit pourtant porter ce numéro avant la transaction : on le
// prévoit, on rend le PDF, puis la transaction vérifie que le compteur donne
// bien ce numéro. Si une autre émission du même compte l'a pris entre-temps,
// rien n'est écrit et l'émission recommence avec le numéro suivant.

export type IssuanceSource = { facture: any; user: any; settings: any };
export type RenderPdf = (source: IssuanceSource) => Promise<Buffer>;

const ISSUANCE_RESERVATION_TTL_MS = 2 * 60 * 1000;
// Nombre de rendus tentés quand des émissions concurrentes du même compte se
// disputent le numéro suivant. Au-delà, l'appelant reçoit un conflit
// temporaire et réessaie.
const MAX_NUMBER_ATTEMPTS = 4;

// File d'attente par compte, dans ce processus : les émissions d'un même
// compte se suivent au lieu de prévoir toutes le même numéro et de rendre
// leur PDF pour rien. Ce n'est qu'une politesse : la garantie reste la
// vérification du numéro dans la transaction, qui tient aussi entre deux
// processus (API et tâche de fond, ou plusieurs instances).
const issuanceQueues = new Map<string, Promise<unknown>>();

async function inIssuanceQueue<T>(userId: string, run: () => Promise<T>): Promise<T> {
  const previous = issuanceQueues.get(userId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(run);
  const settled = current.catch(() => undefined);
  issuanceQueues.set(userId, settled);
  try {
    return await current;
  } finally {
    if (issuanceQueues.get(userId) === settled) issuanceQueues.delete(userId);
  }
}

// Le numéro prévu pour le PDF a été attribué à un autre document.
class NumberTakenError extends Error {
  constructor() {
    super("Le numéro prévu a été attribué à un autre document.");
    this.name = "NumberTakenError";
  }
}

export class IssueValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues[0] ?? "Document non conforme.");
    this.name = "IssueValidationError";
  }
}

export class IssueInProgressError extends Error {
  readonly retryAfterSeconds = 2;

  constructor() {
    super("L'émission de cette facture est déjà en cours.");
    this.name = "IssueInProgressError";
  }
}

const factureInclude = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  devis: { include: { lines: { orderBy: { id: "asc" as const } } } },
};

export type IssueDates = {
  date: string;
  issueDate: Date;
  dueMode: string | null;
  dueDays: number | null;
  dueDate: Date | null;
  due: string | null;
};

// Dates d'une facture au moment de son émission (audit de décembre 2026,
// MET-02). La date d'un brouillon n'est qu'une date de travail : la facture
// porte la date du jour où elle est émise, et son échéance part de ce jour.
// Sans cela un brouillon du 1er novembre émis le 15 décembre partait daté de
// novembre, avec une échéance « 30 jours » déjà dépassée.
//
// Une échéance personnalisée antérieure au jour d'émission est refusée : le
// client recevrait une facture déjà en retard.
export function issueDatesFor(
  facture: { kind?: string | null; dueMode?: string | null; dueDays?: number | null; dueDate?: Date | string | null; due?: string | null },
  issuedAt: Date,
): IssueDates {
  const dated = { date: formatDocumentDate(issuedAt), issueDate: issuedAt };
  const kept = {
    dueMode: facture.dueMode ?? null,
    dueDays: facture.dueDays ?? null,
    dueDate: facture.dueDate ? new Date(facture.dueDate) : null,
    due: facture.due ?? null,
  };
  // Un avoir n'a pas d'échéance.
  if (facture.kind === "CREDIT_NOTE") return { ...dated, ...kept };
  // Anciennes factures à échéance libre (texte ou date sans mode) : inchangées.
  const legacyFreeDue = !isDueMode(facture.dueMode) && (kept.dueDate !== null || Boolean(kept.due?.trim()));
  if (legacyFreeDue) return { ...dated, ...kept };

  const mode = parseDueMode(facture.dueMode);
  if (mode === "CUSTOM") {
    const issueDay = businessDay(issuedAt);
    const dueDay = parseDateOnly(facture.dueDate ?? null);
    if (!dueDay) {
      throw new IssueValidationError(["Choisis la date d'échéance de la facture, ou un délai de paiement, avant de l'émettre."]);
    }
    if (dueDay < issueDay) {
      throw new IssueValidationError([
        `L'échéance (${formatDay(dueDay)}) est antérieure à la date de la facture (${formatDay(issueDay)}). Corrige l'échéance avant d'émettre.`,
      ]);
    }
  }
  const resolved = resolveDue(mode, issuedAt, facture.dueDate ?? null);
  return { ...dated, dueMode: resolved.dueMode, dueDays: resolved.dueDays, dueDate: resolved.dueDate, due: resolved.due };
}

function snapshotSettings(settings: any) {
  if (!settings) return null;
  const { id: _id, userId: _userId, createdAt: _createdAt, updatedAt: _updatedAt, ...content } = settings;
  return content;
}

function buildSnapshot(facture: any, user: any, settings: any, issuedAt: Date) {
  return {
    version: 2,
    issuedAt: issuedAt.toISOString(),
    number: facture.number,
    kind: facture.kind,
    statusAtIssue: facture.status,
    amountCts: facture.amountCts,
    currency: facture.currency,
    date: facture.date,
    issueDate: facture.issueDate ? new Date(facture.issueDate).toISOString() : null,
    due: facture.due,
    dueDate: facture.dueDate ? new Date(facture.dueDate).toISOString() : null,
    dueMode: facture.dueMode,
    dueDays: facture.dueDays,
    payment: facture.payment,
    legal: facture.legal,
    subtitle: facture.subtitle,
    showSubtitle: facture.showSubtitle,
    pdfSettings: facture.pdfSettings,
    devisId: facture.devisId,
    relatedFactureId: facture.relatedFactureId ?? null,
    client: facture.client && {
      id: facture.client.id,
      name: facture.client.name,
      companyName: facture.client.companyName,
      contact: facture.client.contact,
      email: facture.client.email,
      phone: facture.client.phone,
      address: facture.client.address,
      addressLine1: facture.client.addressLine1,
      addressLine2: facture.client.addressLine2,
      postalCode: facture.client.postalCode,
      city: facture.client.city,
      country: facture.client.country,
      siret: facture.client.siret,
      registryNumber: facture.client.registryNumber,
      establishmentNumber: facture.client.establishmentNumber,
      vatNumber: facture.client.vatNumber,
      legalForm: facture.client.legalForm,
    },
    lines: facture.lines.map((line: any) => ({
      label: line.label,
      description: line.description,
      quantityMilli: line.quantityMilli,
      unitPriceCts: line.unitPriceCts,
      unit: line.unit,
      vatRateCode: line.vatRateCode,
      vatRatePpm: line.vatRatePpm,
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
      qrIban: user.qrIban,
      bic: user.bic,
      bankName: user.bankName,
      paymentTerms: user.paymentTerms,
      countryCode: user.countryCode,
      defaultCurrency: user.defaultCurrency,
      vatRegime: user.vatRegime,
      emailSenderName: user.emailSenderName,
      emailReplyTo: user.emailReplyTo,
    },
    settings: snapshotSettings(settings),
  };
}

async function clearReservation(prisma: any, factureId: string, userId: string, token: string) {
  await prisma.facture.updateMany({
    where: { id: factureId, userId, issuedAt: null, issuanceToken: token },
    data: { issuanceToken: null, issuanceStartedAt: null },
  });
}

// Une tentative d'émission, réservation déjà posée : prévoit le numéro, rend
// le PDF, puis écrit tout dans une transaction qui attribue ce numéro.
async function issueReserved(
  prisma: any,
  userId: string,
  factureId: string,
  token: string,
  renderPdf: RenderPdf,
  source: "user" | "system",
) {
  const draft = await prisma.facture.findFirst({
    where: { id: factureId, userId, issuanceToken: token },
    include: factureInclude,
  });
  if (!draft) throw new IssueInProgressError();
  // La facture telle qu'elle sera émise : datée d'aujourd'hui, échéance
  // recalculée, numéro suivant du compteur. C'est elle qui est contrôlée,
  // rendue en PDF et figée.
  const issuedAt = new Date();
  const dates = issueDatesFor(draft, issuedAt);
  const prefix = draft.kind === "CREDIT_NOTE" ? "A" : "F";
  const number = await peekNextDocumentNumber(prisma, userId, prefix, issuedAt);
  const facture = { ...draft, ...dates, number };
  assertStatusTransition(
    facture.kind === "CREDIT_NOTE" ? "avoir" : "facture",
    facture.status as DocStatusValue,
    "ISSUED",
  );

  const [user, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.documentSettings.findUnique({ where: { userId } }),
  ]);

  if (user) {
    const pack = packFor(user.countryCode ?? "CH");
    const issues = pack.validateForIssue({
      emitter: { ...user, vatRegime: user.vatRegime },
      client: facture.client,
      lines: facture.lines,
      document: {
        number: facture.number,
        kind: facture.kind,
        amountCts: facture.amountCts,
        currency: facture.currency,
      },
    });
    if (issues.length > 0) throw new IssueValidationError(issues);
  }

  const pdf = await renderPdf({ facture, user, settings });
  const sha256 = createHash("sha256").update(pdf).digest("hex");
  const snapshot = buildSnapshot(facture, user, settings, issuedAt);

  return prisma.$transaction(async (tx: any) => {
    const ownedReservation = await tx.facture.findFirst({
      where: { id: facture.id, userId, issuedAt: null, issuanceToken: token, version: facture.version },
      select: { id: true },
    });
    if (!ownedReservation) {
      const current = await tx.facture.findFirst({
        where: { id: facture.id, userId },
        include: factureInclude,
      });
      if (current?.issuedAt) return current;
      throw new IssueInProgressError();
    }

    // Attribution réelle du numéro : la ligne du compteur est verrouillée
    // jusqu'à la fin de la transaction. Si elle ne donne pas le numéro imprimé
    // sur le PDF, la transaction est annulée et le compteur ne bouge pas.
    const reserved = await reserveDocumentNumber(tx, userId, prefix, issuedAt);
    if (reserved !== number) throw new NumberTakenError();

    await tx.factureArtifact.create({
      data: {
        factureId: facture.id,
        pdf: new Uint8Array(pdf),
        sha256,
        sizeBytes: pdf.length,
      },
    });
    const updated = await tx.facture.update({
      where: { id: facture.id, issuedAt: null, issuanceToken: token, version: facture.version },
      data: {
        status: "ISSUED",
        version: { increment: 1 },
        number,
        issuedAt,
        ...dates,
        snapshot,
        issuanceToken: null,
        issuanceStartedAt: null,
      },
      include: factureInclude,
    });
    await tx.documentEvent.create({
      data: {
        userId,
        docType: "facture",
        factureId: facture.id,
        type: "ISSUED",
        source,
        dedupeKey: `ISSUED:${facture.id}`,
        occurredAt: issuedAt,
      },
    });
    return updated;
  });
}

// Émet explicitement la facture. Appeler plusieurs fois après succès renvoie le
// même document sans nouveau rendu ; un appel concurrent reçoit un état 409
// contrôlé au lieu de créer un second artefact.
export async function issueFactureIfNeeded(
  prisma: any,
  userId: string,
  factureId: string,
  renderPdf: RenderPdf,
  source: "user" | "system" = "user",
  // Version que l'appelant a sous les yeux (celle de son dernier
  // enregistrement). Fournie, elle garantit que le contenu émis est celui-là :
  // une modification arrivée entre-temps fait échouer la commande (409).
  expectedVersion?: number,
) {
  const existing = await prisma.facture.findFirst({
    where: { id: factureId, userId },
    include: factureInclude,
  });
  if (!existing) return null;
  if (existing.issuedAt) return existing;
  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    throw new ConcurrentDocumentUpdateError();
  }

  const token = randomUUID();
  const startedAt = new Date();
  const staleBefore = new Date(startedAt.getTime() - ISSUANCE_RESERVATION_TTL_MS);
  const reservation = await prisma.facture.updateMany({
    where: {
      id: factureId,
      userId,
      issuedAt: null,
      // La réservation et le contrôle de version sont une seule écriture :
      // un enregistrement ne peut pas se glisser entre les deux.
      ...(expectedVersion !== undefined ? { version: expectedVersion } : {}),
      OR: [
        { issuanceToken: null },
        { issuanceStartedAt: null },
        { issuanceStartedAt: { lt: staleBefore } },
      ],
    },
    data: { issuanceToken: token, issuanceStartedAt: startedAt },
  });

  if (reservation.count !== 1) {
    const current = await prisma.facture.findFirst({
      where: { id: factureId, userId },
      include: factureInclude,
    });
    if (!current) return null;
    if (current.issuedAt) return current;
    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      throw new ConcurrentDocumentUpdateError();
    }
    throw new IssueInProgressError();
  }

  try {
    return await inIssuanceQueue(userId, async () => {
      for (let attempt = 1; attempt <= MAX_NUMBER_ATTEMPTS; attempt += 1) {
        try {
          return await issueReserved(prisma, userId, factureId, token, renderPdf, source);
        } catch (error) {
          // Numéro pris par une émission concurrente : rien n'a été écrit, on
          // recommence avec le numéro suivant (nouveau rendu).
          if (error instanceof NumberTakenError || isNumberUniqueConstraint(error)) continue;
          throw error;
        }
      }
      throw new IssueInProgressError();
    });
  } catch (error) {
    try {
      await clearReservation(prisma, factureId, userId, token);
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "Émission échouée et réservation impossible à libérer.");
    }
    throw error;
  }
}

