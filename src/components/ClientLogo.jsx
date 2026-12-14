import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { clientInitial, clientTone } from "../data/clientColors";
import { api } from "../utils/api";
import "../styles/client-logo.css";

const keyOf = (name) => String(name || "").trim().toLowerCase();
const ClientLogosContext = createContext(new Map());

// Nombre de recherches de logo lancées d'office par session : le reste se
// fait à la demande, depuis la fiche du client.
const AUTO_SEARCH_LIMIT = 12;
// Une recherche sans résultat est retentée après ce délai : un site peut
// avoir été en panne, ou le client a depuis mis un logo en ligne.
const RETRY_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

function needsSearch(client) {
  if (!client.logoSource) return true;
  if (client.logoSource !== "none") return false;
  const last = Date.parse(client.logoUpdatedAt || "");
  return !Number.isFinite(last) || Date.now() - last > RETRY_AFTER_MS;
}

// Rend les logos connus accessibles par nom de client (l'accueil ne connaît
// que les noms) et cherche, une fois et un par un, le logo des clients pour
// lesquels OtaBill n'a encore rien tenté.
export function ClientLogosProvider({ clients, onClientChange, children }) {
  const logos = useMemo(() => {
    const map = new Map();
    for (const client of clients || []) if (client.logoUrl) map.set(keyOf(client.name), client.logoUrl);
    return map;
  }, [clients]);

  const tried = useRef(new Set());
  const busy = useRef(false);
  useEffect(() => {
    if (busy.current || tried.current.size >= AUTO_SEARCH_LIMIT) return;
    const next = (clients || []).find((client) => needsSearch(client) && !tried.current.has(client.id));
    if (!next) return;
    tried.current.add(next.id);
    busy.current = true;
    api.clients.fetchLogo(next.id)
      .then((updated) => onClientChange?.(updated))
      .catch(() => {})
      .finally(() => { busy.current = false; });
  }, [clients, onClientChange]);

  return <ClientLogosContext.Provider value={logos}>{children}</ClientLogosContext.Provider>;
}

// Logo d'un client : son vrai logo quand OtaBill en a un, sinon une tuile
// générique à son initiale, d'une teinte stable tirée de son nom.
export function ClientLogo({ name, src, size = 28, className = "" }) {
  const logos = useContext(ClientLogosContext);
  const url = src === undefined ? logos.get(keyOf(name)) || null : src;
  const [brokenUrl, setBrokenUrl] = useState(null);
  const showImage = url && brokenUrl !== url;
  return (
    <span
      className={`otb-clogo ${className}`.trim()}
      data-tone={showImage ? undefined : clientTone(name)}
      style={{ "--clogo-size": `${size}px` }}
      aria-hidden="true"
    >
      {showImage
        ? <img src={url} alt="" loading="lazy" onError={() => setBrokenUrl(url)} />
        : clientInitial(name)}
    </span>
  );
}
