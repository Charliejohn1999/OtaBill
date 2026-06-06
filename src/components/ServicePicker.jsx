import React, { useState, useEffect, useMemo } from "react";
import { Search, Star, Plus, X } from "lucide-react";
import { api } from "../utils/api";
import { EUR } from "../utils";

export function ServicePicker({ onSelect, onClose }) {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.services.list({ active: true }).then(setServices).finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search) return services;
    const q = search.toLowerCase();
    return services.filter(s =>
      s.name.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q) ||
      (s.category || "").toLowerCase().includes(q)
    );
  }, [services, search]);

  const favorites = filtered.filter(s => s.favorite);
  const others = filtered.filter(s => !s.favorite);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)", maxHeight: "70vh" }}>
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Ajouter depuis la bibliothèque
          </div>
          <button onClick={onClose} className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)" }}>
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-3">
          <div className="flex items-center gap-2 px-3 h-9 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <Search size={15} style={{ color: "var(--faint)" }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une prestation…" autoFocus
              className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {loading ? (
            <div className="text-center py-8 text-sm" style={{ color: "var(--muted)" }}>Chargement...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-sm" style={{ color: "var(--muted)" }}>
              {search ? "Aucun résultat." : "Aucune prestation disponible."}
            </div>
          ) : (
            <>
              {favorites.length > 0 && (
                <div className="mb-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Favoris</div>
                  {favorites.map(s => (
                    <ServiceRow key={s.id} service={s} onSelect={onSelect} />
                  ))}
                </div>
              )}
              {others.length > 0 && (
                <div>
                  {favorites.length > 0 && <div className="text-[11px] font-semibold uppercase tracking-wide mb-2 mt-3" style={{ color: "var(--faint)" }}>Toutes</div>}
                  {others.map(s => (
                    <ServiceRow key={s.id} service={s} onSelect={onSelect} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ServiceRow({ service, onSelect }) {
  return (
    <button onClick={() => onSelect(service)}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors hover:opacity-80"
      style={{ background: "var(--surface2)", marginBottom: 6 }}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{service.name}</span>
          {service.favorite && <Star size={11} style={{ color: "var(--amber)", fill: "var(--amber)" }} />}
        </div>
        {service.description && <div className="text-[11px] truncate" style={{ color: "var(--faint)" }}>{service.description}</div>}
      </div>
      <div className="text-right shrink-0">
        <div className="font-mono text-xs font-medium" style={{ color: "var(--text)" }}>{EUR(service.unitPrice)}</div>
        {service.unit && <div className="text-[10px]" style={{ color: "var(--faint)" }}>/ {service.unit}</div>}
      </div>
      <Plus size={15} style={{ color: "var(--accent)" }} />
    </button>
  );
}
