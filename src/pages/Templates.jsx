import React, { useState } from "react";
import {
  ChevronRight, ChevronLeft, Plus, Trash2, Pencil, FileText
} from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { TemplateModal } from "../modals/TemplateModal";
import { EUR, lineTotal, tplTotal } from "../utils";

export function Templates({ go, templates, templatesLoading, templatesSaving, templatesError, onAdd, onDelete, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const handleAdd = async (template) => {
    const saved = await onAdd(template);
    setModal(false);
    toast("Modèle \"" + saved.name + "\" créé");
  };

  const handleDelete = async () => {
    const template = templates.find(x => x.id === confirm);
    await onDelete(confirm);
    setConfirm(null);
    toast("Modèle \"" + (template?.name || "") + "\" supprimé");
  };

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{templatesLoading ? "Chargement des modèles…" : `${templates.length} modèles · Les montants des devis proviennent de ces modèles.`}</div>
        <Btn icon={Plus} onClick={() => setModal(true)} disabled={templatesSaving}>Créer un modèle</Btn>
      </div>

      {templatesError && (
        <div className="mb-4 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          {templatesError}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((t) => (
          <Card key={t.id} className="flex flex-col">
            <div className="flex items-start justify-between">
              <div className="grid place-items-center w-11 h-11 rounded-xl text-xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-semibold px-2 py-1 rounded-md" style={{ background: t.custom ? "var(--accent-soft)" : "var(--surface2)", color: t.custom ? "var(--accent-text)" : "var(--faint)" }}>{t.tag}</span>
                <button disabled={templatesSaving} onClick={() => setConfirm(t.id)}><Trash2 size={14} style={{ color: "var(--faint)" }} /></button>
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
      {modal && <TemplateModal onClose={() => setModal(false)} onSave={handleAdd} saving={templatesSaving} />}
      {confirm && <ConfirmModal title="Supprimer le modèle" message="Ce modèle ne sera plus utilisable pour les futurs devis."
        onCancel={() => setConfirm(null)} onConfirm={handleDelete} />}
    </div>
  );
}

export function TemplateDetail({ id, go, templates, templatesSaving, templatesError, onUpdate, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const t = templates.find(x => x.id === id);
  if (!t) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Modèle introuvable</div>;

  const handleUpdate = async (template) => {
    await onUpdate(template);
    setEditing(false);
    toast("Modèle mis à jour");
  };

  const handleDelete = async () => {
    await onDelete(t.id);
    go("templates");
    toast("Modèle supprimé");
  };

  return (
    <div className="p-5 md:p-8 max-w-[820px] mx-auto w-full">
      <button onClick={() => go("templates")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Modèles</button>
      {templatesError && (
        <div className="mb-4 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          {templatesError}
        </div>
      )}
      <Card>
        <div className="flex items-start gap-4">
          <div className="grid place-items-center w-14 h-14 rounded-2xl text-2xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
          <div className="flex-1">
            <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{t.name}</div>
            <div className="text-[13px] mt-1" style={{ color: "var(--muted)" }}>{t.desc}</div>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" icon={Pencil} size="sm" onClick={() => setEditing(true)} disabled={templatesSaving}>Modifier</Btn>
            <Btn variant="danger" icon={Trash2} size="sm" onClick={() => setConfirm(true)} disabled={templatesSaving}>Supprimer</Btn>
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

      {editing && <TemplateModal initial={t} onClose={() => setEditing(false)} onSave={handleUpdate} saving={templatesSaving} />}
      {confirm && <ConfirmModal title="Supprimer le modèle" message={`Supprimer "${t.name}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={handleDelete} />}
    </div>
  );
}
