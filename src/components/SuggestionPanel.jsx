import React, { useState, useMemo } from "react";
import { Search, Star, Plus, Clock, TrendingUp, Heart, X } from "lucide-react";
import { money } from "../utils";

const SECTIONS = [
  { id: "frequent", label: "Fréquentes", icon: TrendingUp },
  { id: "recent", label: "Récentes", icon: Clock },
  { id: "favorites", label: "Favoris", icon: Heart },
];

function filterAndSort(suggestions, search, section) {
  let list = suggestions.filter(s => !s.hidden);

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(s =>
      s.label.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q)
    );
  }

  switch (section) {
    case "favorites":
      return list.filter(s => s.favorite).sort((a, b) => b.usageCount - a.usageCount);
    case "recent":
      return [...list].sort((a, b) => new Date(b.lastUsedAt) - new Date(a.lastUsedAt)).slice(0, 20);
    default:
      return [...list].sort((a, b) => b.usageCount - a.usageCount).slice(0, 20);
  }
}

function SuggestionItem({ s, onSelect, compact, currency }) {
  return (
    <button onClick={() => onSelect(s)}
      className="w-full text-left rounded-lg transition-colors hover:opacity-80 group"
      style={{ background: "var(--surface2)", padding: compact ? "8px 10px" : "10px 12px" }}>
      <div className="flex items-start justify-between gap-1.5">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className={`font-medium truncate ${compact ? "text-[11px]" : "text-xs"}`} style={{ color: "var(--text)" }}>{s.label}</span>
            {s.favorite && <Star size={compact ? 9 : 10} style={{ color: "var(--amber)", fill: "var(--amber)" }} />}
          </div>
          {s.description && (
            <div className={`truncate mt-0.5 ${compact ? "text-[9px]" : "text-[10px]"}`} style={{ color: "var(--faint)" }}>{s.description}</div>
          )}
        </div>
        <Plus size={compact ? 12 : 14} className="shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--accent)" }} />
      </div>
      <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 ${compact ? "text-[9px]" : "text-[10px]"}`} style={{ color: "var(--faint)" }}>
        <span className="font-mono font-medium" style={{ color: "var(--text)" }}>{money(s.lastPrice, currency)}</span>
        <span>Moy. {money(s.averagePrice, currency)}</span>
        {s.minPrice !== s.maxPrice && <span>{money(s.minPrice, currency)}–{money(s.maxPrice, currency)}</span>}
        <span>{s.usageCount}×</span>
      </div>
    </button>
  );
}

export function SuggestionPanel({ suggestions, onSelect, compact = false, currency }) {
  const [search, setSearch] = useState("");
  const [section, setSection] = useState("frequent");

  const items = useMemo(() => filterAndSort(suggestions, search, section), [suggestions, search, section]);

  return (
    <div className="flex flex-col">
      <div className={`font-semibold uppercase tracking-wide ${compact ? "text-[10px] mb-2" : "text-xs mb-2.5"}`} style={{ color: "var(--faint)" }}>
        Suggestions de lignes
      </div>

      <div className={`flex items-center gap-1.5 rounded-lg ${compact ? "px-2 h-7 mb-2" : "px-2.5 h-8 mb-2.5"}`} style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        <Search size={compact ? 11 : 13} style={{ color: "var(--faint)" }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
          className={`bg-transparent outline-none flex-1 w-full ${compact ? "text-[10px]" : "text-[11px]"}`} style={{ color: "var(--text)" }} />
      </div>

      <div className={`flex gap-0.5 p-0.5 rounded-lg ${compact ? "mb-2" : "mb-2.5"}`} style={{ background: "var(--surface2)" }}>
        {SECTIONS.map(sec => (
          <button key={sec.id} onClick={() => setSection(sec.id)}
            className={`flex items-center gap-1 rounded-md font-medium transition-colors flex-1 justify-center ${compact ? "px-1.5 py-1 text-[9px]" : "px-2 py-1 text-[10px]"}`}
            style={{
              color: section === sec.id ? "var(--accent-text)" : "var(--faint)",
              background: section === sec.id ? "var(--surface)" : "transparent"
            }}>
            <sec.icon size={compact ? 9 : 10} />
            {sec.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 overflow-y-auto" style={{ maxHeight: compact ? "calc(100vh - 18rem)" : "60vh" }}>
        {items.length === 0 ? (
          <div className={`text-center py-6 ${compact ? "text-[10px]" : "text-[11px]"}`} style={{ color: "var(--faint)" }}>
            {search ? "Aucun résultat." :
             section === "favorites" ? "Aucun favori." :
             "Les lignes de vos documents apparaîtront ici."}
          </div>
        ) : items.map(s => (
          <SuggestionItem key={s.id} s={s} onSelect={onSelect} compact={compact} currency={currency} />
        ))}
      </div>
    </div>
  );
}

export function SuggestionDrawer({ suggestions, onSelect, onClose, currency }) {
  return (
    <div className="otb-suggestion-drawer fixed inset-0 z-50 grid p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <style>{`
        .otb-suggestion-drawer{ place-items:center; }
        .otb-suggestion-drawer__panel{
          width:100%;
          max-width:28rem;
          max-height:min(80vh, 44rem);
          border-radius:16px;
        }
        @media (max-width: 640px){
          .otb-suggestion-drawer{
            place-items:end stretch;
            padding:0;
          }
          .otb-suggestion-drawer__panel{
            max-width:none;
            height:92vh;
            max-height:92vh;
            border-radius:18px 18px 0 0;
            border-left:0 !important;
            border-right:0 !important;
            border-bottom:0 !important;
          }
        }
      `}</style>
      <div onClick={e => e.stopPropagation()} className="otb-suggestion-drawer__panel overflow-hidden flex flex-col p-5"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Historique des lignes
          </div>
          <button onClick={onClose} className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)" }}>
            <X size={18} />
          </button>
        </div>
        <SuggestionPanel suggestions={suggestions} onSelect={(s) => { onSelect(s); onClose(); }} />
      </div>
    </div>
  );
}
