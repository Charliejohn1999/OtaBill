import React, { useState } from "react";
import {
  Plus, ChevronRight, ChevronLeft, X, Check, Trash2, Pencil, FileText
} from "lucide-react";
import { Btn, Card, ConfirmModal, InputField, selStyle } from "../components/primitives";
import { EUR, lineTotal, tplTotal, uid } from "../utils";
import { ICONS } from "../data/mock";

export function Templates({ go, templates, onAdd, onDelete, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{templates.length} modèles · Les montants des devis proviennent de ces modèles.</div>
        <Btn icon={Plus} onClick={() => setModal(true)}>Créer un modèle</Btn>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((t) => (
          <Card key={t.id} className="flex flex-col">
            <div className="flex items-start justify-between">
              <div className="grid place-items-center w-11 h-11 rounded-xl text-xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-semibold px-2 py-1 rounded-md" style={{ background: t.custom ? "var(--accent-soft)" : "var(--surface2)", color: t.custom ? "var(--accent-text)" : "var(--faint)" }}>{t.tag}</span>
                <button onClick={() => setConfirm(t.id)}><Trash2 size={14} style={{ color: "var(--faint)" }} /></button>
              </div>
            </div>
            <div className="font-semibold mt-3" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{t.name}</div>
            <div className="text-[13px] mt-1 flex-1" style={{ color: "var(--muted)" }}>{t.desc}</div>
            <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
              <div>
                <div className="text-[11px]" style={{ color: "var(--faint)" }}>À partir de</div>
                <div className="font-mono font-semibold" style={{ color: "var(--text)" }}>{EUR(tplTotal(t))}</div>
              </div>
              <button onClick={() => go("template", t.id)} className="text-xs font-medium inline-flex items-center gap-0.5" style={{ color: "var(--accent-text)" }}>Voir le détail <ChevronRight size={13} /></button>
            </div>
          </Card>
        ))}
      </div>
      {modal && <TemplateModal onClose={() => setModal(false)} onSave={(t) => { onAdd(t); setModal(false); toast("Modèle \"" + t.name + "\" créé"); }} />}
      {confirm && <ConfirmModal title="Supprimer le modèle" message="Ce modèle ne sera plus utilisable pour les futurs devis."
        onCancel={() => setConfirm(null)} onConfirm={() => { const t = templates.find(x => x.id === confirm); onDelete(confirm); setConfirm(null); toast("Modèle supprimé"); }} />}
    </div>
  );
}

export function TemplateModal({ onClose, onSave, initial }) {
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

  const save = () => {
    if (!name.trim() || lines.length === 0) return;
    onSave({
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
          <Btn icon={Check} onClick={save} disabled={!name.trim()}>Enregistrer</Btn>
        </div>
      </div>
    </div>
  );
}

export function TemplateDetail({ id, go, templates, onUpdate, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const t = templates.find(x => x.id === id);
  if (!t) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Modèle introuvable</div>;

  return (
    <div className="p-5 md:p-8 max-w-[820px] mx-auto w-full">
      <button onClick={() => go("templates")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Modèles</button>
      <Card>
        <div className="flex items-start gap-4">
          <div className="grid place-items-center w-14 h-14 rounded-2xl text-2xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
          <div className="flex-1">
            <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{t.name}</div>
            <div className="text-[13px] mt-1" style={{ color: "var(--muted)" }}>{t.desc}</div>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" icon={Pencil} size="sm" onClick={() => setEditing(true)}>Modifier</Btn>
            <Btn variant="danger" icon={Trash2} size="sm" onClick={() => setConfirm(true)}>Supprimer</Btn>
          </div>
        </div>

        <div className="mt-6">
          <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Lignes de prestation · prix fixes</div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {t.lines.map((l, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 text-sm" style={{ borderTop: i ? "1px solid var(--border2)" : "none", background: i % 2 ? "var(--surface2)" : "transparent" }}>
                <span className="flex-1" style={{ color: "var(--text)" }}>{l.label}</span>
                <span className="font-mono w-28 text-right" style={{ color: "var(--faint)" }}>{l.qty} × {EUR(l.price)}</span>
                <span className="font-mono font-medium w-20 text-right" style={{ color: "var(--text)" }}>{EUR(lineTotal(l))}</span>
              </div>
            ))}
            <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--accent-soft)" }}>
              <span className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>Total HT</span>
              <span className="font-mono font-semibold" style={{ color: "var(--accent-text)" }}>{EUR(tplTotal(t))}</span>
            </div>
          </div>
        </div>

        {t.options && t.options.length > 0 && (
          <div className="mt-5">
            <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Options prédéfinies</div>
            <div className="flex flex-col gap-2">
              {t.options.map((o, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-2.5 rounded-xl text-sm" style={{ background: "var(--surface2)" }}>
                  <span style={{ color: "var(--text)" }}>{o.label}</span>
                  <span className="font-mono font-medium" style={{ color: "var(--text)" }}>+ {EUR(o.price)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 mt-5">
          <div className="p-4 rounded-xl" style={{ background: "var(--surface2)" }}>
            <div className="text-xs font-semibold mb-1" style={{ color: "var(--faint)" }}>Conditions de paiement</div>
            <div className="text-[13px]" style={{ color: "var(--text)" }}>{t.payment}</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: "var(--surface2)" }}>
            <div className="text-xs font-semibold mb-1" style={{ color: "var(--faint)" }}>Mentions légales</div>
            <div className="text-[13px]" style={{ color: "var(--text)" }}>{t.legal}</div>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <Btn icon={FileText} onClick={() => go("devis-new", null, { tplId: t.id })}>Créer un devis depuis ce modèle</Btn>
        </div>
      </Card>

      {editing && <TemplateModal initial={t} onClose={() => setEditing(false)} onSave={(updated) => { onUpdate(updated); setEditing(false); toast("Modèle mis à jour"); }} />}
      {confirm && <ConfirmModal title="Supprimer le modèle" message={`Supprimer "${t.name}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={() => { onDelete(t.id); go("templates"); toast("Modèle supprimé"); }} />}
    </div>
  );
}
