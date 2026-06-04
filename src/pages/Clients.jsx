import React, { useState } from "react";
import {
  Plus, ChevronRight, ChevronLeft, X, Check, Trash2,
  Mail, Phone, Building2, MapPin, Pencil, FileText, ReceiptText
} from "lucide-react";
import { Badge, Btn, Card, ConfirmModal, InputField } from "../components/primitives";
import { EUR, uid } from "../utils";
import { COLORS } from "../data/mock";

export function Clients({ go, clients, devis, factures, onAdd, onDelete, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const clientDevis = (cId) => devis.filter(d => d.clientId === cId);
  const clientFactures = (cId) => factures.filter(f => f.clientId === cId);
  const clientCA = (cId) => clientFactures(cId).filter(f => f.status === "payé").reduce((s, f) => s + f.amount, 0);

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{clients.length} clients · {devis.length} devis liés</div>
        <Btn icon={Plus} onClick={() => setModal(true)}>Nouveau client</Btn>
      </div>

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

      {modal && <ClientModal onClose={() => setModal(false)} onSave={(c) => { onAdd(c); setModal(false); toast("Client " + c.name + " créé"); }} />}
      {confirm && <ConfirmModal title="Supprimer le client" message="Ce client et ses documents associés seront conservés, mais le client ne sera plus accessible."
        onCancel={() => setConfirm(null)} onConfirm={() => { const c = clients.find(x => x.id === confirm); onDelete(confirm); setConfirm(null); toast("Client " + (c?.name || "") + " supprimé"); }} />}
    </div>
  );
}

export function ClientModal({ onClose, onSave, initial }) {
  const [name, setName] = useState(initial?.name || "");
  const [contact, setContact] = useState(initial?.contact || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [city, setCity] = useState(initial?.city || "");
  const [type, setType] = useState(initial?.type || "");

  const save = () => {
    if (!name.trim()) return;
    onSave({
      id: initial?.id || "c" + uid(),
      name: name.trim(), contact: contact.trim(), phone: phone.trim(),
      email: email.trim(), city: city.trim(), type: type.trim(),
      color: initial?.color || COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-lg rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{initial ? "Modifier le client" : "Nouveau client"}</div>
          <button onClick={onClose}><X size={20} style={{ color: "var(--faint)" }} /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><InputField label="Nom de l'entreprise" value={name} onChange={setName} placeholder="Ex. CPTS Montreuil" /></div>
          <InputField label="Contact" value={contact} onChange={setContact} placeholder="Nom du contact" />
          <InputField label="Téléphone" value={phone} onChange={setPhone} placeholder="01 23 45 67 89" />
          <div className="col-span-2"><InputField label="Email" value={email} onChange={setEmail} placeholder="contact@exemple.fr" type="email" /></div>
          <InputField label="Ville" value={city} onChange={setCity} placeholder="Montreuil" />
          <InputField label="Type" value={type} onChange={setType} placeholder="Santé" />
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={save} disabled={!name.trim()}>Enregistrer</Btn>
        </div>
      </div>
    </div>
  );
}

export function ClientDetail({ id, go, clients, devis, factures, templates, onUpdate, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const c = clients.find(x => x.id === id);
  if (!c) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Client introuvable</div>;
  const cd = devis.filter(d => d.clientId === c.id);
  const cf = factures.filter(f => f.clientId === c.id);
  const ca = cf.filter(f => f.status === "payé").reduce((s, f) => s + f.amount, 0);
  const tplName = (tId) => templates.find(t => t.id === tId)?.name || "—";

  return (
    <div className="p-5 md:p-8 max-w-[1000px] mx-auto w-full">
      <button onClick={() => go("clients")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Clients</button>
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
            <Btn variant="ghost" icon={Pencil} size="sm" onClick={() => setEditing(true)}>Modifier</Btn>
            <Btn variant="danger" icon={Trash2} size="sm" onClick={() => setConfirm(true)}>Supprimer</Btn>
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

      {editing && <ClientModal initial={c} onClose={() => setEditing(false)} onSave={(updated) => { onUpdate(updated); setEditing(false); toast("Client mis à jour"); }} />}
      {confirm && <ConfirmModal title="Supprimer le client" message={`Supprimer "${c.name}" ? Cette action est irréversible.`}
        onCancel={() => setConfirm(false)} onConfirm={() => { onDelete(c.id); go("clients"); toast("Client supprimé"); }} />}
    </div>
  );
}
