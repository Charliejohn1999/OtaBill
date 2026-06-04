import React, { useState } from "react";
import {
  Plus, ChevronRight, ChevronLeft, Trash2,
  Mail, Phone, Building2, MapPin, Pencil, FileText, ReceiptText
} from "lucide-react";
import { Badge, Btn, Card } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ClientModal } from "../modals/ClientModal";
import { EUR } from "../utils";

export function Clients({ go, clients, clientsLoading, clientsSaving, clientsError, devis, factures, onAdd, onDelete, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const clientDevis = (cId) => devis.filter(d => d.clientId === cId);
  const clientFactures = (cId) => factures.filter(f => f.clientId === cId);
  const clientCA = (cId) => clientFactures(cId).filter(f => f.status === "payé").reduce((s, f) => s + f.amount, 0);

  const handleAdd = async (client) => {
    const saved = await onAdd(client);
    setModal(false);
    toast("Client " + saved.name + " créé");
  };

  const handleDelete = async () => {
    const client = clients.find(x => x.id === confirm);
    await onDelete(confirm);
    setConfirm(null);
    toast("Client " + (client?.name || "") + " supprimé");
  };

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{clientsLoading ? "Chargement des clients…" : `${clients.length} clients · ${devis.length} devis liés`}</div>
        <Btn icon={Plus} onClick={() => setModal(true)} disabled={clientsSaving}>Nouveau client</Btn>
      </div>

      {clientsError && (
        <div className="mb-4 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          {clientsError}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {clients.map((c) => (
          <Card key={c.id} className="group">
            <div className="flex items-start gap-3">
              <div className="grid place-items-center w-11 h-11 rounded-xl font-bold text-white shrink-0" style={{ background: c.color }}>
                {c.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ color: "var(--text)" }}>{c.name}</div>
                <div className="text-xs" style={{ color: "var(--faint)" }}>{c.type} · {c.city}</div>
              </div>
              <button onClick={() => setConfirm(c.id)}><Trash2 size={15} style={{ color: "var(--faint)" }} /></button>
            </div>
            <div className="mt-4 flex flex-col gap-1.5 text-[13px]" style={{ color: "var(--muted)" }}>
              <span className="flex items-center gap-2 truncate"><Mail size={13} style={{ color: "var(--faint)" }} />{c.email}</span>
              <span className="flex items-center gap-2"><Phone size={13} style={{ color: "var(--faint)" }} />{c.phone}</span>
            </div>
            <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
              <div className="flex gap-4 text-xs">
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{clientDevis(c.id).length}</b> devis</span>
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{clientFactures(c.id).length}</b> factures</span>
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{EUR(clientCA(c.id))}</b></span>
              </div>
              <button onClick={() => go("client", c.id)} className="text-xs font-medium inline-flex items-center gap-0.5" style={{ color: "var(--accent-text)" }}>
                Détails <ChevronRight size={13} />
              </button>
            </div>
          </Card>
        ))}
      </div>

      {modal && <ClientModal onClose={() => setModal(false)} onSave={handleAdd} saving={clientsSaving} />}
      {confirm && <ConfirmModal title="Supprimer le client" message="Ce client et ses documents associés seront conservés, mais le client ne sera plus accessible."
        onCancel={() => setConfirm(null)} onConfirm={handleDelete} />}
    </div>
  );
}

export function ClientDetail({ id, go, clients, clientsSaving, clientsError, devis, factures, templates, onUpdate, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const c = clients.find(x => x.id === id);
  if (!c) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Client introuvable</div>;
  const cd = devis.filter(d => d.clientId === c.id);
  const cf = factures.filter(f => f.clientId === c.id);
  const ca = cf.filter(f => f.status === "payé").reduce((s, f) => s + f.amount, 0);
  const tplName = (tId) => templates.find(t => t.id === tId)?.name || "—";

  const handleUpdate = async (client) => {
    await onUpdate(client);
    setEditing(false);
    toast("Client mis à jour");
  };

  const handleDelete = async () => {
    await onDelete(c.id);
    go("clients");
    toast("Client supprimé");
  };

  return (
    <div className="p-5 md:p-8 max-w-[1000px] mx-auto w-full">
      <button onClick={() => go("clients")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Clients</button>
      {clientsError && (
        <div className="mb-4 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          {clientsError}
        </div>
      )}
      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid place-items-center w-14 h-14 rounded-2xl font-bold text-white text-lg" style={{ background: c.color }}>
            {c.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{c.name}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] mt-1" style={{ color: "var(--muted)" }}>
              <span className="flex items-center gap-1.5"><Building2 size={13} />{c.type}</span>
              <span className="flex items-center gap-1.5"><MapPin size={13} />{c.city}</span>
              <span className="flex items-center gap-1.5"><Mail size={13} />{c.email}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" icon={Pencil} size="sm" onClick={() => setEditing(true)} disabled={clientsSaving}>Modifier</Btn>
            <Btn variant="danger" icon={Trash2} size="sm" onClick={() => setConfirm(true)} disabled={clientsSaving}>Supprimer</Btn>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-5 pt-5" style={{ borderTop: "1px solid var(--border2)" }}>
          {[["Devis", cd.length], ["Factures", cf.length], ["CA total", EUR(ca)]].map(([k, v]) => (
            <div key={k}>
              <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{v}</div>
              <div className="text-xs" style={{ color: "var(--faint)" }}>{k}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card pad={false}>
          <div className="px-5 py-3.5 font-semibold flex items-center gap-2" style={{ borderBottom: "1px solid var(--border2)", color: "var(--text)" }}><FileText size={16} /> Historique des devis</div>
          {cd.length ? cd.map((d, i) => (
            <button key={d.id} onClick={() => go("devis-edit", d.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{tplName(d.tplId)}</div>
                <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{d.id} · {d.date}</div>
              </div>
              <span className="text-sm font-mono font-medium" style={{ color: "var(--text)" }}>{EUR(d.amount)}</span>
              <Badge kind={d.status}>{d.status}</Badge>
            </button>
          )) : <div className="px-5 py-6 text-sm text-center" style={{ color: "var(--faint)" }}>Aucun devis</div>}
        </Card>
        <Card pad={false}>
          <div className="px-5 py-3.5 font-semibold flex items-center gap-2" style={{ borderBottom: "1px solid var(--border2)", color: "var(--text)" }}><ReceiptText size={16} /> Historique des factures</div>
          {cf.length ? cf.map((f, i) => (
            <button key={f.id} onClick={() => go("facture-edit", f.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Facture</div>
                <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{f.id} · {f.date}</div>
              </div>
              <span className="text-sm font-mono font-medium" style={{ color: "var(--text)" }}>{EUR(f.amount)}</span>
              <Badge kind={f.status}>{f.status}</Badge>
            </button>
          )) : <div className="px-5 py-6 text-sm text-center" style={{ color: "var(--faint)" }}>Aucune facture</div>}
        </Card>
      </div>

      {editing && <ClientModal initial={c} onClose={() => setEditing(false)} onSave={handleUpdate} saving={clientsSaving} />}
      {confirm && <ConfirmModal title="Supprimer le client" message={`Supprimer "${c.name}" ? Cette action est irréversible.`}
        onCancel={() => setConfirm(false)} onConfirm={handleDelete} />}
    </div>
  );
}
