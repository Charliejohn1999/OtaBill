// Client de l'API publique (page client sans compte). Aucune session/cookie :
// l'autorisation passe uniquement par le token dans l'URL.
import { fetchWithTimeout } from "../utils/fetchWithTimeout";

const API = import.meta.env.VITE_API_URL || "/api";

async function readJson(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    throw new Error("Réponse inattendue du serveur.");
  }
}

// La page publique s'adresse au client du prestataire : elle le vouvoie, y
// compris quand le serveur ne répond pas.
async function publicFetch(url, options, handle) {
  try {
    return await fetchWithTimeout(url, options, { handle });
  } catch (error) {
    if (error?.code === "TIMEOUT") error.message = "Le serveur n'a pas répondu à temps. Vérifiez votre connexion, puis réessayez.";
    if (error?.code === "NETWORK") error.message = "Connexion au serveur impossible. Vérifiez votre connexion, puis réessayez.";
    throw error;
  }
}

export function tokenFromPath() {
  const match = window.location.pathname.match(/\/p\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function fetchPublicDocument(token) {
  return publicFetch(`${API}/public/documents/${encodeURIComponent(token)}`, {}, async (res) => {
    if (res.status === 404) throw Object.assign(new Error("Document introuvable."), { code: 404 });
    // Lien désactivé : le devis a été rouvert et modifié après l'envoi.
    if (res.status === 410) {
      const data = await readJson(res).catch(() => null);
      throw Object.assign(new Error(data?.error || "Ce lien n'est plus valable."), { code: 410 });
    }
    if (!res.ok) throw new Error("Impossible de charger le document.");
    return readJson(res);
  });
}

export function publicPdfUrl(token) {
  return `${API}/public/documents/${encodeURIComponent(token)}/pdf`;
}

export async function acceptPublicDevis(token, signerName) {
  // Accepter deux fois est sans effet (le serveur rend la même acceptation) :
  // après un délai dépassé, le client peut simplement recommencer.
  return publicFetch(`${API}/public/documents/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ signerName, accept: true }),
  }, async (res) => {
    const data = await readJson(res);
    if (!res.ok) throw new Error(data?.error || "L'acceptation a échoué.");
    return data;
  });
}
