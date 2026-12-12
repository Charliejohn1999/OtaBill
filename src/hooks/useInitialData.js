import { useCallback, useRef, useState } from "react";
import { api } from "../utils/api";
import { normalizeDocumentSettings } from "../utils/documentSettings";

export const INITIAL_PAGE_SIZE = 50;

export const RESOURCE_KEYS = ["clients", "devis", "factures", "documentSettings", "dashboard"];

export const RESOURCE_LABELS = {
  clients: "les clients",
  devis: "les devis",
  factures: "les factures",
  documentSettings: "les réglages des documents",
  dashboard: "le tableau de bord",
};

// Ressources initiales requises pour chaque vue. Une panne sur une ressource
// n'empêche pas d'utiliser les vues qui n'en dépendent pas, mais empêche
// d'afficher une liste vide silencieuse ou des réglages par défaut trompeurs.
export const VIEW_REQUIRED_RESOURCES = {
  dashboard: ["dashboard"],
  suivi: ["clients", "devis", "factures"],
  clients: ["clients"],
  client: ["clients"],
  devis: ["devis", "clients"],
  "devis-new": ["clients", "devis", "documentSettings"],
  "devis-edit": ["clients", "devis", "documentSettings"],
  factures: ["factures", "clients"],
  "facture-new": ["clients", "devis", "factures", "documentSettings"],
  "facture-edit": ["clients", "factures", "documentSettings"],
  apparence: ["documentSettings"],
  settings: [],
  assistant: [],
  admin: [],
};

export function createInitialResourceStates() {
  return {
    clients: { status: "idle", error: null },
    devis: { status: "idle", error: null },
    factures: { status: "idle", error: null },
    documentSettings: { status: "idle", error: null },
    dashboard: { status: "idle", error: null },
  };
}

export function createInitialDataState() {
  return {
    clients: [],
    devis: [],
    factures: [],
    documentSettings: normalizeDocumentSettings(),
    dashboardSummary: null,
    pageCursors: { clients: null, devis: null, factures: null },
    resources: createInitialResourceStates(),
  };
}

export function getErrorMessage(error, fallback = "Impossible de contacter le serveur.") {
  if (typeof error === "string" && error.trim()) return error.trim();
  if (error && typeof error.message === "string" && error.message.trim()) return error.message.trim();
  return fallback;
}

// Ajoute des documents chargés à part (onglet filtré, page suivante) sans
// doublon, en gardant l'ordre serveur : création la plus récente d'abord.
export function upsertDocs(current, items) {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of items) byId.set(item.id, item);
  const merged = [...byId.values()];
  if (merged.every((item) => item.createdAt)) {
    merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  return merged;
}

function assertPagePayload(page, label) {
  if (!page || !Array.isArray(page.items)) {
    throw new Error(`Réponse invalide lors du chargement de ${label}.`);
  }
  return { items: page.items, nextCursor: page.nextCursor || null };
}

export async function fetchResource(key, apiClient = api, pageSize = INITIAL_PAGE_SIZE) {
  switch (key) {
    case "clients":
      return assertPagePayload(await apiClient.clients.listPage({ limit: pageSize }), RESOURCE_LABELS.clients);
    case "devis":
      return assertPagePayload(await apiClient.devis.listPage({ limit: pageSize }), RESOURCE_LABELS.devis);
    case "factures":
      return assertPagePayload(await apiClient.factures.listPage({ limit: pageSize }), RESOURCE_LABELS.factures);
    case "documentSettings": {
      const settings = await apiClient.settings.documents.get();
      if (!settings || typeof settings !== "object") {
        throw new Error(`Réponse invalide lors du chargement de ${RESOURCE_LABELS.documentSettings}.`);
      }
      return normalizeDocumentSettings(settings);
    }
    case "dashboard": {
      const summary = await apiClient.dashboard.summary();
      if (!summary || typeof summary !== "object") {
        throw new Error(`Réponse invalide lors du chargement de ${RESOURCE_LABELS.dashboard}.`);
      }
      return summary;
    }
    default:
      throw new Error(`Ressource inconnue : ${key}`);
  }
}

