// Cycle de vie des documents : écriture d'événements (append-only) et
// sérialisation en timeline lisible. Le STATUT du document reste géré à part
// (Devis.status / Facture.status) ; ici on ne fait qu'ajouter des faits.

export const DOCUMENT_EVENT_TYPES = [
  "CREATED",
  "ISSUED",
  "SENT",
  "DELIVERED",
  "OPENED",
  "VIEWED",
  "ACCEPTED",
  // Confirmation de l'accord envoyée au client après son acceptation en ligne.
  "CONFIRMATION_SENT",
  "FAILED",
  "BOUNCED",
  "PAID",
  "REMINDER_SENT",
  "STATUS_CHANGED",
] as const;

export type DocumentEventType = (typeof DOCUMENT_EVENT_TYPES)[number];
export type EventSource = "system" | "provider" | "public" | "user";
export type DocType = "devis" | "facture";

export type RecordEventInput = {
  userId: string;
  docType: DocType;
  docId: string;
  type: DocumentEventType;
  source: EventSource;
  occurredAt?: Date;
  providerEventId?: string | null;
  // Clé d'idempotence : si un événement avec la même clé existe déjà, on ne
  // recrée rien (webhooks rejoués, ouvertures multiples…).
  dedupeKey?: string | null;
  metadata?: Record<string, unknown> | null;
};

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

// Écrit un événement. Idempotent quand `dedupeKey` est fourni : une violation
// d'unicité (même clé déjà présente) est absorbée et renvoie created:false.
export async function recordDocumentEvent(
  prisma: any,
  input: RecordEventInput,
): Promise<{ created: boolean }> {
  const data = {
    userId: input.userId,
    docType: input.docType,
    devisId: input.docType === "devis" ? input.docId : null,
    factureId: input.docType === "facture" ? input.docId : null,
    type: input.type,
    source: input.source,
    occurredAt: input.occurredAt ?? new Date(),
    providerEventId: input.providerEventId ?? null,
    dedupeKey: input.dedupeKey ?? null,
    metadata: (input.metadata ?? undefined) as any,
  };

  try {
    await prisma.documentEvent.create({ data });
    return { created: true };
  } catch (error) {
    if (data.dedupeKey && isUniqueViolation(error)) {
      return { created: false };
    }
    throw error;
  }
}

type RawEvent = {
  id: string;
  type: string;
  occurredAt: Date;
  metadata: unknown;
};

function readString(metadata: unknown, key: string): string | null {
  if (metadata && typeof metadata === "object" && key in (metadata as Record<string, unknown>)) {
    const value = (metadata as Record<string, unknown>)[key];
    return typeof value === "string" && value.trim() ? value.trim() : null;
  }
  return null;
}

// Libellé humain d'un événement. N'expose jamais de détail technique (nom de
// webhook, id provider, enum interne) — uniquement une phrase pour le client.
function labelFor(type: string, docType: DocType, metadata: unknown): string {
  const noun = docType === "devis" ? "Devis" : "Facture";
  switch (type) {
    case "CREATED":
      return docType === "devis" ? "Devis créé" : "Facture créée";
    case "ISSUED":
      return "Facture émise";
    case "SENT": {
      const to = readString(metadata, "toEmail");
      return to ? `${noun} envoyé${docType === "devis" ? "" : "e"} à ${to}` : `${noun} envoyé${docType === "devis" ? "" : "e"}`;
    }
    case "DELIVERED":
      return "Email remis";
    case "OPENED":
      return "Email ouvert";
    case "VIEWED":
      return docType === "devis" ? "Devis consulté" : "Facture consultée";
    case "ACCEPTED": {
      const signer = readString(metadata, "signerName");
      return signer ? `Devis accepté par ${signer}` : "Devis accepté";
    }
    case "CONFIRMATION_SENT": {
      const to = readString(metadata, "toEmail");
      return to ? `Confirmation de l'accord envoyée à ${to}` : "Confirmation de l'accord envoyée au client";
    }
    case "FAILED":
      if (readString(metadata, "purpose") === "acceptance-confirmation") return "La confirmation de l'accord n'a pas pu être envoyée au client";
      return "Échec de l'envoi de l'email";
    case "BOUNCED": {
      const to = readString(metadata, "toEmail");
      return to ? `Email non remis : la messagerie de ${to} l'a rejeté` : "Email non remis (rejeté par la messagerie du destinataire)";
    }
    case "PAID":
      return "Facture payée";
    case "REMINDER_SENT": {
      const stage = readString(metadata, "stageLabel");
      return stage ? `${stage} envoyée` : "Relance envoyée";
    }
    case "STATUS_CHANGED":
      if (readString(metadata, "reason") === "reopened") return "Devis rouvert pour modification, lien du client désactivé";
      return `${noun} : statut mis à jour`;
    default:
      return "Événement";
  }
}

// Timeline exposée à l'UI : id, type (clé métier stable pour les icônes),
// horodatage et libellé. Aucun champ technique (dedupeKey, providerEventId).
export function serializeTimeline(events: RawEvent[], docType: DocType) {
  return events.map((event) => ({
    id: event.id,
    type: event.type,
    occurredAt: event.occurredAt,
    label: labelFor(event.type, docType, event.metadata),
  }));
}
