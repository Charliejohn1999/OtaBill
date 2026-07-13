import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";

export const ACTIVE_ATTACHMENT_STORAGE_BACKEND = "postgres" as const;

type AttachmentDetector = {
  mimeType: string;
  extensions: ReadonlySet<string>;
  matches: (bytes: Buffer) => boolean;
};

const DETECTORS: AttachmentDetector[] = [
  {
    mimeType: "image/png",
    extensions: new Set(["png"]),
    matches: (bytes: Buffer) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  },
  {
    mimeType: "image/jpeg",
    extensions: new Set(["jpg", "jpeg"]),
    matches: (bytes: Buffer) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    mimeType: "image/webp",
    extensions: new Set(["webp"]),
    matches: (bytes: Buffer) => bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
  },
  {
    mimeType: "image/gif",
    extensions: new Set(["gif"]),
    matches: (bytes: Buffer) => bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6)),
  },
  {
    mimeType: "application/pdf",
    extensions: new Set(["pdf"]),
    matches: (bytes: Buffer) => bytes.length >= 5 && bytes.toString("ascii", 0, 5) === "%PDF-",
  },
  {
    mimeType: "image/heic",
    extensions: new Set(["heic", "heif"]),
    matches: (bytes: Buffer) => {
      if (bytes.length < 12 || bytes.toString("ascii", 4, 8) !== "ftyp") return false;
      const brand = bytes.toString("ascii", 8, 12);
      return new Set(["heic", "heix", "hevc", "hevx", "mif1", "msf1"]).has(brand);
    },
  },
];

const CLAIMED_MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/heif": "image/heic",
};

export type ValidatedAttachment = {
  bytes: Buffer;
  filename: string;
  mimeType: string;
  size: number;
  sha256: string;
};

export class AttachmentValidationError extends Error {
  constructor(message: string, public readonly statusCode: number = 400) {
    super(message);
    this.name = "AttachmentValidationError";
  }
}

export class AttachmentQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttachmentQuotaError";
  }
}

export class AttachmentNotFoundError extends Error {
  constructor() {
    super("Attachment or devis not found");
    this.name = "AttachmentNotFoundError";
  }
}

export class AttachmentIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttachmentIntegrityError";
  }
}

function decodeStrictBase64(data: string) {
  const raw = data.includes(",") ? data.slice(data.indexOf(",") + 1) : data;
  const compact = raw.replace(/\s/g, "");
  if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) {
    throw new AttachmentValidationError("Fichier illisible : encodage base64 invalide.");
  }
  const bytes = Buffer.from(compact, "base64");
  const canonical = bytes.toString("base64").replace(/=+$/, "");
  if (canonical !== compact.replace(/=+$/, "")) {
    throw new AttachmentValidationError("Fichier illisible : encodage base64 invalide.");
  }
  return bytes;
}

function sanitizeFilename(input: string) {
  const leaf = input.replace(/\\/g, "/").split("/").pop() || "";
  const clean = leaf.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!clean || clean === "." || clean === "..") {
    throw new AttachmentValidationError("Nom de fichier invalide.");
  }
  return clean.slice(0, 180);
}

