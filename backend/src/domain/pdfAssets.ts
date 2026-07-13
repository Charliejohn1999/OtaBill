const MAX_LOGO_BYTES = 512 * 1024;
const MAX_LOGO_DIMENSION = 4096;
const MAX_LOGO_PIXELS = 16_000_000;
const DATA_URI = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

const MAGIC: Record<string, (bytes: Buffer) => boolean> = {
  "image/png": (bytes) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  "image/jpeg": (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/webp": (bytes) => bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP",
};

function jpegDimensions(bytes: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) { offset += 1; continue; }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0xd9) { offset += 2; continue; }
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) return null;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function imageDimensions(mime: string, bytes: Buffer): { width: number; height: number } | null {
  if (mime === "image/png" && bytes.length >= 24) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (mime === "image/jpeg") return jpegDimensions(bytes);
  if (mime === "image/webp" && bytes.length >= 30) {
    const chunk = bytes.subarray(12, 16).toString("ascii");
    if (chunk === "VP8X") {
      return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
    }
    if (chunk === "VP8 ") {
      return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const b1 = bytes[21], b2 = bytes[22], b3 = bytes[23], b4 = bytes[24];
      return {
        width: 1 + (((b2 & 0x3f) << 8) | b1),
        height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | (b2 >> 6)),
      };
    }
  }
  return null;
}

export class PdfAssetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfAssetValidationError";
  }
}

export function validateLogoDataUri(value: string | null | undefined): string | null {
  if (value == null || value.trim() === "") return null;
  const input = value.trim();
  const match = DATA_URI.exec(input);
  if (!match) {
    throw new PdfAssetValidationError("Le logo doit être une image PNG, JPEG ou WebP intégrée, jamais une URL ou un SVG.");
  }

  const [, mime, base64] = match;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) {
    throw new PdfAssetValidationError("Le logo doit peser au maximum 512 Kio.");
  }
  if (!MAGIC[mime]?.(bytes)) {
    throw new PdfAssetValidationError("Le contenu du logo ne correspond pas à son type d'image déclaré.");
  }
  const dimensions = imageDimensions(mime, bytes);
  if (!dimensions || dimensions.width < 1 || dimensions.height < 1) {
    throw new PdfAssetValidationError("Les dimensions du logo sont illisibles.");
  }
  if (
    dimensions.width > MAX_LOGO_DIMENSION
    || dimensions.height > MAX_LOGO_DIMENSION
    || dimensions.width * dimensions.height > MAX_LOGO_PIXELS
  ) {
    throw new PdfAssetValidationError("Le logo ne doit pas dépasser 4096 px de côté ni 16 mégapixels.");
  }
  return input;
}

export function safeLogoDataUri(value: unknown): string | null {
  try {
    return validateLogoDataUri(typeof value === "string" ? value : null);
  } catch {
    return null;
  }
}
