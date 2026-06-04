import { useEffect, useState } from "react";
import { COLORS, INIT_CLIENTS } from "../data/mock";
import { createClient, deleteClient, fetchClients, updateClient } from "../api/clients";
import { uid } from "../utils";

const CLIENTS_KEY = "otabill_clients";
const CLIENT_META_KEY = "otabill_client_meta";

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage is only a temporary fallback; API state remains the source when available.
  }
}

function colorFromId(id) {
  const sum = String(id || "").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return COLORS[sum % COLORS.length];
}

function readClientMeta() {
  const stored = readJson(CLIENT_META_KEY, {});
  const fallbackClients = readJson(CLIENTS_KEY, INIT_CLIENTS);

  return fallbackClients.reduce((meta, client) => ({
    ...meta,
    [client.id]: {
      type: stored[client.id]?.type || client.type || "Client",
      color: stored[client.id]?.color || client.color || colorFromId(client.id),
    },
  }), stored);
}

function persistClientMeta(id, client) {
  const meta = readClientMeta();
  meta[id] = {
    type: client.type || meta[id]?.type || "Client",
    color: client.color || meta[id]?.color || colorFromId(id),
  };
  writeJson(CLIENT_META_KEY, meta);
}

function removeClientMeta(id) {
  const meta = readClientMeta();
  delete meta[id];
  writeJson(CLIENT_META_KEY, meta);
}

function withClientMeta(client, meta = readClientMeta()) {
  const saved = meta[client.id] || {};
  return {
    ...client,
    type: client.type || saved.type || "Client",
    color: client.color || saved.color || colorFromId(client.id),
  };
}

function persistClients(clients) {
  writeJson(CLIENTS_KEY, clients);
}

export function useClients() {
  const [clients, setClients] = useState(() => readJson(CLIENTS_KEY, INIT_CLIENTS));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadClients() {
      setLoading(true);
      try {
        const apiClients = await fetchClients();
        if (cancelled) return;

        const meta = readClientMeta();
        const nextClients = apiClients.map((client) => withClientMeta(client, meta));
        setClients(nextClients);
        persistClients(nextClients);
        setError("");
      } catch {
        if (!cancelled) {
          setError("Backend indisponible : clients chargés depuis localStorage.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadClients();
    return () => {
      cancelled = true;
    };
  }, []);

  const addClient = async (draft) => {
    setSaving(true);
    try {
      const apiClient = await createClient(draft);
      persistClientMeta(apiClient.id, draft);
      const client = withClientMeta(apiClient);
      setClients((previous) => {
        const nextClients = [client, ...previous];
        persistClients(nextClients);
        return nextClients;
      });
      setError("");
      return client;
    } catch {
      const client = withClientMeta({ ...draft, id: draft.id || `c${uid()}` });
      setClients((previous) => {
        const nextClients = [client, ...previous];
        persistClients(nextClients);
        return nextClients;
      });
      setError("Création enregistrée localement : backend indisponible.");
      return client;
    } finally {
      setSaving(false);
    }
  };

  const saveClient = async (draft) => {
    setSaving(true);
    persistClientMeta(draft.id, draft);

    try {
      const apiClient = await updateClient(draft.id, draft);
      const client = withClientMeta(apiClient);
      setClients((previous) => {
        const nextClients = previous.map((item) => (item.id === client.id ? client : item));
        persistClients(nextClients);
        return nextClients;
      });
      setError("");
      return client;
    } catch {
      const client = withClientMeta(draft);
      setClients((previous) => {
        const nextClients = previous.map((item) => (item.id === client.id ? client : item));
        persistClients(nextClients);
        return nextClients;
      });
      setError("Modification enregistrée localement : backend indisponible ou client absent côté API.");
      return client;
    } finally {
      setSaving(false);
    }
  };

  const removeClient = async (id) => {
    setSaving(true);

    try {
      await deleteClient(id);
      setError("");
    } catch {
      setError("Suppression appliquée localement : backend indisponible ou client absent côté API.");
    } finally {
      removeClientMeta(id);
      setClients((previous) => {
        const nextClients = previous.filter((client) => client.id !== id);
        persistClients(nextClients);
        return nextClients;
      });
      setSaving(false);
    }
  };

  return {
    clients,
    clientsLoading: loading,
    clientsSaving: saving,
    clientsError: error,
    addClient,
    updateClient: saveClient,
    deleteClient: removeClient,
  };
}
