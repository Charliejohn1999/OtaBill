import React, { useState } from "react";
import { ChevronLeft, Trash2, AlertCircle, Save, FileDown } from "lucide-react";
import { Badge, Btn, Card, InputField, selStyle } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { EUR, nextSeqId, today } from "../utils";
import { generateFacturePdf } from "../utils/generatePdf";

export function FactureEditor({ go, toast, id, clients, devis, factures, templates, onSave, onDelete }) {
  const existing = id && factures.find(x => x.id === id);
  const acceptedDevis = devis.filter(d => d.status === "accepté");
  const [mode, setMode] = useState(existing?.fromDevis ? "convert" : "manual");
  const [src, setSrc] = useState(existing?.fromDevis || acceptedDevis[0]?.id || "");
  const [clientId, setClientId] = useState(existing?.clientId || clients[0]?.id || "");
  const [amount, setAmount] = useState(existing?.amount || 0);
  const [status, setStatus] = useState(existing?.status || "impayé");
  const [confirm, setConfirm] = useState(false);

  const srcDevis = devis.find(d => d.id === src);
  const displayClient = mode === "convert" && srcDevis ? clients.find(c => c.id === srcDevis.clientId)?.name : clients.find(c => c.id === clientId)?.name;
  const displayAmount = mode === "convert" && srcDevis ? srcDevis.amount : amount;
  const nextId = nextSeqId("F-2026-", factures);
  const alreadyConverted = (devisId) => factures.some(f => f.fromDevis === devisId && f.id !== existing?.id);
  const srcAlreadyConverted = mode === "convert" && src && alreadyConverted(src);
  const canSave = existing
    ? true
    : mode === "convert" ? (srcDevis && !srcAlreadyConverted && displayAmount > 0) : (displayAmount > 0);

  const save = () => {
    if (!canSave) return;
    const f = {
      id: existing?.id || nextId,
      clientId: mode === "convert" && srcDevis ? srcDevis.clientId : clientId,
      fromDevis: mode === "convert" ? src : "",
      amount: displayAmount,
      status,
      date: existing?.date || today(),
      due: status === "payé" ? "Réglée" : "À réception",
    };
    onSave(f);
    toast(existing ? "Facture mise à jour" : "Facture " + f.id + " créée");
    go("factures");
  };

  return (
    <div className="p-5 md:p-8 max-w-[820px] mx-auto w-full">
      <button onClick={() => go("factures")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Factures</button>
      <Card>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{existing ? existing.id : "Nouvelle facture"}</div>
          {existing && <Badge kind={existing.status}>{existing.status}</Badge>}
        </div>

        {!existing && (
          <div className="flex gap-2 mb-5">
            {[["convert", "Convertir un devis accepté"], ["manual", "Création manuelle"]].map(([m, label]) => (
              <button key={m} onClick={() => setMode(m)} className="flex-1 px-4 py-3 rounded-xl text-sm font-medium text-left transition-all"
                style={{ background: mode === m ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${mode === m ? "var(--accent)" : "var(--border)"}`, color: mode === m ? "var(--accent-text)" : "var(--muted)" }}>
                {label}
              </button>
            ))}
          </div>
        )}

        {mode === "convert" && !existing && (
          <div className="mb-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Devis source (statut accepté)</span>
              <select value={src} onChange={e => setSrc(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                {acceptedDevis.length === 0 && <option>Aucun devis accepté</option>}
                {acceptedDevis.map(d => <option key={d.id} value={d.id} disabled={alreadyConverted(d.id)}>{d.id} — {clients.find(c => c.id === d.clientId)?.name} · {EUR(d.amount)}{alreadyConverted(d.id) ? " (déjà facturé)" : ""}</option>)}
              </select>
            </label>
            {srcAlreadyConverted && (
              <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                <AlertCircle size={14} /> Ce devis a déjà été converti en facture.
              </div>
            )}
            {acceptedDevis.length === 0 && (
              <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                <AlertCircle size={14} /> Aucun devis avec le statut « accepté ».
              </div>
            )}
          </div>
        )}

        {mode === "manual" && !existing && (
          <div className="grid grid-cols-2 gap-4 mb-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Client</span>
              <select value={clientId} onChange={e => setClientId(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <InputField label="Montant HT (€)" value={amount} onChange={v => setAmount(Number(v) || 0)} placeholder="0" type="number" />
          </div>
        )}

        <label className="flex flex-col gap-1.5 mb-5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Statut</span>
          <select value={status} onChange={e => setStatus(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none capitalize" style={selStyle}>
            {["impayé", "payé"].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>

        <div className="rounded-xl overflow-hidden mb-5" style={{ border: "1px solid var(--border)" }}>
          <div className="px-4 py-3 text-[13px] flex justify-between" style={{ background: "var(--surface2)" }}>
            <span style={{ color: "var(--muted)" }}>Client</span><span className="font-medium" style={{ color: "var(--text)" }}>{displayClient || "—"}</span>
          </div>
          <div className="px-4 py-3 text-[13px] flex justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
            <span style={{ color: "var(--muted)" }}>Numéro</span><span className="font-mono" style={{ color: "var(--text)" }}>{existing?.id || nextId}</span>
          </div>
          <div className="px-4 py-3 flex justify-between items-baseline" style={{ borderTop: "1px solid var(--border2)", background: "var(--accent-soft)" }}>
            <span className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>Total à régler</span>
            <span className="font-mono text-lg font-semibold" style={{ color: "var(--accent-text)" }}>{EUR(displayAmount)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {existing && <Btn variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Supprimer</Btn>}
          <Btn variant="soft" icon={FileDown} onClick={() => {
            const fId = existing?.id || nextId;
            const fDate = existing?.date || today();
            const cl = mode === "convert" && srcDevis
              ? clients.find(c => c.id === srcDevis.clientId)
              : clients.find(c => c.id === clientId);
            const tpl = srcDevis ? (templates || []).find(t => t.id === srcDevis.tplId) : null;
            const fLines = tpl ? tpl.lines : null;
            generateFacturePdf({
              docId: fId,
              date: fDate,
              client: cl || { name: "—", contact: "", email: "", phone: "", city: "" },
              amount: displayAmount,
              status,
              fromDevis: mode === "convert" ? src : "",
              lines: fLines,
              template: tpl,
            });
            toast("PDF téléchargé");
          }}>Générer le PDF</Btn>
          <Btn icon={Save} onClick={save} disabled={!canSave}>{existing ? "Mettre à jour" : "Créer la facture"}</Btn>
        </div>
      </Card>
      {confirm && <ConfirmModal title="Supprimer la facture" message={`Supprimer "${existing?.id}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={() => { onDelete(existing.id); go("factures"); toast("Facture supprimée"); }} />}
    </div>
  );
}
