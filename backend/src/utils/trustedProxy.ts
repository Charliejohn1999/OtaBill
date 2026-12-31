import { isIP } from "node:net";

// Confiance accordée aux en-têtes X-Forwarded-* (audit de décembre 2026,
// SEC-01). `trustProxy: true` croyait toute la chaîne : un visiteur écrivait
// lui-même l'adresse retenue par la limite de débit. On ne croit plus qu'UN
// saut, et seulement s'il vient du réseau interne (le conteneur Nginx ou un
// proxy local). Nginx remplace X-Forwarded-For par l'adresse qu'il a établie :
// `request.ip` est donc cette adresse, jamais une valeur fournie par le client.

function ipv4Octets(address: string): number[] | null {
  const parts = address.split(".").map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? parts : null;
}

// Boucle locale et plages privées (RFC 1918, ULA IPv6), y compris une adresse
// IPv4 écrite au format IPv6 (`::ffff:172.18.0.3`).
export function isInternalAddress(address: string | null | undefined): boolean {
  if (!address) return false;
  const value = address.toLowerCase().startsWith("::ffff:") ? address.slice(7) : address;
  const family = isIP(value);
  if (family === 4) {
    const octets = ipv4Octets(value);
    if (!octets) return false;
    const [a, b] = octets;
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (family === 6) {
    const lower = value.toLowerCase();
    return lower === "::1" || /^f[cd][0-9a-f]{2}:/.test(lower);
  }
  return false;
}

// Fonction `trustProxy` de Fastify : `hop` vaut 0 pour l'adresse de la socket,
// 1 pour la dernière entrée de X-Forwarded-For, etc.
export function trustInternalProxyHop(address: string, hop: number): boolean {
  return hop === 0 && isInternalAddress(address);
}