export async function loadResourcesBatch(keys = RESOURCE_KEYS, apiClient = api, pageSize = INITIAL_PAGE_SIZE) {
  const uniqueKeys = [...new Set(keys)].filter((key) => RESOURCE_KEYS.includes(key));
  const settled = await Promise.allSettled(
    uniqueKeys.map((key) => fetchResource(key, apiClient, pageSize)),
  );
  const batch = {};
  uniqueKeys.forEach((key, index) => {
    const outcome = settled[index];
    if (outcome.status === "fulfilled") {
      batch[key] = { ok: true, data: outcome.value };
    } else {
      batch[key] = {
        ok: false,
        error: getErrorMessage(outcome.reason, `Impossible de charger ${RESOURCE_LABELS[key]}.`),
      };
    }
  });
  return batch;
}

export function markResourcesLoading(state, keys) {
  const nextResources = { ...state.resources };
  for (const key of keys) {
    if (!RESOURCE_KEYS.includes(key)) continue;
    nextResources[key] = { ...nextResources[key], status: "loading" };
  }
  return { ...state, resources: nextResources };
}

export function applyResourceBatchResult(state, batch) {
  let nextClients = state.clients;
  let nextDevis = state.devis;
  let nextFactures = state.factures;
  let nextDocumentSettings = state.documentSettings;
  let nextDashboardSummary = state.dashboardSummary;
  const nextCursors = { ...state.pageCursors };
  const nextResources = { ...state.resources };

  for (const [key, result] of Object.entries(batch)) {
    if (!RESOURCE_KEYS.includes(key)) continue;
    if (result.ok) {
      if (key === "clients") {
        nextClients = result.data.items;
        nextCursors.clients = result.data.nextCursor;
      } else if (key === "devis") {
        nextDevis = result.data.items;
        nextCursors.devis = result.data.nextCursor;
      } else if (key === "factures") {
        nextFactures = result.data.items;
        nextCursors.factures = result.data.nextCursor;
      } else if (key === "documentSettings") {
        nextDocumentSettings = result.data;
      } else if (key === "dashboard") {
        nextDashboardSummary = result.data;
      }
      nextResources[key] = { status: "ready", error: null };
    } else {
      // On conserve les éventuelles données déjà chargées (ex. rafraîchissement
      // du tableau de bord après mutation) et on garde une erreur explicite pour
      // éviter d'afficher des données vides silencieuses.
      nextResources[key] = { status: "error", error: result.error };
    }
  }

  return {
    clients: nextClients,
    devis: nextDevis,
    factures: nextFactures,
    documentSettings: nextDocumentSettings,
    dashboardSummary: nextDashboardSummary,
    pageCursors: nextCursors,
    resources: nextResources,
  };
}

export function isAllResourcesFailed(resources) {
  return RESOURCE_KEYS.every((key) => resources[key]?.status === "error");
}

export function getViewRequiredResources(view) {
  return Object.prototype.hasOwnProperty.call(VIEW_REQUIRED_RESOURCES, view)
    ? VIEW_REQUIRED_RESOURCES[view]
    : VIEW_REQUIRED_RESOURCES.dashboard;
}

export function getViewResourceGate(view, resources) {
  const required = getViewRequiredResources(view);
  const failedKeys = required.filter((key) => {
    const entry = resources[key];
    return entry?.status === "error" || (entry?.status === "loading" && Boolean(entry?.error));
  });

  if (failedKeys.length > 0) {
    const retrying = failedKeys.some((key) => resources[key]?.status === "loading");
    const firstError = failedKeys.map((key) => resources[key]?.error).find(Boolean) || null;
    return { status: "error", failedKeys, retrying, errorMessage: firstError };
  }

  const pending = required.some((key) => resources[key]?.status !== "ready");
  if (pending) {
    return { status: "loading", failedKeys: [], retrying: false, errorMessage: null };
  }

  return { status: "ready", failedKeys: [], retrying: false, errorMessage: null };
}

