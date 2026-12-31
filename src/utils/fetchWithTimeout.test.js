import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TIMEOUT_MS, NETWORK_MESSAGE, discardBody, fetchWithTimeout, timeoutMessage } from "./fetchWithTimeout.js";

// Serveur qui ne répond jamais : la promesse ne se termine que si la requête est annulée.
function silentServer() {
  const calls = [];
  const fetcher = (url, options) => new Promise((_resolve, reject) => {
    calls.push(options);
    options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
  return { fetcher, calls };
}

describe("délai des appels au serveur (FE-03)", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("annule une requête sans réponse après 30 secondes et dit quoi faire", async () => {
    const { fetcher, calls } = silentServer();
    const pending = fetchWithTimeout("/api/devis", {}, { fetcher });
    const outcome = pending.catch((error) => error);
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS - 1);
    expect(calls[0].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const error = await outcome;
    expect(calls[0].signal.aborted).toBe(true);
    expect(error.code).toBe("TIMEOUT");
    expect(error.message).toBe("Le serveur n'a pas répondu à temps. Vérifie ta connexion, puis réessaie.");
  });

  it("prévient qu'une création ou une commande a pu aboutir malgré tout", async () => {
    const { fetcher } = silentServer();
    const outcome = fetchWithTimeout("/api/factures", { method: "POST" }, { fetcher, timeoutMs: 500 }).catch((error) => error);
    await vi.advanceTimersByTimeAsync(500);
    expect((await outcome).message).toBe(timeoutMessage("POST"));
    expect(timeoutMessage("POST")).toMatch(/n'a pas déjà été prise en compte/);
    // Enregistrer par-dessus un brouillon se rejoue sans risque : simple invitation à réessayer.
    expect(timeoutMessage("PUT")).toBe(timeoutMessage("GET"));
    expect(timeoutMessage("DELETE")).toMatch(/puis réessaie/);
  });

  it("couvre aussi la lecture d'une réponse dont le corps n'arrive pas", async () => {
    const fetcher = (_url, options) => Promise.resolve({
      text: () => new Promise((_resolve, reject) => options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")))),
    });
    const outcome = fetchWithTimeout("/api/devis", {}, { fetcher, timeoutMs: 1000, handle: (response) => response.text() }).catch((error) => error);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await outcome).code).toBe("TIMEOUT");
  });

  it("rend la réponse et n'annule rien quand le serveur répond à temps", async () => {
    let signal;
    const fetcher = (_url, options) => { signal = options.signal; return Promise.resolve({ ok: true, body: "ok" }); };
    const result = await fetchWithTimeout("/api/devis", {}, { fetcher, handle: (response) => response.body });
    expect(result).toBe("ok");
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS * 2);
    expect(signal.aborted).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("laisse passer telle quelle l'annulation demandée par l'écran", async () => {
    const { fetcher } = silentServer();
    const screen = new AbortController();
    const outcome = fetchWithTimeout("/api/clients/site-suggestion", { method: "POST", signal: screen.signal }, { fetcher }).catch((error) => error);
    screen.abort();
    const error = await outcome;
    expect(error.name).toBe("AbortError");
    expect(error.code).not.toBe("TIMEOUT");
  });

  it("traduit une coupure réseau en message lisible", async () => {
    const fetcher = () => Promise.reject(new TypeError("Failed to fetch"));
    const error = await fetchWithTimeout("/api/devis", {}, { fetcher }).catch((e) => e);
    expect(error.code).toBe("NETWORK");
    expect(error.message).toBe(NETWORK_MESSAGE);
  });
});

describe("discardBody", () => {
  it("lit jusqu'au bout le corps d'une réponse dont l'écran ne fait rien", async () => {
    const arrayBuffer = vi.fn(() => Promise.resolve(new ArrayBuffer(29)));
    await discardBody({ status: 401, arrayBuffer });
    expect(arrayBuffer).toHaveBeenCalledTimes(1);
  });

  it("ne casse rien quand le corps est déjà lu ou la connexion coupée", async () => {
    await expect(discardBody({ status: 401, arrayBuffer: () => Promise.reject(new TypeError("body used already")) })).resolves.toBeUndefined();
    await expect(discardBody({ status: 401 })).resolves.toBeUndefined();
  });
});
