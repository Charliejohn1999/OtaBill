import { randomBytes } from "node:crypto";

// Jeton d'accès public d'un document : 256 bits d'entropie encodés en base64url.
// Non séquentiel et non prédictible → pas d'énumération ni de brute force
// réaliste. Généré au premier partage, stocké tel quel (unique en base).
export function generatePublicToken(): string {
  return randomBytes(32).toString("base64url");
}

// Construit l'URL publique d'un document à partir de l'URL du frontend.
export function publicDocumentUrl(frontendUrl: string, token: string): string {
  const base = frontendUrl.replace(/\/+$/, "");
  return `${base}/p/${token}`;
}