export function formatResourceErrorTitle(failedKeys) {
  const labels = [...new Set(failedKeys)]
    .map((key) => RESOURCE_LABELS[key])
    .filter(Boolean);
  if (labels.length === 0) return "Impossible de charger vos données";
  if (labels.length === 1) return `Impossible de charger ${labels[0]}`;
  if (labels.length === 2) return `Impossible de charger ${labels[0]} et ${labels[1]}`;
  return `Impossible de charger ${labels.slice(0, -1).join(", ")} et ${labels[labels.length - 1]}`;
}

function createRequestCounters() {
  return { clients: 0, devis: 0, factures: 0, documentSettings: 0, dashboard: 0 };
}

export function useInitialData({ apiClient = api, pageSize = INITIAL_PAGE_SIZE, onToast } = {}) {
  const [state, setState] = useState(createInitialDataState);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(null);

  const sessionGenRef = useRef(0);
  const resourceReqRef = useRef(createRequestCounters());
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const resetData = useCallback(() => {
    sessionGenRef.current += 1;
    resourceReqRef.current = createRequestCounters();
    setState(createInitialDataState());
    setInitialLoading(false);
    setLoadingMore(null);
  }, []);

  const loadInitialData = useCallback(async () => {
    const sessionGen = sessionGenRef.current + 1;
    sessionGenRef.current = sessionGen;

    const reqIds = {};
    for (const key of RESOURCE_KEYS) {
      resourceReqRef.current[key] += 1;
      reqIds[key] = resourceReqRef.current[key];
    }

    setInitialLoading(true);
    setLoadingMore(null);
    setState(markResourcesLoading(createInitialDataState(), RESOURCE_KEYS));

    const batch = await loadResourcesBatch(RESOURCE_KEYS, apiClient, pageSize);
    if (sessionGen !== sessionGenRef.current) return;

    const currentBatch = {};
    for (const [key, result] of Object.entries(batch)) {
      if (resourceReqRef.current[key] === reqIds[key]) {
        currentBatch[key] = result;
        if (!result.ok) {
          console.error(`Failed to load ${key}:`, result.error);
        }
      }
    }

    setState((prev) => applyResourceBatchResult(prev, currentBatch));
    setInitialLoading(false);
  }, [apiClient, pageSize]);

  // Les callbacks déjà transmis à une mutation gardent leur session d’origine.
  const generation = sessionGenRef.current;
  const isCurrentSession = useCallback(() => generation === sessionGenRef.current, [generation]);

  const retryResources = useCallback(async (keys) => {
    if (!isCurrentSession()) return;
    const uniqueKeys = [...new Set(keys)].filter((key) => RESOURCE_KEYS.includes(key));
    if (uniqueKeys.length === 0) return;

    const sessionGen = sessionGenRef.current;
    const reqIds = {};
    for (const key of uniqueKeys) {
      resourceReqRef.current[key] += 1;
      reqIds[key] = resourceReqRef.current[key];
    }

    setState((prev) => markResourcesLoading(prev, uniqueKeys));

    const batch = await loadResourcesBatch(uniqueKeys, apiClient, pageSize);
    if (sessionGen !== sessionGenRef.current) return;

    const currentBatch = {};
    for (const [key, result] of Object.entries(batch)) {
      if (resourceReqRef.current[key] === reqIds[key]) {
        currentBatch[key] = result;
        if (!result.ok) {
          console.error(`Failed to reload ${key}:`, result.error);
        }
      }
    }

    setState((prev) => applyResourceBatchResult(prev, currentBatch));
  }, [apiClient, pageSize, isCurrentSession]);

  const refreshDashboard = useCallback(() => retryResources(["dashboard"]), [retryResources]);

  const setClients = useCallback((updater) => {
    if (!isCurrentSession()) return;
    setState((prev) => ({
      ...prev,
      clients: typeof updater === "function" ? updater(prev.clients) : updater,
    }));
  }, [isCurrentSession]);

  const setDevis = useCallback((updater) => {
    if (!isCurrentSession()) return;
    setState((prev) => ({
      ...prev,
      devis: typeof updater === "function" ? updater(prev.devis) : updater,
    }));
  }, [isCurrentSession]);

  const setFactures = useCallback((updater) => {
    if (!isCurrentSession()) return;
    setState((prev) => ({
      ...prev,
      factures: typeof updater === "function" ? updater(prev.factures) : updater,
    }));
  }, [isCurrentSession]);

  const setDocumentSettings = useCallback((updater) => {
    if (!isCurrentSession()) return;
    setState((prev) => ({
      ...prev,
      resources: { ...prev.resources, documentSettings: { status: "ready", error: null } },
      documentSettings: typeof updater === "function" ? updater(prev.documentSettings) : updater,
    }));
  }, [isCurrentSession]);

  const mergeDocs = useCallback((kind, items) => {
    if (!isCurrentSession() || !items?.length) return;
    setState((prev) => (
      kind === "devis"
        ? { ...prev, devis: upsertDocs(prev.devis, items) }
        : { ...prev, factures: upsertDocs(prev.factures, items) }
    ));
  }, [isCurrentSession]);

  const loadMoreResource = useCallback(async (resource) => {
    const cursor = state.pageCursors[resource];
    if (!isCurrentSession() || !cursor || loadingMore || state.resources[resource].status !== "ready") return;
    const request = resourceReqRef.current[resource];
    const sessionGen = sessionGenRef.current;
    setLoadingMore(resource);
    try {
      const page = assertPagePayload(
        await apiClient[resource].listPage({ limit: pageSize, cursor }),
        RESOURCE_LABELS[resource],
      );
      if (!isCurrentSession() || request !== resourceReqRef.current[resource]) return;
      setState((prev) => {
        if (resource === "clients") {
          const known = new Set(prev.clients.map((item) => item.id));
          return {
            ...prev,
            clients: [...prev.clients, ...page.items.filter((item) => !known.has(item.id))],
            pageCursors: { ...prev.pageCursors, clients: page.nextCursor },
          };
        }
        if (resource === "devis") {
          return {
            ...prev,
            devis: upsertDocs(prev.devis, page.items),
            pageCursors: { ...prev.pageCursors, devis: page.nextCursor },
          };
        }
        return {
          ...prev,
          factures: upsertDocs(prev.factures, page.items),
          pageCursors: { ...prev.pageCursors, factures: page.nextCursor },
        };
      });
    } catch (error) {
      if (isCurrentSession() && request === resourceReqRef.current[resource]) {
        onToastRef.current?.("Erreur : " + (error.message || "chargement de la page suivante impossible"));
      }
    } finally {
      if (sessionGen === sessionGenRef.current) {
        setLoadingMore(null);
      }
    }
  }, [apiClient, loadingMore, pageSize, state.pageCursors, state.resources, isCurrentSession]);

  const allResourcesFailed = !initialLoading && isAllResourcesFailed(state.resources);

  return {
    clients: state.clients,
    devis: state.devis,
    factures: state.factures,
    documentSettings: state.documentSettings,
    dashboardSummary: state.dashboardSummary,
    pageCursors: state.pageCursors,
    resources: state.resources,
    initialLoading,
    allResourcesFailed,
    loadingMore,
    loadInitialData,
    retryResources,
    refreshDashboard,
    resetData,
    isCurrentSession,
    setClients,
    setDevis,
    setFactures,
    setDocumentSettings,
    mergeDocs,
    loadMoreResource,
  };
}
