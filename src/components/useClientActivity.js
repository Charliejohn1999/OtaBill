import { useEffect, useState } from "react";
import { api } from "../utils/api";

export function useClientActivity(ids, revision) {
  const key = JSON.stringify(ids);
  const [state, setState] = useState({ key: null, data: null, error: "" });
  useEffect(() => {
    let cancelled = false;
    setState({ key, data: null, error: "" });
    const clientIds = JSON.parse(key);
    const chunks = [];
    for (let i = 0; i < clientIds.length; i += 100) chunks.push(clientIds.slice(i, i + 100));
    Promise.all(chunks.map((chunk) => api.clients.activity(chunk))).then((results) => {
      const data = Object.assign({}, ...results);
      for (const stats of Object.values(data)) stats.lastActivity = stats.lastActivity ? new Date(stats.lastActivity) : null;
      if (!cancelled) setState({ key, data, error: "" });
    }).catch((error) => { if (!cancelled) setState({ key, data: null, error: error.message || "Chiffres clients indisponibles." }); });
    return () => { cancelled = true; };
  }, [key, revision]);
  return state.key === key ? state : { data: null, error: "" };
}
