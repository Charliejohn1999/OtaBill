import React, { useState } from "react";
import {
  Plus, ChevronRight, ChevronLeft, Trash2,
  Mail, Phone, Building2, MapPin, Pencil, FileText, ReceiptText, Users
} from "lucide-react";
import { Avatar, Badge, Button, Card, IconButton } from "../design-system";
import { EmptyState, Money, StatusBadge } from "../components/ListFoundations";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ClientModal } from "../modals/ClientModal";
import { money } from "../utils";
import { isInvoicePaid } from "../utils/invoiceActions";

export function Clients({ go, clients, devis, factures, user = {}, onAdd, onDelete, hasMore = false, onLoadMore, loadingMore = false, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const clientDevis = (cId) => devis.filter(d => d.clientId === cId);
  const clientFactures = (cId) => factures.filter(f => f.clientId === cId);
  const clientCA = (cId) => clientFactures(cId).filter(isInvoicePaid).reduce((s, f) => s + f.amount, 0);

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
    <div className="otb-page">
      <div className="otb-page__toolbar">
        <div className="otb-page__meta">{`${clients.length} clients · ${devis.length} devis liés`}</div>
        <Button iconLeft={<Plus />} onClick={() => setModal(true)}>Nouveau client</Button>
      </div>

      {clients.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Aucun client"
            description="Créez votre premier client pour préparer vos devis et factures."
            action={<Button iconLeft={<Plus />} onClick={() => setModal(true)}>Créer un client</Button>}
          />
        </Card>
      ) : (
        <div className="otb-client-grid">
          {clients.map((c) => (
            <Card key={c.id} className="otb-client-card" interactive>
              <div className="otb-client-card__head">
                <Avatar name={c.name} size="lg" style={c.color ? { background: c.color } : undefined} />
                <div className="flex-1 min-w-0">
                  <div className="otb-client-card__name">{c.name}</div>
                  <div className="otb-client-card__sub">{[c.type, c.city].filter(Boolean).join(" · ") || "Client"}</div>
                </div>
                <IconButton
                  aria-label={`Supprimer ${c.name}`}
                  title="Supprimer"
                  size="sm"
                  onClick={() => setConfirm(c.id)}
                >
                  <Trash2 />
                </IconButton>
              </div>

              <div className="otb-client-contact">
                <span className="otb-client-contact__item"><Mail size={14} /><span>{c.email || "Email non renseigné"}</span></span>
                <span className="otb-client-contact__item"><Phone size={14} /><span>{c.phone || "Téléphone non renseigné"}</span></span>
              </div>

              <div className="otb-client-card__footer">
                <div className="otb-client-stats">
                  <span><b>{clientDevis(c.id).length}</b> devis</span>
                  <span><b>{clientFactures(c.id).length}</b> factures</span>
                  <Money>{money(clientCA(c.id), user.defaultCurrency)}</Money>
                </div>
                <Button variant="ghost" size="sm" iconRight={<ChevronRight />} onClick={() => go("client", c.id)}>
                  Détails
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center mt-5">
          <Button variant="secondary" disabled={loadingMore} onClick={onLoadMore}>
            {loadingMore ? "Chargement…" : "Charger les clients suivants"}
          </Button>
        </div>
      )}

      {modal && <ClientModal onClose={() => setModal(false)} onSave={handleAdd} />}
      {confirm && <ConfirmModal title="Supprimer le client" message="Ce client et ses documents associés seront conservés, mais le client ne sera plus accessible."
        onCancel={() => setConfirm(null)} onConfirm={handleDelete} />}
    </div>
  );
}

export function ClientDetail({ id, go, clients, devis, factures, user = {}, onUpdate, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const c = clients.find(x => x.id === id);
  if (!c) {
    return (
      <div className="otb-page otb-page--narrow">
        <Card>
          <EmptyState icon={Users} title="Client introuvable" description="Ce client n'existe plus ou n'est plus accessible." />
        </Card>
      </div>
    );
  }

  const cd = devis.filter(d => d.clientId === c.id);
  const cf = factures.filter(f => f.clientId === c.id);
  const ca = cf.filter(isInvoicePaid).reduce((s, f) => s + f.amount, 0);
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
    <div className="otb-page otb-page--narrow">
      <div className="otb-page__toolbar">
        <Button variant="ghost" iconLeft={<ChevronLeft />} onClick={() => go("clients")}>Clients</Button>
      </div>

      <Card className="otb-profile-card">
        <div className="otb-profile-card__top">
          <Avatar name={c.name} size="xl" style={c.color ? { background: c.color } : undefined} />
          <div className="flex-1 min-w-0">
            <div className="otb-client-profile__name">{c.name}</div>
            <div className="otb-client-meta">
              {c.type && <span className="otb-client-meta__item"><Building2 size={14} /><span>{c.type}</span></span>}
              {c.city && <span className="otb-client-meta__item"><MapPin size={14} /><span>{c.city}</span></span>}
              {c.email && <span className="otb-client-meta__item"><Mail size={14} /><span>{c.email}</span></span>}
            </div>
          </div>
          <div className="otb-profile-actions">
            <Button variant="secondary" size="sm" iconLeft={<Pencil />} onClick={() => setEditing(true)}>Modifier</Button>
            <Button variant="danger" size="sm" iconLeft={<Trash2 />} onClick={() => setConfirm(true)}>Supprimer</Button>
          </div>
        </div>

        <div className="otb-profile-stats">
          {[["Devis", cd.length], ["Factures", cf.length], ["CA total", money(ca, user.defaultCurrency)]].map(([k, v]) => (
            <div key={k} className="otb-profile-stat">
              <div className="otb-profile-stat__value">{k === "CA total" ? <Money>{v}</Money> : v}</div>
              <div className="otb-profile-stat__label">{k}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="otb-history-grid mt-4">
        <Card padding="none" title={<span className="otb-history-title"><FileText size={16} /> Historique des devis</span>}>
          {cd.length ? cd.map((d) => (
            <button key={d.id} onClick={() => go("devis-edit", d.id)} className="otb-history-row">
              <div className="min-w-0">
                <div className="otb-history-row__title">{d.lines?.length || 0} ligne{(d.lines?.length || 0) > 1 ? "s" : ""}</div>
                <div className="otb-history-row__meta">{d.number} · {d.date}</div>
              </div>
              <Money>{money(d.amount, d.currency)}</Money>
              <StatusBadge status={d.status} />
            </button>
          )) : (
            <EmptyState icon={FileText} title="Aucun devis" description="Les devis liés à ce client apparaîtront ici." />
          )}
        </Card>

        <Card padding="none" title={<span className="otb-history-title"><ReceiptText size={16} /> Historique des factures</span>}>
          {cf.length ? cf.map((f) => (
            <button key={f.id} onClick={() => go("facture-edit", f.id)} className="otb-history-row">
              <div className="min-w-0">
                <div className="otb-history-row__title">Facture</div>
                <div className="otb-history-row__meta">{f.number} · {f.date}</div>
              </div>
              <Money>{money(f.amount, f.currency)}</Money>
              <StatusBadge status={f.status} />
            </button>
          )) : (
            <EmptyState icon={ReceiptText} title="Aucune facture" description="Les factures liées à ce client apparaîtront ici." />
          )}
        </Card>
      </div>

      {editing && <ClientModal initial={c} onClose={() => setEditing(false)} onSave={handleUpdate} />}
      {confirm && <ConfirmModal title="Supprimer le client" message={`Supprimer "${c.name}" ? Cette action est irréversible.`}
        onCancel={() => setConfirm(false)} onConfirm={handleDelete} />}
    </div>
  );
}
