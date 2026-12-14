// Liens entrants qui portent une intention : demande de connexion d'une
// application (/oauth/authorize) et propositions préparées hors de l'app
// (connexion MCP, voir docs/mcp.md). Ils doivent survivre à l'écran de
// connexion et ouvrir le bon écran pré-rempli, sans jamais rien créer seuls.

const RETURN_KEY = "otabill_return_to";
const RETURN_TTL_MS = 15 * 60 * 1000;

export const OAUTH_AUTHORIZE_PATH = "/oauth/authorize";

// Intention portée par l'URL. `draft` demande un chargement (brouillon IA),
// `prefill` s'applique tel quel à l'éditeur.
export function proposalFromLocation(pathname, search) {
  const query = new URLSearchParams(search || "");
  if (pathname === "/devis/nouveau" && query.get("brouillon")) {
    return { type: "draft", draftId: query.get("brouillon"), clientId: query.get("client") || "" };
  }
  if (pathname === "/factures/nouvelle" && query.get("devis")) {
    return { type: "prefill", prefill: { fromDevis: query.get("devis") } };
  }
  if (/^\/factures\/[^/]+$/.test(pathname) && pathname !== "/factures/nouvelle" && query.get("relance") === "1") {
    return { type: "prefill", prefill: { openSend: true } };
  }
  return null;
}

export function isResumablePath(pathname, search) {
  return pathname === OAUTH_AUTHORIZE_PATH || Boolean(proposalFromLocation(pathname, search));
}

function safeStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

// Mémorise la page demandée avant la connexion. Par onglet (sessionStorage),
// limitée aux chemins ci-dessus et à quelques minutes.
export function rememberReturnPath(pathname, search, storage = safeStorage(), now = Date.now()) {
  if (!storage || !isResumablePath(pathname, search)) return false;
  try {
    storage.setItem(RETURN_KEY, JSON.stringify({ path: `${pathname}${search || ""}`, at: now }));
    return true;
  } catch {
    return false;
  }
}

export function takeReturnPath(storage = safeStorage(), now = Date.now()) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(RETURN_KEY);
    if (!raw) return null;
    storage.removeItem(RETURN_KEY);
    const saved = JSON.parse(raw);
    if (typeof saved?.path !== "string" || now - Number(saved.at) > RETURN_TTL_MS) return null;
    // Chemin interne uniquement : jamais d'URL absolue ni de « //hôte ».
    const url = new URL(saved.path, "https://otabill.invalid");
    if (url.origin !== "https://otabill.invalid" || !saved.path.startsWith("/") || saved.path.startsWith("//")) return null;
    return isResumablePath(url.pathname, url.search) ? saved.path : null;
  } catch {
    return null;
  }
}

// Brouillon IA (API /ai/drafts/:id) -> pré-remplissage de l'éditeur de devis.
export function draftToPrefill(record, clientId = "") {
  const quote = record?.result?.quote || record?.result || null;
  if (!record?.id || !quote || !Array.isArray(quote.lines)) return null;
  return {
    aiDraftId: record.id,
    aiDraftTitle: quote.title || record.title || "",
    aiDraftSummary: quote.summary || "",
    subtitle: quote.title || record.title || "",
    lines: quote.lines.map((line) => ({
      label: line.label || "Prestation",
      description: line.description || "",
      qty: Number(line.quantity) || 1,
      price: Number(line.unitPrice) || 0,
      ...(line.unit ? { unit: line.unit } : {}),
    })),
    payment: quote.paymentTerms || "",
    legal: quote.legalMentions || "",
    clientId,
  };
}
