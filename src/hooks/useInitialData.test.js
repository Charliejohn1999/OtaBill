import { beforeAll, describe, expect, it, vi } from "vitest";

let RESOURCE_KEYS;
let createInitialDataState;
let loadResourcesBatch;
let markResourcesLoading;
let applyResourceBatchResult;
let isAllResourcesFailed;
let getViewResourceGate;
let formatResourceErrorTitle;
let upsertDocs;

function makeApiMock(overrides = {}) {
  return {
    clients: {
      listPage: vi.fn(async () => ({
        items: [{ id: "c-1", name: "Studio Marius" }],
        nextCursor: "cur-c",
      })),
      ...overrides.clients,
    },
    devis: {
      listPage: vi.fn(async () => ({
        items: [{ id: "d-1", number: "D-2026-0001", createdAt: "2026-07-10T10:00:00Z" }],
        nextCursor: "cur-d",
      })),
      ...overrides.devis,
    },
    factures: {
      listPage: vi.fn(async () => ({
        items: [{ id: "f-1", number: "F-2026-0001", createdAt: "2026-07-11T10:00:00Z" }],
        nextCursor: null,
      })),
      ...overrides.factures,
    },
    settings: {
      documents: {
        get: vi.fn(async () => ({ primaryColor: "#0F766E", showLogo: true })),
        ...overrides.documentSettings,
      },
    },
    dashboard: {
      summary: vi.fn(async () => ({
        currency: "EUR",
        paid: { count: 2, amountCts: 240000, averageCts: 120000 },
        unpaid: { count: 1, amountCts: 80000 },
        overdueCount: 0,
        devis: [],
        factures: [],
        monthlyRevenue: [],
        movements: [],
      })),
      ...overrides.dashboard,
    },
  };
}

