// Client de l'API publique (page client sans compte). Aucune session/cookie :
// l'autorisation passe uniquement par le token dans l'URL.
const API = import.meta.env.VITE_API_URL || "/api";

async function readJson(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    throw new Error("Réponse inattendue du serveur.");
  }
}

export function tokenFromPath() {
  const match = window.location.pathname.match(/\/p\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function fetchPublicDocument(token) {
  const res = await fetch(`${API}/public/documents/${encodeURIComponent(token)}`);
  if (res.status === 404) throw Object.assign(new Error("Document introuvable."), { code: 404 });
  // Lien désactivé : le devis a été rouvert et modifié après l'envoi.
  if (res.status === 410) {
    const data = await readJson(res).catch(() => null);
    throw Object.assign(new Error(data?.error || "Ce lien n'est plus valable."), { code: 410 });
  }
  if (!res.ok) throw new Error("Impossible de charger le document.");
  return readJson(res);
}

export function publicPdfUrl(token) {
  return `${API}/public/documents/${encodeURIComponent(token)}/pdf`;
}

export async function acceptPublicDevis(token, signerName) {
  const res = await fetch(`${API}/public/documents/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ signerName, accept: true }),
  });
  const data = await readJson(res);
  if (!res.ok) throw new Error(data?.error || "L'acceptation a échoué.");
  return data;
}
