// Délai maximal des appels au serveur. Sans lui, un serveur qui ne répondait
// pas laissait l'écran en attente sans un mot (audit de décembre 2026, FE-03).
// Passé le délai, la requête est annulée et l'écran reçoit une erreur avec un
// message qui dit quoi faire.

// Délai par défaut : au-dessus de tout ce que le serveur attend lui-même
// (rendu PDF 15 s, fournisseur d'e-mail 10 s).
export const DEFAULT_TIMEOUT_MS = 30_000;
// Commandes qui enchaînent plusieurs étapes lentes (émission, envoi).
export const SLOW_TIMEOUT_MS = 60_000;
// Brouillon rédigé par l'assistant : le serveur laisse jusqu'à 120 s au modèle.
export const ASSISTANT_TIMEOUT_MS = 130_000;

export function timeoutMessage(method = "GET") {
  // Une création ou une commande (POST) a pu aboutir sans que la réponse
  // revienne : la relancer sans regarder pourrait la faire deux fois. Lire,
  // enregistrer par-dessus (PUT, PATCH) ou supprimer se rejoue sans risque.
  return String(method).toUpperCase() === "POST"
    ? "Le serveur n'a pas répondu à temps. Avant de recommencer, vérifie que l'action n'a pas déjà été prise en compte."
    : "Le serveur n'a pas répondu à temps. Vérifie ta connexion, puis réessaie.";
}

export const NETWORK_MESSAGE = "Connexion au serveur impossible. Vérifie ta connexion, puis réessaie.";

function coded(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

// `handle(response)` lit la réponse. Il s'exécute dans le délai : une réponse
// dont le corps n'arrive jamais est annulée comme une requête sans réponse.
export async function fetchWithTimeout(url, options = {}, { timeoutMs = DEFAULT_TIMEOUT_MS, handle = (response) => response, fetcher = fetch } = {}) {
  const controller = new AbortController();
  const outer = options.signal;
  const forward = () => controller.abort(outer.reason);
  if (outer) {
    if (outer.aborted) forward();
    else outer.addEventListener("abort", forward, { once: true });
  }
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const response = await fetcher(url, { ...options, signal: controller.signal });
    return await handle(response);
  } catch (error) {
    if (timedOut) throw coded(timeoutMessage(options.method), "TIMEOUT");
    // Annulation voulue par l'écran (saisie plus récente, fermeture) : l'erreur d'origine.
    if (outer?.aborted) throw error;
    // fetch signale une coupure réseau par un TypeError au texte propre à chaque navigateur.
    if (error instanceof TypeError) throw coded(NETWORK_MESSAGE, "NETWORK");
    throw error;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", forward);
  }
}

// Lit jusqu'au bout le corps d'une réponse dont l'écran ne fait rien (session
// expirée). Laissé en suspens, il garde sa connexion ouverte : la page ne
// finit jamais de charger, et plusieurs réponses ainsi abandonnées bloquent
// les suivantes.
export async function discardBody(response) {
  try {
    await response.arrayBuffer();
  } catch {
    // Corps déjà lu ou connexion coupée : rien à libérer.
  }
}