describe("useInitialData initial loading and failure isolation", () => {
  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      configurable: true,
    });
    const mod = await import("./useInitialData.js");
    RESOURCE_KEYS = mod.RESOURCE_KEYS;
    createInitialDataState = mod.createInitialDataState;
    loadResourcesBatch = mod.loadResourcesBatch;
    markResourcesLoading = mod.markResourcesLoading;
    applyResourceBatchResult = mod.applyResourceBatchResult;
    isAllResourcesFailed = mod.isAllResourcesFailed;
    getViewResourceGate = mod.getViewResourceGate;
    formatResourceErrorTitle = mod.formatResourceErrorTitle;
    upsertDocs = mod.upsertDocs;
  });

  it("loads all initial resources cleanly when every endpoint succeeds", async () => {
    const apiMock = makeApiMock();
    const initial = markResourcesLoading(createInitialDataState(), RESOURCE_KEYS);
    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiMock, 50);
    const next = applyResourceBatchResult(initial, batch);

    expect(next.clients).toHaveLength(1);
    expect(next.devis).toHaveLength(1);
    expect(next.factures).toHaveLength(1);
    expect(next.pageCursors).toEqual({ clients: "cur-c", devis: "cur-d", factures: null });
    expect(next.documentSettings.primaryColor).toBe("#0F766E");
    expect(next.dashboardSummary?.paid?.amountCts).toBe(240000);
    expect(isAllResourcesFailed(next.resources)).toBe(false);
    for (const key of RESOURCE_KEYS) {
      expect(next.resources[key]).toEqual({ status: "ready", error: null });
    }
  });

  it("isolates a dashboard summary failure so clients, devis, factures and settings stay usable", async () => {
    const apiMock = makeApiMock({
      dashboard: {
        summary: vi.fn(async () => {
          throw new Error("Agrégation indisponible (HTTP 500)");
        }),
      },
    });

    const initial = markResourcesLoading(createInitialDataState(), RESOURCE_KEYS);
    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiMock);
    const next = applyResourceBatchResult(initial, batch);

    expect(isAllResourcesFailed(next.resources)).toBe(false);
    expect(next.clients).toHaveLength(1);
    expect(next.devis).toHaveLength(1);
    expect(next.factures).toHaveLength(1);
    expect(next.dashboardSummary).toBeNull();
    expect(next.resources.dashboard).toEqual({
      status: "error",
      error: "Agrégation indisponible (HTTP 500)",
    });

    // Other views stay accessible without being blocked by the dashboard failure.
    expect(getViewResourceGate("clients", next.resources).status).toBe("ready");
    expect(getViewResourceGate("devis", next.resources).status).toBe("ready");
    expect(getViewResourceGate("factures", next.resources).status).toBe("ready");
    expect(getViewResourceGate("apparence", next.resources).status).toBe("ready");
    expect(getViewResourceGate("suivi", next.resources).status).toBe("ready");

    // Dashboard itself explicitly reports an error rather than silent empty data.
    expect(getViewResourceGate("dashboard", next.resources)).toEqual({
      status: "error",
      failedKeys: ["dashboard"],
      retrying: false,
      errorMessage: "Agrégation indisponible (HTTP 500)",
    });
  });

  it("isolates a single core resource failure and blocks only views that depend on it", async () => {
    const apiMock = makeApiMock({
      factures: {
        listPage: vi.fn(async () => {
          throw new Error("Erreur base de données factures");
        }),
      },
    });

    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiMock);
    const next = applyResourceBatchResult(createInitialDataState(), batch);

    expect(isAllResourcesFailed(next.resources)).toBe(false);
    expect(getViewResourceGate("dashboard", next.resources).status).toBe("ready");
    expect(getViewResourceGate("clients", next.resources).status).toBe("ready");
    expect(getViewResourceGate("devis", next.resources).status).toBe("ready");
    expect(getViewResourceGate("apparence", next.resources).status).toBe("ready");

    // Views needing factures are gated so they never show a silent empty list.
    expect(getViewResourceGate("factures", next.resources)).toMatchObject({
      status: "error",
      failedKeys: ["factures"],
      errorMessage: "Erreur base de données factures",
    });
    expect(getViewResourceGate("facture-edit", next.resources)).toMatchObject({
      status: "error",
      failedKeys: ["factures"],
    });
    expect(getViewResourceGate("suivi", next.resources)).toMatchObject({
      status: "error",
      failedKeys: ["factures"],
    });
  });

  it("gates appearance and editors when documentSettings fails so defaults are never silently shown", async () => {
    const apiMock = makeApiMock({
      documentSettings: {
        get: vi.fn(async () => {
          throw new Error("Réglages indisponibles");
        }),
      },
    });

    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiMock);
    const next = applyResourceBatchResult(createInitialDataState(), batch);

    expect(isAllResourcesFailed(next.resources)).toBe(false);
    expect(getViewResourceGate("apparence", next.resources)).toMatchObject({
      status: "error",
      failedKeys: ["documentSettings"],
    });
    expect(getViewResourceGate("devis-new", next.resources)).toMatchObject({
      status: "error",
      failedKeys: ["documentSettings"],
    });
    expect(getViewResourceGate("clients", next.resources).status).toBe("ready");
    expect(getViewResourceGate("dashboard", next.resources).status).toBe("ready");
  });

  it("detects a total outage when all initial resources fail", async () => {
    const fail = vi.fn(async () => {
      throw new Error("Backend injoignable");
    });
    const apiMock = makeApiMock({
      clients: { listPage: fail },
      devis: { listPage: fail },
      factures: { listPage: fail },
      documentSettings: { get: fail },
      dashboard: { summary: fail },
    });

    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiMock);
    const next = applyResourceBatchResult(createInitialDataState(), batch);

    expect(isAllResourcesFailed(next.resources)).toBe(true);
  });

  it("rejects malformed null or missing-items payloads instead of treating them as empty data", async () => {
    const apiMock = makeApiMock({
      clients: { listPage: vi.fn(async () => ({})) },
      documentSettings: { get: vi.fn(async () => null) },
      dashboard: { summary: vi.fn(async () => null) },
    });

    const batch = await loadResourcesBatch(["clients", "documentSettings", "dashboard"], apiMock);
    expect(batch.clients.ok).toBe(false);
    expect(batch.documentSettings.ok).toBe(false);
    expect(batch.dashboard.ok).toBe(false);
  });

  it("retries only a failed resource while keeping already-loaded resources intact", async () => {
    const failingApi = makeApiMock({
      dashboard: {
        summary: vi.fn(async () => {
          throw new Error("Timeout dashboard");
        }),
      },
    });
    const firstBatch = await loadResourcesBatch(RESOURCE_KEYS, failingApi);
    const afterFirst = applyResourceBatchResult(createInitialDataState(), firstBatch);

    // During retry, dashboard stays gated with retrying=true so UI does not flash empty data.
    const duringRetry = markResourcesLoading(afterFirst, ["dashboard"]);
    expect(getViewResourceGate("dashboard", duringRetry.resources)).toEqual({
      status: "error",
      failedKeys: ["dashboard"],
      retrying: true,
      errorMessage: "Timeout dashboard",
    });

    const recoveredApi = makeApiMock();
    const retryBatch = await loadResourcesBatch(["dashboard"], recoveredApi);
    const afterRetry = applyResourceBatchResult(duringRetry, retryBatch);

    expect(afterRetry.resources.dashboard).toEqual({ status: "ready", error: null });
    expect(afterRetry.dashboardSummary?.paid?.amountCts).toBe(240000);
    // Existing loaded resources and cursors remain untouched.
    expect(afterRetry.clients).toBe(afterFirst.clients);
    expect(afterRetry.pageCursors).toEqual(afterFirst.pageCursors);
    expect(recoveredApi.clients.listPage).not.toHaveBeenCalled();
  });

  it("preserves an existing dashboard summary when a subsequent refresh fails", async () => {
    const healthyApi = makeApiMock();
    const healthyState = applyResourceBatchResult(
      createInitialDataState(),
      await loadResourcesBatch(RESOURCE_KEYS, healthyApi),
    );

    const failingRefreshApi = makeApiMock({
      dashboard: {
        summary: vi.fn(async () => {
          throw new Error("Échec rafraîchissement");
        }),
      },
    });
    const afterFailedRefresh = applyResourceBatchResult(
      markResourcesLoading(healthyState, ["dashboard"]),
      await loadResourcesBatch(["dashboard"], failingRefreshApi),
    );

    expect(afterFailedRefresh.dashboardSummary).toBe(healthyState.dashboardSummary);
    expect(afterFailedRefresh.resources.dashboard).toEqual({
      status: "error",
      error: "Échec rafraîchissement",
    });
  });

  it("merges documents without duplicates and keeps newest-first order", () => {
    const current = [
      { id: "d-2", number: "D-2", createdAt: "2026-07-12T10:00:00Z" },
      { id: "d-1", number: "D-1", createdAt: "2026-07-10T10:00:00Z" },
    ];
    const merged = upsertDocs(current, [
      { id: "d-1", number: "D-1-updated", createdAt: "2026-07-10T10:00:00Z" },
      { id: "d-3", number: "D-3", createdAt: "2026-07-13T10:00:00Z" },
    ]);

    expect(merged.map((d) => d.id)).toEqual(["d-3", "d-2", "d-1"]);
    expect(merged[2].number).toBe("D-1-updated");
  });

  it("formats isolated resource error titles in French sentence case", () => {
    expect(formatResourceErrorTitle(["factures"])).toBe("Impossible de charger les factures");
    expect(formatResourceErrorTitle(["clients", "factures"])).toBe("Impossible de charger les clients et les factures");
    expect(formatResourceErrorTitle(["clients", "devis", "factures"])).toBe(
      "Impossible de charger les clients, les devis et les factures",
    );
  });
});
