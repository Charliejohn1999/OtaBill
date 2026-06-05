import React, { useState } from "react";
import { Plus, X, Check } from "lucide-react";
import { Btn, InputField, selStyle } from "../components/primitives";
import { uid } from "../utils";
import { ICONS } from "../data/mock";

export function TemplateModal({ onClose, onSave, initial, saving = false }) {
  const [name, setName] = useState(initial?.name || "");
  const [desc, setDesc] = useState(initial?.desc || "");
  const [tag, setTag] = useState(initial?.tag || "Création");
  const [icon, setIcon] = useState(initial?.icon || "🌐");
  const [payment, setPayment] = useState(initial?.payment || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(initial?.legal || "TVA non applicable, art. 293 B du CGI.");
  const [lines, setLines] = useState(initial?.lines || [{ label: "", unit: "forfait", qty: 1, price: 0 }]);
  const [options, setOptions] = useState(initial?.options || []);

  const updateLine = (i, field, val) => setLines(ls => ls.map((l, j) => j === i ? { ...l, [field]: field === "qty" || field === "price" ? Number(val) || 0 : val } : l));
  const addLine = () => setLines(ls => [...ls, { label: "", unit: "forfait", qty: 1, price: 0 }]);
  const removeLine = (i) => setLines(ls => ls.filter((_, j) => j !== i));
  const updateOption = (i, field, val) => setOptions(os => os.map((o, j) => j === i ? { ...o, [field]: field === "price" ? Number(val) || 0 : val } : o));
  const addOption = () => setOptions(os => [...os, { label: "", price: 0 }]);
  const removeOption = (i) => setOptions(os => os.filter((_, j) => j !== i));

  const save = async () => {
    if (!name.trim() || lines.length === 0) return;
    await onSave({
      id: initial?.id || "t" + uid(), name: name.trim(), desc: desc.trim(), tag, icon,
      payment: payment.trim(), legal: legal.trim(),
      lines: lines.filter(l => l.label.trim()),
      options: options.filter(o => o.label.trim()),
      custom: initial?.custom || false,
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 overflow-y-auto" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-2xl rounded-2xl p-6 my-8"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{initial ? "Modifier le modèle" : "Nouveau modèle"}</div>
          <button onClick={onClose}><X size={20} style={{ color: "var(--faint)" }} /></button>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <InputField label="Nom" value={name} onChange={setName} placeholder="Site vitrine" />
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Icône</span>
              <select value={icon} onChange={e => setIcon(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                {ICONS.map(ic => <option key={ic} value={ic}>{ic}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Tag</span>
              <select value={tag} onChange={e => setTag(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                {["Création", "Récurrent", "Personnalisé"].map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
          </div>
          <div className="col-span-2"><InputField label="Description" value={desc} onChange={setDesc} placeholder="Description du modèle…" /></div>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Lignes de prestation</span>
            <button onClick={addLine} className="text-xs font-medium inline-flex items-center gap-1" style={{ color: "var(--accent-text)" }}><Plus size={13} /> Ajouter</button>
          </div>
          {lines.map((l, i) => (
            <div key={i} className="flex items-center gap-2 mb-2">
              <input value={l.label} onChange={e => updateLine(i, "label", e.target.value)} placeholder="Libellé" className="flex-1 px-2.5 py-2 rounded-lg text-sm outline-none" style={selStyle} />
              <input value={l.unit} onChange={e => updateLine(i, "unit", e.target.value)} placeholder="unité" className="w-20 px-2.5 py-2 rounded-lg text-sm outline-none" style={selStyle} />
              <input type="number" value={l.qty} onChange={e => updateLine(i, "qty", e.target.value)} className="w-16 px-2.5 py-2 rounded-lg text-sm outline-none text-center" style={selStyle} />
              <input type="number" value={l.price} onChange={e => updateLine(i, "price", e.target.value)} placeholder="Prix" className="w-24 px-2.5 py-2 rounded-lg text-sm outline-none text-right" style={selStyle} />
              {lines.length > 1 && <button onClick={() => removeLine(i)}><X size={15} style={{ color: "var(--faint)" }} /></button>}
            </div>
          ))}
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Options (facultatif)</span>
            <button onClick={addOption} className="text-xs font-medium inline-flex items-center gap-1" style={{ color: "var(--accent-text)" }}><Plus size={13} /> Ajouter</button>
          </div>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2 mb-2">
              <input value={o.label} onChange={e => updateOption(i, "label", e.target.value)} placeholder="Libellé option" className="flex-1 px-2.5 py-2 rounded-lg text-sm outline-none" style={selStyle} />
              <input type="number" value={o.price} onChange={e => updateOption(i, "price", e.target.value)} placeholder="Prix" className="w-24 px-2.5 py-2 rounded-lg text-sm outline-none text-right" style={selStyle} />
              <button onClick={() => removeOption(i)}><X size={15} style={{ color: "var(--faint)" }} /></button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <InputField label="Conditions de paiement" value={payment} onChange={setPayment} placeholder="Paiement à réception…" />
          <InputField label="Mentions légales" value={legal} onChange={setLegal} placeholder="TVA non applicable…" />
        </div>

        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={save} disabled={!name.trim() || saving}>Enregistrer</Btn>
        </div>
      </div>
    </div>
  );
}
