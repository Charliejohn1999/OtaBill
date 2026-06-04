import React, { useState } from "react";
import { ChevronLeft, Check, Lock, Trash2, Save, FileDown, ShieldCheck } from "lucide-react";
import { Btn, Card, selStyle } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { EUR, lineTotal, tplTotal, nextSeqId, today } from "../utils";
import { generateDevisPdf } from "../utils/generatePdf";

export function DevisEditor({ go, toast, prefill, id, clients, templates, devis, onSave, onDelete }) {
  const existing = id && devis.find(d => d.id === id);
  const baseTpl = prefill?.tplId ? templates.find(t => t.id === prefill.tplId)
    : existing ? templates.find(t => t.id === existing.tplId) : templates[0];
  const [tpl, setTpl] = useState(baseTpl || templates[0]);
  const [clientId, setClientId] = useState(prefill?.clientId || existing?.clientId || clients[0]?.id || "");
  const [opts, setOpts] = useState(() => {
    const init = {};
    (baseTpl?.options || []).forEach((o, i) => init[i] = !!(existing?.selectedOptions || prefill?.options || []).includes(i));
    return init;
  });
  const [status, setStatus] = useState(existing?.status || "brouillon");
  const [confirm, setConfirm] = useState(false);

  const lines = tpl?.lines || [];
  const base = tpl ? tplTotal(tpl) : 0;
  const optTotal = (tpl?.options || []).reduce((s, o, i) => s + (opts[i] ? o.price : 0), 0);
  const total = base + optTotal;
  const nextId = nextSeqId("D-2026-", devis);

  const save = () => {
    const d = {
      id: existing?.id || nextId,
      clientId,
      tplId: tpl.id,
      amount: total,
      status,
      date: existing?.date || today(),
      selectedOptions: Object.entries(opts).filter(([, v]) => v).map(([k]) => Number(k)),
    };
    onSave(d);
    toast(existing ? "Devis mis à jour" : "Devis " + d.id + " créé");
    go("devis");
  };

  if (!tpl || clients.length === 0) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Créez d'abord un client et un modèle.</div>;

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <button onClick={() => go("devis")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Devis</button>
      <div className="grid lg:grid-cols-[1fr_400px] gap-5">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>1 · Informations</div>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Client</span>
                <select value={clientId} onChange={e => setClientId(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Modèle de prestation</span>
                <select value={tpl.id} onChange={e => { setTpl(templates.find(x => x.id === e.target.value)); setOpts({}); }} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            </div>
          </Card>

          <Card pad={false}>
            <div className="px-5 pt-4 pb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>2 · Lignes de prestation</div>
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md font-medium" style={{ background: "var(--green-soft)", color: "var(--green)" }}><Lock size={11} /> Prix verrouillés depuis le modèle</span>
            </div>
            <div className="px-5 pb-2">
              {lines.map((l, i) => (
                <div key={i} className="flex items-center gap-3 py-2.5 text-sm" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                  <span className="flex-1" style={{ color: "var(--text)" }}>{l.label}</span>
                  <span className="font-mono text-xs" style={{ color: "var(--faint)" }}>{l.qty} {l.unit}</span>
                  <span className="font-mono w-20 text-right" style={{ color: "var(--faint)" }}>{EUR(l.price)}</span>
                  <span className="font-mono font-medium w-20 text-right" style={{ color: "var(--text)" }}>{EUR(lineTotal(l))}</span>
                </div>
              ))}
            </div>
          </Card>

          {tpl.options && tpl.options.length > 0 && (
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>3 · Options prédéfinies</div>
              <div className="flex flex-col gap-2">
                {tpl.options.map((o, i) => (
                  <button key={i} onClick={() => setOpts(p => ({ ...p, [i]: !p[i] }))}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm text-left transition-all"
                    style={{ background: opts[i] ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${opts[i] ? "var(--accent)" : "var(--border)"}` }}>
                    <span className="grid place-items-center w-5 h-5 rounded-md shrink-0" style={{ background: opts[i] ? "var(--accent)" : "transparent", border: `1.5px solid ${opts[i] ? "var(--accent)" : "var(--faint)"}` }}>
                      {opts[i] && <Check size={13} color="#fff" />}
                    </span>
                    <span className="flex-1" style={{ color: "var(--text)" }}>{o.label}</span>
                    <span className="font-mono font-medium" style={{ color: opts[i] ? "var(--accent-text)" : "var(--muted)" }}>+ {EUR(o.price)}</span>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-20 h-fit">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Récapitulatif</div>
              <select value={status} onChange={e => setStatus(e.target.value)} className="text-xs px-2 py-1 rounded-lg outline-none capitalize" style={selStyle}>
                {["brouillon", "envoyé", "accepté", "refusé"].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="text-[13px] flex flex-col gap-1.5" style={{ color: "var(--muted)" }}>
              <div className="flex justify-between"><span>Client</span><span style={{ color: "var(--text)" }}>{clients.find(c => c.id === clientId)?.name}</span></div>
              <div className="flex justify-between"><span>Modèle</span><span style={{ color: "var(--text)" }}>{tpl.name}</span></div>
              <div className="flex justify-between"><span>Numéro</span><span className="font-mono" style={{ color: "var(--text)" }}>{existing?.id || nextId}</span></div>
            </div>
            <div className="my-4 flex flex-col gap-1.5 text-[13px]" style={{ borderTop: "1px solid var(--border2)", paddingTop: 14 }}>
              <div className="flex justify-between"><span style={{ color: "var(--muted)" }}>Prestations</span><span className="font-mono" style={{ color: "var(--text)" }}>{EUR(base)}</span></div>
              {optTotal > 0 && <div className="flex justify-between"><span style={{ color: "var(--muted)" }}>Options</span><span className="font-mono" style={{ color: "var(--text)" }}>+ {EUR(optTotal)}</span></div>}
            </div>
            <div className="flex justify-between items-baseline px-4 py-3 rounded-xl" style={{ background: "var(--accent)" }}>
              <span className="text-sm font-medium text-white/90">Total HT</span>
              <span className="font-mono text-xl font-semibold text-white">{EUR(total)}</span>
            </div>
            <div className="mt-2 text-[11px] flex items-center gap-1.5" style={{ color: "var(--faint)" }}><ShieldCheck size={13} /> Calculé à partir des prix du modèle.</div>
            <div className="flex flex-col gap-2 mt-4">
              <Btn icon={Save} onClick={save}>{existing ? "Mettre à jour" : "Enregistrer le devis"}</Btn>
              <Btn variant="soft" icon={FileDown} onClick={() => {
                const client = clients.find(c => c.id === clientId);
                generateDevisPdf({
                  docId: existing?.id || nextId,
                  date: existing?.date || today(),
                  client,
                  template: tpl,
                  lines,
                  selectedOptions: Object.entries(opts).filter(([, v]) => v).map(([k]) => Number(k)),
                  base,
                  optTotal,
                  total,
                });
                toast("PDF téléchargé");
              }}>Générer le PDF</Btn>
              {existing && <Btn variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Supprimer</Btn>}
            </div>
          </Card>
        </div>
      </div>
      {confirm && <ConfirmModal title="Supprimer le devis" message={`Supprimer "${existing?.id}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={() => { onDelete(existing.id); go("devis"); toast("Devis supprimé"); }} />}
    </div>
  );
}