export function validateAttachmentUpload(input: {
  filename: string;
  mimeType: string;
  data: string;
  maxBytes: number;
}): ValidatedAttachment {
  const bytes = decodeStrictBase64(input.data);
  if (bytes.length === 0) throw new AttachmentValidationError("Fichier vide.");
  if (bytes.length > input.maxBytes) {
    throw new AttachmentValidationError(
      `Fichier trop volumineux (${Math.floor(input.maxBytes / (1024 * 1024))} Mo maximum).`,
      413,
    );
  }

  const detected = DETECTORS.find((candidate) => candidate.matches(bytes));
  if (!detected) {
    throw new AttachmentValidationError("Contenu de fichier non autorisé ou type réel non reconnu.", 415);
  }

  const claimed = CLAIMED_MIME_ALIASES[input.mimeType.toLowerCase().trim()] || input.mimeType.toLowerCase().trim();
  if (claimed !== detected.mimeType) {
    throw new AttachmentValidationError("Le type déclaré ne correspond pas au contenu réel du fichier.", 415);
  }

  const filename = sanitizeFilename(input.filename);
  const extension = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "";
  if (!detected.extensions.has(extension)) {
    throw new AttachmentValidationError("L’extension ne correspond pas au contenu réel du fichier.", 415);
  }

  return {
    bytes,
    filename,
    mimeType: detected.mimeType,
    size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

export type AttachmentQuotas = {
  maxFilesPerDevis: number;
  maxFilesPerTenant: number;
  maxBytesPerTenant: number;
};

type AttachmentRecord = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  data: Uint8Array | null;
  sha256: string | null;
  storageBackend: string;
  storageKey: string;
  createdAt: Date;
};

const metadataSelect = {
  id: true,
  filename: true,
  mimeType: true,
  size: true,
  sha256: true,
  createdAt: true,
} as const;

export class PostgresAttachmentStorage {
  readonly backend = ACTIVE_ATTACHMENT_STORAGE_BACKEND;

  async putForDevis(prisma: any, input: {
    userId: string;
    devisId: string;
    attachment: ValidatedAttachment;
    quotas: AttachmentQuotas;
  }) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await prisma.$transaction(async (tx: any) => {
          // Sérialise les réservations de quota d'un tenant entre tous ses devis.
          await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.userId}, 0))`);

          const devis = await tx.devis.findFirst({
            where: { id: input.devisId, userId: input.userId },
            select: { id: true },
          });
          if (!devis) throw new AttachmentNotFoundError();

          const [tenantUsage, devisCount] = await Promise.all([
            tx.devisAttachment.aggregate({
              where: { devis: { userId: input.userId } },
              _count: { _all: true },
              _sum: { size: true },
            }),
            tx.devisAttachment.count({ where: { devisId: input.devisId } }),
          ]);

          const tenantCount = tenantUsage._count._all;
          const tenantBytes = tenantUsage._sum.size || 0;
          if (devisCount >= input.quotas.maxFilesPerDevis) {
            throw new AttachmentQuotaError(`Limite de ${input.quotas.maxFilesPerDevis} pièces jointes atteinte pour ce devis.`);
          }
          if (tenantCount >= input.quotas.maxFilesPerTenant) {
            throw new AttachmentQuotaError(`Quota de ${input.quotas.maxFilesPerTenant} pièces jointes atteint pour ce compte.`);
          }
          if (tenantBytes + input.attachment.size > input.quotas.maxBytesPerTenant) {
            throw new AttachmentQuotaError("Quota de stockage du compte dépassé.");
          }

          const storageKey = `tenants/${input.userId}/devis/${input.devisId}/attachments/${randomUUID()}-${input.attachment.sha256}`;
          return tx.devisAttachment.create({
            data: {
              devisId: input.devisId,
              filename: input.attachment.filename,
              mimeType: input.attachment.mimeType,
              size: input.attachment.size,
              data: new Uint8Array(input.attachment.bytes),
              sha256: input.attachment.sha256,
              storageBackend: this.backend,
              storageKey,
            },
            select: metadataSelect,
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if ((error as { code?: string })?.code === "P2034" && attempt < 3) continue;
        throw error;
      }
    }
    throw new Error("Unreachable attachment transaction state");
  }

  read(record: AttachmentRecord) {
    if (record.storageBackend !== this.backend || !record.data) {
      throw new AttachmentIntegrityError("Backend de stockage indisponible pour cet objet.");
    }
    const bytes = Buffer.from(record.data);
    if (bytes.length !== record.size) {
      throw new AttachmentIntegrityError("La taille stockée ne correspond pas aux métadonnées.");
    }
    if (record.sha256) {
      const actual = createHash("sha256").update(bytes).digest("hex");
      if (actual !== record.sha256) {
        throw new AttachmentIntegrityError("Le hash stocké ne correspond pas au contenu.");
      }
    }
    return bytes;
  }

  async delete(prisma: any, id: string) {
    await prisma.devisAttachment.delete({ where: { id } });
  }
}

export type AttachmentStorage = PostgresAttachmentStorage;

export function createAttachmentStorage(backend: string = ACTIVE_ATTACHMENT_STORAGE_BACKEND): AttachmentStorage {
  if (backend !== ACTIVE_ATTACHMENT_STORAGE_BACKEND) {
    throw new Error(`Attachment storage backend '${backend}' is not implemented`);
  }
  return new PostgresAttachmentStorage();
}
