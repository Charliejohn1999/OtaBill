import { randomBytes, createHash } from "node:crypto";

// Jeton d'accès public d'un document : 256 bits d'entropie encodés en base64url.
// Non séquentiel et non prédictible → pas d'énumération ni de brute force
// réaliste. Le client détient le secret (dans l'URL) ; la base ne stocke que son
// hash SHA-256 (cf. hashPublicToken) — une fuite de base n'ouvre aucun document.
export function generatePublicToken(): string {
  return randomBytes(32).toString("base64url");
}

// Hash stocké en base (jamais le token en clair), même approche que les jetons de
// réinitialisation de mot de passe.
export function hashPublicToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Construit l'URL publique d'un document à partir de l'URL du frontend.
export function publicDocumentUrl(frontendUrl: string, token: string): string {
  const base = frontendUrl.replace(/\/+$/, "");
  return `${base}/p/${token}`;
}

export type ResolvedToken = { docType: "devis" | "facture"; devisId: string | null; factureId: string | null };

// Crée un nouveau token public (hash stocké) pointant vers un document. Ne
// révoque JAMAIS les tokens existants : une facture peut avoir plusieurs liens
// actifs (emails/relances) résolvant le même artefact immuable.
export async function createPublicToken(
  prisma: any,
  input: { docType: "devis" | "facture"; docId: string },
): Promise<string> {
  const token = generatePublicToken();
  await prisma.publicDocumentToken.create({
    data: {
      tokenHash: hashPublicToken(token),
      docType: input.docType,
      devisId: input.docType === "devis" ? input.docId : null,
      factureId: input.docType === "facture" ? input.docId : null,
    },
  });
  return token;
}

// Résout un token public en clair vers son document, uniquement s'il est actif
// (non révoqué et non expiré). Ne renvoie jamais le hash ni d'ID énumérable.
export async function resolvePublicToken(prisma: any, token: string): Promise<ResolvedToken | null> {
  const record = await prisma.publicDocumentToken.findUnique({
    where: { tokenHash: hashPublicToken(token) },
    select: { docType: true, devisId: true, factureId: true, revokedAt: true, expiresAt: true },
  });
  if (!record || record.revokedAt) return null;
  if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) return null;
  return { docType: record.docType, devisId: record.devisId, factureId: record.factureId };
}

// Révoque tous les tokens actifs d'un devis (règle « une version publique
// active » : un nouvel envoi d'une version modifiée invalide les précédents).
export async function revokeDevisTokens(prisma: any, devisId: string): Promise<void> {
  await prisma.publicDocumentToken.updateMany({
    where: { devisId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
