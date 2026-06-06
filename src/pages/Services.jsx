import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Search, Star, Archive, RotateCcw, Pencil, Trash2, Heart } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { api } from "../utils/api";
import { EUR } from "../utils";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ServiceModal } from "../modals/ServiceModal";

export function Services({ toast }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("active");
  const [catFilter, setCatFilter] = useState("");
  const [categories, setCategories] = useState([]);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    try {
      const [svcs, cats] = await Promise.all([
        api.services.list({ active: tab === "archived" ? false : true }),
        api.services.categories(),
      ]);
      setServices(svcs);
      setCategories(cats);
    } catch (err) {
      toast("Erreur : " + err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    let list = services;
    if (tab === "favorites") list = list.filter(s => s.favorite);
    if (catFilter) list = list.filter(s => s.category === catFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [services, tab, catFilter, search]);

  const handleSave = async (service) => {
    try {
      if (service.id) {
        const updated = await api.services.update(service);
        setServices(prev => prev.map(s => s.id === updated.id ? updated : s));
        toast("Prestation mise à jour");
      } else {
        const created = await api.services.create(service);
        setServices(prev => [created, ...prev]);
        toast("Prestation créée");
      }
      setModal(null);
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const handleToggleFavorite = async (id) => {
    try {
      const updated = await api.services.toggleFavorite(id);
      setServices(prev => prev.map(s => s.id === updated.id ? updated : s));
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const handleToggleArchive = async (id) => {
    try {
      await api.services.toggleArchive(id);
      setServices(prev => prev.filter(s => s.id !== id));
      toast(tab === "archived" ? "Prestation restaurée" : "Prestation archivée");
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.services.remove(id);
      setServices(prev => prev.filter(s => s.id !== id));
      toast("Prestation supprimée");
      setConfirm(null);
    } catch (err) {
      toast("Erreur : " + err.message);
    }
  };

  const tabs = [
    { id: "active", label: "Actives" },
    { id: "favorites", label: "Favoris" },
    { id: "archived", label: "Archivées" },
  ];

  return (
    <div className="p-5 md:p-8 max-w-[1100px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Bibliothèque de prestations
          </h2>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            {filtered.length} prestation{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Btn icon={Plus} onClick={() => setModal({ id: null, name: "", description: "", unitPrice: 0, unit: "", category: "", favorite: false })}>
          Nouvelle prestation
        </Btn>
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
        {categories.length > 0 && (
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-sm outline-none h-9"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
            <option value="">Toutes catégories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm" style={{ color: "var(--muted)" }}>Chargement...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <div className="text-center py-10">
            <div className="text-sm" style={{ color: "var(--muted)" }}>
              {search ? "Aucun résultat pour cette recherche." : tab === "archived" ? "Aucune prestation archivée." : "Aucune prestation. Créez votre première !"}
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map(service => (
            <Card key={service.id} pad={false}>
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{service.name}</span>
                    {service.favorite && <Star size={13} style={{ color: "var(--amber)", fill: "var(--amber)" }} />}
                    {service.category && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md" style={{ background: "var(--surface2)", color: "var(--faint)" }}>{service.category}</span>
                    )}
                  </div>
                  {service.description && (
                    <div className="text-xs mt-0.5 truncate" style={{ color: "var(--muted)" }}>{service.description}</div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-medium" style={{ color: "var(--text)" }}>{EUR(service.unitPrice)}</div>
                  {service.unit && <div className="text-[11px]" style={{ color: "var(--faint)" }}>/ {service.unit}</div>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => handleToggleFavorite(service.id)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: service.favorite ? "var(--amber)" : "var(--faint)" }} title={service.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}>
                    <Heart size={15} fill={service.favorite ? "currentColor" : "none"} />
                  </button>
                  <button onClick={() => setModal(service)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: "var(--muted)" }} title="Modifier">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => handleToggleArchive(service.id)}
                    className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                    style={{ color: "var(--muted)" }} title={tab === "archived" ? "Restaurer" : "Archiver"}>
                    {tab === "archived" ? <RotateCcw size={15} /> : <Archive size={15} />}
                  </button>
                  {tab === "archived" && (
                    <button onClick={() => setConfirm(service)}
                      className="grid place-items-center w-8 h-8 rounded-lg transition-colors"
                      style={{ color: "var(--red)" }} title="Supprimer définitivement">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modal && <ServiceModal service={modal} onSave={handleSave} onClose={() => setModal(null)} categories={categories} />}
      {confirm && <ConfirmModal title="Supprimer la prestation" message={`Supprimer définitivement "${confirm.name}" ?`}
        onCancel={() => setConfirm(null)} onConfirm={() => handleDelete(confirm.id)} />}
    </div>
  );
}
