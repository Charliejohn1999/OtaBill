import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Search, Star, EyeOff, Eye, Trash2, Heart, Clock } from "lucide-react";
import { Card } from "../components/primitives";
import { api } from "../utils/api";
import { EUR } from "../utils";
import { ConfirmModal } from "../modals/ConfirmModal";

function formatDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function Services({ toast }) {
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [sort, setSort] = useState("default");
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.services.list({ hidden: "all" });
      setAll(data);
    } catch (err) {
      toast("Erreur : " + err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    let list = all;

    if (tab === "favorites") list = list.filter(s => s.favorite);
    else if (tab === "hidden") list = list.filter(s => s.hidden);
    else list = list.filter(s => !s.hidden);

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.label.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case "recent": list = [...list].sort((a, b) => new Date(b.lastUsedAt) - new Date(a.lastUsedAt)); break;
      case "alpha": list = [...list].sort((a, b) => a.label.localeCompare(b.label, "fr")); break;
      case "price": list = [...list].sort((a, b) => b.lastPrice - a.lastPrice); break;
      default: list = [...list].sort((a, b) => {
        if (a.favorite !== b.favorite) return b.favorite - a.favorite;
        if (a.usageCount !== b.usageCount) return b.usageCount - a.usageCount;
        return new Date(b.lastUsedAt) - new Date(a.lastUsedAt);
      });
    }

    return list;
  }, [all, tab, search, sort]);

  const handleToggleFavorite = async (id) => {
    try {
      const updated = await api.services.toggleFavorite(id);
      setAll(prev => prev.map(s => s.id === updated.id ? updated : s));
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const handleToggleHide = async (id) => {
    try {
      const updated = await api.services.toggleHide(id);
      setAll(prev => prev.map(s => s.id === updated.id ? updated : s));
      toast(updated.hidden ? "Ligne masquée" : "Ligne restaurée");
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.services.remove(id);
      setAll(prev => prev.filter(s => s.id !== id));
      toast("Ligne supprimée");
      setConfirm(null);
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const tabs = [
    { id: "all", label: "Tout" },
    { id: "favorites", label: "Favoris" },
    { id: "hidden", label: "Masquées" },
  ];

  const sorts = [
    { id: "default", label: "Plus utilisées" },
    { id: "recent", label: "Récentes" },
    { id: "alpha", label: "Alphabétique" },
    { id: "price", label: "Par prix" },
  ];

  return (
    <div className="p-5 md:p-8 max-w-[1100px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Mémoire de lignes
          </h2>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            {filtered.length} ligne{filtered.length !== 1 ? "s" : ""} mémorisée{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--surface2)" }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
              style={{ color: tab === t.id ? "var(--accent-text)" : "var(--muted)", background: tab === t.id ? "var(--surface)" : "transparent" }}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 h-9 rounded-xl flex-1 max-w-xs" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <Search size={15} style={{ color: "var(--faint)" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
            className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
        </div>
        <select value={sort} onChange={e => setSort(e.target.value)}
          className="px-3 py-1.5 rounded-xl text-sm outline-none h-9"
          style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
          {sorts.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm" style={{ color: "var(--muted)" }}>Chargement...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <div className="text-center py-10">
            <div className="text-sm" style={{ color: "var(--muted)" }}>
              {search ? "Aucun résultat pour cette recherche." :
               tab === "hidden" ? "Aucune ligne masquée." :
               tab === "favorites" ? "Aucun favori." :
               "Aucune ligne mémorisée. Les lignes de vos devis et factures apparaîtront ici automatiquement."}
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map(s => (
            <Card key={s.id} pad={false}>
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{s.label}</span>
                    {s.favorite && <Star size={13} style={{ color: "var(--amber)", fill: "var(--amber)" }} />}
                    <span className="text-[11px] px-2 py-0.5 rounded-md" style={{ background: "var(--surface2)", color: "var(--faint)" }}>
                      {s.usageCount}× utilisé
                    </span>
                  </div>
                  {s.description && (
                    <div className="text-xs mt-0.5 truncate" style={{ color: "var(--muted)" }}>{s.description}</div>
                  )}
                  <div className="flex items-center gap-3 mt-1.5 text-[11px]" style={{ color: "var(--faint)" }}>
                    <span className="flex items-center gap-1"><Clock size={10} /> {formatDate(s.lastUsedAt)}</span>
                    {s.unit && <span>/ {s.unit}</span>}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-medium" style={{ color: "var(--text)" }}>{EUR(s.lastPrice)}</div>
                  <div className="text-[11px]" style={{ color: "var(--faint)" }}>Moy. {EUR(s.averagePrice)}</div>
                  {s.minPrice !== s.maxPrice && (
                    <div className="text-[10px]" style={{ color: "var(--faint)" }}>{EUR(s.minPrice)} — {EUR(s.maxPrice)}</div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => handleToggleFavorite(s.id)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: s.favorite ? "var(--amber)" : "var(--faint)" }}
                    title={s.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}>
                    <Heart size={15} fill={s.favorite ? "currentColor" : "none"} />
                  </button>
                  <button onClick={() => handleToggleHide(s.id)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: "var(--muted)" }}
                    title={s.hidden ? "Restaurer" : "Masquer"}>
                    {s.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                  <button onClick={() => setConfirm(s)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: "var(--red)" }} title="Supprimer">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {confirm && <ConfirmModal title="Supprimer la ligne" message={`Supprimer "${confirm.label}" de la mémoire ?`}
        onCancel={() => setConfirm(null)} onConfirm={() => handleDelete(confirm.id)} />}
    </div>
  );
}
