import React, { useState } from "react";
import { Save, X } from "lucide-react";
import { Btn, selStyle } from "../components/primitives";

const UNITS = ["heure", "jour", "mois", "forfait"];

export function ServiceModal({ service, onSave, onClose, categories }) {
  const [name, setName] = useState(service.name || "");
  const [description, setDescription] = useState(service.description || "");
  const [unitPrice, setUnitPrice] = useState(service.unitPrice || 0);
  const [unit, setUnit] = useState(service.unit || "");
  const [category, setCategory] = useState(service.category || "");
  const [newCat, setNewCat] = useState("");
  const [favorite, setFavorite] = useState(service.favorite || false);

  const isEdit = !!service.id;
  const canSave = name.trim() && unitPrice > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      ...(service.id ? { id: service.id } : {}),
      name: name.trim(),
      description: description.trim() || null,
      unitPrice: Number(unitPrice),
      unit: unit || null,
      category: (category === "__new" ? newCat.trim() : category) || null,
      favorite,
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <form onClick={e => e.stopPropagation()} onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            {isEdit ? "Modifier la prestation" : "Nouvelle prestation"}
          </div>
          <button type="button" onClick={onClose} className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)" }}>
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Nom *</span>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Développement front-end"
              className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Description</span>
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Description optionnelle"
              className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Prix unitaire HT (€) *</span>
              <input type="number" min="0" step="0.01" value={unitPrice} onChange={e => setUnitPrice(Number(e.target.value) || 0)} placeholder="0"
                className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Unité</span>
              <select value={unit} onChange={e => setUnit(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                <option value="">— Aucune —</option>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Catégorie</span>
              <select value={category} onChange={e => { setCategory(e.target.value); setNewCat(""); }}
                className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                <option value="">— Aucune —</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
                <option value="__new">+ Nouvelle catégorie</option>
              </select>
            </label>
            {category === "__new" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Nouvelle catégorie</span>
                <input value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="Ex: Design"
                  className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
              </label>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={favorite} onChange={e => setFavorite(e.target.checked)}
              className="w-4 h-4 rounded" style={{ accentColor: "var(--accent)" }} />
            <span className="text-sm" style={{ color: "var(--text)" }}>Marquer comme favori</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <Btn variant="ghost" onClick={onClose} type="button">Annuler</Btn>
          <Btn icon={Save} disabled={!canSave} type="submit">{isEdit ? "Mettre à jour" : "Créer"}</Btn>
        </div>
      </form>
    </div>
  );
}
