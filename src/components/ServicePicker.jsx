import React, { useState, useEffect, useMemo, useRef } from "react";
import { Search, Star, Plus, X } from "lucide-react";
import { api } from "../utils/api";
import { EUR } from "../utils";

export function ServicePicker({ onSelect, onClose }) {
  const [suggestions, setSuggestions] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.services.list().then(setSuggestions).finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search) return suggestions;
    const q = search.toLowerCase();
    return suggestions.filter(s =>
      s.label.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q)
    );
  }, [suggestions, search]);

  const favorites = filtered.filter(s => s.favorite);
  const others = filtered.filter(s => !s.favorite);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)", maxHeight: "70vh" }}>
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Suggestions de lignes
          </div>
          <button onClick={onClose} className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)" }}>
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-3">
          <div className="flex items-center gap-2 px-3 h-9 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <Search size={15} style={{ color: "var(--faint)" }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une ligne…" autoFocus
              className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {loading ? (
            <div className="text-center py-8 text-sm" style={{ color: "var(--muted)" }}>Chargement...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-sm" style={{ color: "var(--muted)" }}>
              {search ? "Aucun résultat." : "Aucune suggestion. Les lignes de vos devis et factures apparaîtront ici."}
            </div>
          ) : (
            <>
              {favorites.length > 0 && (
                <div className="mb-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Favoris</div>
                  {favorites.map(s => <SuggestionRow key={s.id} suggestion={s} onSelect={onSelect} />)}
                </div>
              )}
              {others.length > 0 && (
                <div>
                  {favorites.length > 0 && <div className="text-[11px] font-semibold uppercase tracking-wide mb-2 mt-3" style={{ color: "var(--faint)" }}>Toutes</div>}
                  {others.map(s => <SuggestionRow key={s.id} suggestion={s} onSelect={onSelect} />)}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SuggestionRow({ suggestion: s, onSelect }) {
  return (
    <button onClick={() => onSelect(s)}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors hover:opacity-80"
      style={{ background: "var(--surface2)", marginBottom: 6 }}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{s.label}</span>
          {s.favorite && <Star size={11} style={{ color: "var(--amber)", fill: "var(--amber)" }} />}
        </div>
        {s.description && <div className="text-[11px] truncate" style={{ color: "var(--faint)" }}>{s.description}</div>}
        <div className="text-[10px] flex gap-2 mt-0.5" style={{ color: "var(--faint)" }}>
          <span>{s.usageCount}× utilisé</span>
          {s.unit && <span>/ {s.unit}</span>}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="font-mono text-xs font-medium" style={{ color: "var(--text)" }}>{EUR(s.lastPrice)}</div>
        <div className="text-[10px]" style={{ color: "var(--faint)" }}>Moy. {EUR(s.averagePrice)}</div>
      </div>
      <Plus size={15} style={{ color: "var(--accent)" }} />
    </button>
  );
}

export function LabelAutocomplete({ value, onChange, suggestions, onSelect }) {
  const [focused, setFocused] = useState(false);
  const ref = useRef(null);

  const filtered = useMemo(() => {
    if (!value || value.length < 2 || !suggestions.length) return [];
    const q = value.toLowerCase();
    return suggestions.filter(s => s.label.toLowerCase().includes(q) && s.label !== value).slice(0, 5);
  }, [value, suggestions]);

  const show = focused && filtered.length > 0;

  useEffect(() => {
    if (!show) return;
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setFocused(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [show]);

  return (
    <div ref={ref} className="relative">
      <input value={value} onChange={e => { onChange(e.target.value); setFocused(true); }}
        onFocus={() => setFocused(true)}
        placeholder="Titre de la prestation"
        className="px-3 py-2 rounded-xl text-sm outline-none w-full"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
      {show && (
        <div className="absolute left-0 right-0 top-full mt-1 rounded-xl overflow-hidden z-20"
          style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}>
          {filtered.map(s => (
            <button key={s.id} type="button"
              className="w-full text-left px-3 py-2 text-sm transition-colors hover:opacity-80"
              style={{ borderBottom: "1px solid var(--border2)" }}
              onClick={() => { onSelect(s); setFocused(false); }}>
              <div className="flex items-center justify-between">
                <span className="truncate" style={{ color: "var(--text)" }}>{s.label}</span>
                <span className="font-mono text-xs shrink-0 ml-2" style={{ color: "var(--faint)" }}>{EUR(s.lastPrice)}</span>
              </div>
              <div className="text-[10px] flex gap-2 mt-0.5" style={{ color: "var(--faint)" }}>
                <span>{s.usageCount}× utilisé</span>
                <span>Moy. {EUR(s.averagePrice)}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
