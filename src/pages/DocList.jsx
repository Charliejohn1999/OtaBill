import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Btn, Card } from "../components/primitives";
import { InvoiceQuickActions } from "../components/InvoiceQuickActions";
import { ConfirmModal } from "../modals/ConfirmModal";
import { EUR } from "../utils";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";

export function DocList({ kind, go, devis, factures, clients, onDeleteDevis, onDeleteFacture, onUpdateFactureStatus, toast }) {
  const [tab, setTab] = useState("tous");
  const isDevis = kind === "devis";
  const data = isDevis ? devis : factures;
  const tabs = isDevis ? ["tous", "brouillon", "envoyé", "accepté", "refusé"] : ["tous", "brouillon", "envoyée", "payée", "en retard"];
  const rows = data.filter(d => {
    if (tab === "tous") return true;
    return isDevis ? d.status === tab : getInvoiceDisplayStatus(d) === tab;
  });
  const clientName = (id) => clients.find(c => c.id === id)?.name || "—";
  const [confirm, setConfirm] = useState(null);

  const confirmDelete = async () => {
    if (!confirm) return;
    try {
      await (isDevis ? onDeleteDevis : onDeleteFacture)(confirm);
      setConfirm(null);
      toast(isDevis ? "Devis supprimé" : "Facture supprimée");
    } catch (err) {
      toast("Erreur : " + (err.message || "Suppression impossible"));
    }
  };

  return (
    <div className="p-5 md:p-8 max-w-[1220px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-1 p-1 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          {tabs.map(tb => (
            <button key={tb} onClick={() => setTab(tb)} className="text-[13px] font-medium px-3 py-1.5 rounded-lg capitalize transition-colors"
              style={{ background: tab === tb ? "var(--surface)" : "transparent", color: tab === tb ? "var(--text)" : "var(--muted)", boxShadow: tab === tb ? "var(--shadow)" : "none" }}>{tb}</button>
          ))}
        </div>
        <Btn icon={Plus} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Nouveau devis" : "Nouvelle facture"}</Btn>
      </div>

      <Card pad={false}>
        <div className="hidden lg:grid items-center px-5 py-3 text-[11px] font-semibold uppercase tracking-wide"
          style={{ gridTemplateColumns: isDevis ? "1.1fr 1.5fr 0.75fr 0.8fr 0.8fr auto auto" : "1fr 1.35fr 0.8fr 0.8fr 0.8fr auto 1.8fr auto", color: "var(--faint)", borderBottom: "1px solid var(--border)" }}>
          <span>Numéro</span><span>Client</span><span>{isDevis ? "Lignes" : "Origine"}</span><span>Date</span><span className="text-right">Montant</span><span className="text-right pr-1">Statut</span>{!isDevis && <span className="text-right pr-1">Actions</span>}<span></span>
        </div>
        {rows.length === 0 && <div className="px-5 py-8 text-sm text-center" style={{ color: "var(--faint)" }}>Aucun document</div>}
        {rows.map((d, i) => {
          const displayStatus = isDevis ? d.status : getInvoiceDisplayStatus(d);
          return (
            <div key={d.id} className="w-full grid items-center gap-3 px-5 py-3.5 text-left text-sm"
              style={{ gridTemplateColumns: isDevis ? "1.1fr 1.5fr 0.75fr 0.8fr 0.8fr auto auto" : "1fr 1.35fr 0.8fr 0.8fr 0.8fr auto 1.8fr auto", borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <button onClick={() => go(isDevis ? "devis-edit" : "facture-edit", d.id)} className="font-mono text-[13px] font-medium text-left min-w-0 truncate" style={{ color: "var(--accent-text)" }}>{d.number}</button>
              <span className="truncate pr-2" style={{ color: "var(--text)" }}>{clientName(d.clientId)}</span>
              <span className="truncate pr-2 text-[13px]" style={{ color: "var(--muted)" }}>{isDevis ? (d.lines?.length || 0) + " ligne" + ((d.lines?.length || 0) > 1 ? "s" : "") : (d.fromDevisNumber || "Manuel")}</span>
              <span className="text-[13px]" style={{ color: "var(--muted)" }}>{d.date}</span>
              <span className="font-mono font-medium text-right" style={{ color: "var(--text)" }}>{EUR(d.amount)}</span>
              <span className="flex justify-end"><Badge kind={displayStatus}>{displayStatus}</Badge></span>
              {!isDevis && <InvoiceQuickActions invoice={d} clients={clients} onUpdateStatus={onUpdateFactureStatus} toast={toast} compact />}
              <button onClick={() => setConfirm(d.id)} className="ml-1"><Trash2 size={14} style={{ color: "var(--faint)" }} /></button>
            </div>
          );
        })}
      </Card>
      {confirm && <ConfirmModal title={`Supprimer ${isDevis ? "le devis" : "la facture"}`} message="Cette action est irréversible."
        onCancel={() => setConfirm(null)} onConfirm={confirmDelete} />}
    </div>
  );
}
