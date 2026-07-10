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
