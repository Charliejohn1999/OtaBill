import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let api;

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
  };
}

describe("financial API commands", () => {
  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    ({ api } = await import("./api.js"));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("forwards the payment idempotency key and keeps the optimistic version", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({
      facture: {
        id: "facture-1",
        number: "F-2026-0001",
        version: 8,
        status: "payée",
        amount: 500,
        lines: [],
      },
      replayed: false,
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await api.factures.pay("facture-1", {
      idempotencyKey: "payment-intent-2026-0001",
      paidAt: "2026-07-12",
      paymentMethod: "Virement",
      expectedVersion: 7,
    });

    expect(result.facture.version).toBe(8);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/factures/facture-1/pay");
    expect(options.headers["Idempotency-Key"]).toBe("payment-intent-2026-0001");
    expect(JSON.parse(options.body)).toEqual({
      paidAt: "2026-07-12",
      paymentMethod: "Virement",
      expectedVersion: 7,
    });
  });

  it("refuses a financial command without an idempotency key before fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.factures.createAvoir("facture-1", { reason: "Correction" }))
      .rejects.toThrow("Clé d'idempotence de commande manquante");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
