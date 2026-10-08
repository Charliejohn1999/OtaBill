import React, { useState, useMemo, useCallback } from "react";
import { Paperclip } from "lucide-react";
import { Icons } from "../components/Icons";
import { StatusBadge } from "../components/ListFoundations";
import { PaymentModal } from "../modals/PaymentModal";
import { DocPreview } from "../modals/DocPreview";
import { documentTitle } from "../utils/documentTitle";
import {
  formatMoney,
  toMoneyNumber,
  safeText,
} from "../utils/dashboardStats";
import {
  isInvoicePaid,
  isInvoiceDraft,
  isInvoiceOverdue,
  getInvoiceDisplayStatus,
  buildReminderMailto,
} from "../utils/invoiceActions";

const PAID_SET = new Set(["payé", "payée", "paye", "paid", "réglée", "reglee"]);
const SENT_SET = new Set(["envoyé", "envoyée", "envoye", "sent"]);
const ACCEPTED_SET = new Set(["accepté", "accepte", "accepted"]);

function norm(s) {
  return String(s || "").trim().toLowerCase();
}

function findClient(clients, id) {
  return clients.find((c) => c.id === id) || null;
}

function clientName(clients, id) {
  return safeText(findClient(clients, id)?.name);
}

function parseDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortDate(v) {
  const d = parseDate(v);
  if (!d) return null;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function getInitials(str) {
  if (!str || str === "—") return "?";
  const parts = str.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : str.slice(0, 2).toUpperCase();
}

// Transitions autorisées par glisser-déposer : source -> { cible: type }.
// Chaque transition correspond à une vraie mutation métier déjà câblée.
const MOVES = {
  envoyes: { acceptes: "accept" },
  acceptes: { envoyes: "unaccept", encaisser: "convert" },
  encaisser: { recus: "pay" },
  recus: { encaisser: "unpay" },
};

const KANBAN_CSS = `
.kb-page{height:100%; display:flex; flex-direction:column; padding:22px 30px 22px; position:relative; z-index:1; min-height:0}
.kb-head{flex:none; margin-bottom:16px}
.kb-head__t{font-size:22px; font-weight:700; letter-spacing:-.04em; color:var(--text-strong); line-height:1.1}
.kb-head__s{font-size:13.5px; color:var(--text-muted); margin-top:3px}

.kb-kpi{flex:none; display:grid; grid-template-columns:repeat(4, 1fr); gap:14px; margin-bottom:18px}
.kb-kpi__c{background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius);
  box-shadow:var(--glass-shadow); padding:15px 17px; position:relative; overflow:hidden}
.kb-kpi__c::before{content:""; position:absolute; left:0; top:0; bottom:0; width:3px; background:var(--kb-accent)}
.kb-kpi__l{font-size:12px; color:var(--text-muted); display:flex; align-items:center; gap:7px}
.kb-kpi__v{font-family:var(--mono); font-weight:700; font-size:23px; letter-spacing:-.03em; color:var(--text-strong);
  margin-top:7px; font-variant-numeric:tabular-nums; line-height:1}
.kb-kpi__d{font-size:11.5px; color:var(--text-subtle); margin-top:5px}

.kb{flex:1; min-height:0; display:grid; grid-template-columns:1fr 1fr; gap:20px; padding-bottom:6px}

/* Zones : enveloppent les colonnes par type (devis / factures) */
.kb-zone{position:relative; display:flex; flex-direction:column; min-height:0; min-width:0;
  padding:14px; border-radius:22px; border:1px solid var(--kb-zone-bd); overflow:hidden;
  background:
    radial-gradient(130% 90% at 0% 0%, var(--kb-zone-glow), transparent 60%),
    linear-gradient(160deg, var(--kb-zone-a), var(--kb-zone-b))}
.kb-zone--devis{
  --kb-zone-a:color-mix(in srgb, var(--info) 13%, var(--bg-app));
  --kb-zone-b:color-mix(in srgb, var(--info) 4%, var(--bg-app));
  --kb-zone-glow:color-mix(in srgb, var(--info) 22%, transparent);
  --kb-zone-bd:color-mix(in srgb, var(--info) 28%, transparent);
  --kb-zone-fg:var(--info)}
.kb-zone--facture{
  --kb-zone-a:color-mix(in srgb, var(--success) 13%, var(--bg-app));
  --kb-zone-b:color-mix(in srgb, var(--success) 4%, var(--bg-app));
  --kb-zone-glow:color-mix(in srgb, var(--success) 22%, transparent);
  --kb-zone-bd:color-mix(in srgb, var(--success) 28%, transparent);
  --kb-zone-fg:var(--success)}
.kb-zone__head{flex:none; display:flex; align-items:center; gap:10px; padding:2px 6px 13px}
.kb-zone__ic{flex:none; width:30px; height:30px; border-radius:10px; display:grid; place-items:center; color:#fff;
  background:linear-gradient(135deg, color-mix(in srgb, var(--kb-zone-fg) 78%, #fff) , var(--kb-zone-fg));
  box-shadow:0 6px 16px -6px var(--kb-zone-fg)}
.kb-zone__t{font-size:15px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.kb-zone__sp{flex:1}
.kb-zone__meta{font-family:var(--mono); font-size:12px; font-weight:600; color:color-mix(in srgb, var(--kb-zone-fg) 72%, var(--text-body));
  font-variant-numeric:tabular-nums; padding:4px 10px; border-radius:99px; background:color-mix(in srgb, var(--kb-zone-fg) 12%, transparent)}
.kb-zone__cols{flex:1; min-height:0; display:grid; grid-template-columns:1fr 1fr; gap:12px}

.kb__col{display:flex; flex-direction:column; min-height:0; min-width:0;
  background:var(--card-bg); border:1px solid var(--card-border); border-radius:16px; box-shadow:var(--glass-shadow);
  transition:border-color .16s var(--ease), box-shadow .16s var(--ease), background .16s var(--ease)}
.kb__col.is-target{border-color:var(--kb-accent); box-shadow:0 0 0 2px color-mix(in srgb, var(--kb-accent) 40%, transparent)}
.kb__col.is-target .kb__col-body{background:color-mix(in srgb, var(--kb-accent) 7%, transparent)}
.kb__col-h{flex:none; padding:14px 15px 12px; border-bottom:1px solid var(--hairline); position:relative}
.kb__col-h::before{content:""; position:absolute; left:0; top:13px; bottom:13px; width:3px; border-radius:0 3px 3px 0; background:var(--kb-accent)}
.kb__col-top{display:flex; align-items:center; gap:9px}
.kb__col-dot{width:8px; height:8px; border-radius:50%; flex:none; background:var(--kb-accent)}
.kb__col-name{font-size:13.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong); flex:1; min-width:0;
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.kb__col-cnt{font-family:var(--mono); font-size:11px; font-weight:600; padding:2px 8px; border-radius:99px;
  background:var(--chip-bg); color:var(--text-muted); flex:none}
.kb__col-amt{font-family:var(--mono); font-size:13px; font-weight:600; color:var(--text-body); margin-top:7px;
  font-variant-numeric:tabular-nums; letter-spacing:-.01em}

.kb__col-body{flex:1; min-height:0; overflow-y:auto; padding:10px; display:flex; flex-direction:column; gap:9px;
  border-radius:0 0 16px 16px; transition:background .16s var(--ease)}
.kb__empty{padding:26px 14px; text-align:center; color:var(--text-subtle); font-size:12.5px; line-height:1.5}
.kb__hint{margin-top:7px; font-size:11px; color:var(--text-subtle); opacity:.85}

.kb__card{position:relative; background:var(--bg-app); border:1px solid var(--card-border); border-radius:14px;
  padding:12px 13px; cursor:grab; transition:transform .16s var(--ease), box-shadow .16s var(--ease), border-color .16s var(--ease), opacity .16s var(--ease);
  animation:kbIn .35s var(--ease) both}
.kb__card:hover{transform:translateY(-2px); border-color:var(--accent-soft); box-shadow:0 12px 24px -14px var(--accent-glow)}
.kb__card:active{cursor:grabbing}
.kb__card.is-dragging{opacity:.45; cursor:grabbing}
@keyframes kbIn{from{opacity:0; transform:translateY(8px)}to{opacity:1; transform:none}}
.kb__card-top{display:flex; align-items:center; gap:10px}
.kb__av{flex:none; width:30px; height:30px; border-radius:9px; display:grid; place-items:center; color:#fff;
  font-weight:700; font-size:11px; letter-spacing:-.02em; box-shadow:0 5px 12px -6px rgba(20,30,70,.35)}
.kb__card-id{flex:1; min-width:0; display:flex; flex-direction:column}
.kb__card-num{font-size:12.5px; font-weight:600; color:var(--text-strong); letter-spacing:-.01em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.kb__card-client{font-size:12px; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.kb__card-amt{font-family:var(--mono); font-weight:700; font-size:14px; color:var(--text-strong); font-variant-numeric:tabular-nums; letter-spacing:-.02em; white-space:nowrap}
.kb__card-title{margin-top:10px; font-size:13px; font-weight:600; color:var(--text-strong); line-height:1.35; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden}
.kb__card-title.is-empty{color:var(--text-subtle); font-weight:400; font-style:italic}
.kb__card-more{color:var(--text-muted); font-weight:500}
.kb__card-foot{display:flex; align-items:center; gap:8px; row-gap:8px; margin-top:11px; flex-wrap:wrap}
.kb__card-date{font-size:11.5px; color:var(--text-subtle); display:inline-flex; align-items:center; gap:5px; white-space:nowrap}
.kb__card-att{display:inline-flex; align-items:center; gap:4px; font-size:11px; font-weight:600; color:var(--accent-fg);
  background:var(--accent-soft); padding:2px 7px; border-radius:99px; white-space:nowrap}
.kb__card-sp{flex:1}
.kb__qa{flex:none; display:inline-flex; align-items:center; gap:6px; height:28px; padding:0 10px; border-radius:9px;
  font-family:inherit; font-size:11.5px; font-weight:600; letter-spacing:-.01em; cursor:pointer; border:1px solid transparent; transition:.16s; text-decoration:none}
.kb__qa--relance{background:var(--danger-subtle); color:var(--danger)}
.kb__qa--relance:hover{filter:brightness(.96); transform:translateY(-1px)}
.kb__qa--ghost{width:28px; padding:0; justify-content:center; background:var(--chip-bg); color:var(--text-subtle); border-color:var(--chip-border)}
.kb__qa--ghost:hover{color:var(--text-strong); transform:translateY(-1px)}

@media (max-width:1180px){
  .kb-kpi{grid-template-columns:repeat(2, 1fr)}
  .kb-page{height:auto; padding-bottom:24px}
  .kb{grid-template-columns:1fr; gap:16px}
  .kb__col-body{max-height:56vh}
}
@media (max-width:767px){
  .kb-page{height:auto; padding:18px 14px 100px}
  .kb-zone__cols{grid-template-columns:1fr; gap:10px}
  .kb__col-body{overflow-y:visible; max-height:none}
  .kb__card{cursor:default}
}
`;

function KanbanCard({ doc, docType, clients, accent, status, dateLabel, dateValue, quickAction, onOpen, delay, colKey, draggable, onDragStart, onDragEnd, dragging }) {
  const name = clientName(clients, doc.clientId);
  const attachmentCount = (doc.attachments || []).length;
  const { title, more, empty } = documentTitle(doc);

  return (
    <div
      className={`kb__card kb__card--${docType}` + (dragging ? " is-dragging" : "")}
      style={{ animationDelay: `${delay}ms` }}
      draggable={draggable}
      role="button"
      tabIndex={0}
      aria-label={`${docType === "devis" ? "Devis" : "Facture"} ${safeText(doc.number)}, ouvrir l'aperçu`}
      onDragStart={(e) => onDragStart(e, doc, colKey)}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(doc)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
          e.preventDefault();
          onOpen(doc);
        }
      }}
    >
      <div className="kb__card-top">
        <div className="kb__av" style={{ background: accent }}>{getInitials(name)}</div>
        <div className="kb__card-id">
          <span className="kb__card-num">{safeText(doc.number)}</span>
          <span className="kb__card-client">{name}</span>
        </div>
        <span className="kb__card-amt">{formatMoney(doc.amount, doc.currency)}</span>
      </div>
      <div className={"kb__card-title" + (empty ? " is-empty" : "")} title={title}>
        {title}{more > 0 && <span className="kb__card-more"> +{more}</span>}
      </div>
      <div className="kb__card-foot">
        <StatusBadge status={status} />
        {dateValue && (
          <span className="kb__card-date">{Icons.calendar({ size: 12 })} {dateLabel} {dateValue}</span>
        )}
        {attachmentCount > 0 && (
          <span className="kb__card-att" title={`${attachmentCount} pièce${attachmentCount > 1 ? "s" : ""} jointe${attachmentCount > 1 ? "s" : ""}`}>
            <Paperclip size={11} /> {attachmentCount}
          </span>
        )}
        <span className="kb__card-sp" />
        {quickAction}
      </div>
    </div>
  );
}

export function SuiviFinancier({ go, clients, devis, factures, user = {}, onUpdateDevisStatus, onUpdateFactureStatus, onConvertDevis, onUploadAttachment, onDeleteAttachment, hasMoreDevis = false, hasMoreFactures = false, onLoadMoreDevis, onLoadMoreFactures, loadingMore = null, toast }) {
  const now = useMemo(() => new Date(), []);
  const [drag, setDrag] = useState(null); // { id, col }
  const [overCol, setOverCol] = useState(null);
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null); // { kind: "devis" | "factures", id }

  const openPreview = useCallback((kind, doc) => setPreview({ kind, id: doc.id }), []);

  const previewDoc = preview
    ? (preview.kind === "devis" ? devis : factures).find((x) => x.id === preview.id)
    : null;

  const displayCurrency = user?.defaultCurrency || "EUR";
  const buckets = useMemo(() => {
    const sentQuotes = devis.filter((d) => SENT_SET.has(norm(d.status)));
    const acceptedQuotes = devis.filter((d) => ACCEPTED_SET.has(norm(d.status)));
    const unpaidInvoices = factures
      .filter((f) => f.kind !== "CREDIT_NOTE")
      .filter((f) => !isInvoicePaid(f) && !isInvoiceDraft(f))
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));
    const paidInvoices = factures
      .filter((f) => f.kind !== "CREDIT_NOTE")
      .filter((f) => isInvoicePaid(f))
      .sort((a, b) => new Date(b.paidAt || b.date || 0) - new Date(a.paidAt || a.date || 0));
    return { sentQuotes, acceptedQuotes, unpaidInvoices, paidInvoices };
  }, [devis, factures]);

  const total = (list) => list.reduce((s, x) => s + toMoneyNumber(x.amount), 0);
  const overdueCount = buckets.unpaidInvoices.filter((f) => isInvoiceOverdue(f, now)).length;

  const onDragStart = useCallback((e, doc, col) => {
    setDrag({ id: doc.id, col });
    e.dataTransfer.effectAllowed = "move";
    try { e.dataTransfer.setData("text/plain", String(doc.id)); } catch { /* ignore */ }
  }, []);

  const onDragEnd = useCallback(() => { setDrag(null); setOverCol(null); }, []);

  const moveFor = (targetCol) => (drag && MOVES[drag.col] ? MOVES[drag.col][targetCol] : null);

  const onColDragOver = (e, targetCol) => {
    if (!moveFor(targetCol)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (overCol !== targetCol) setOverCol(targetCol);
  };

  const onColDrop = async (e, targetCol) => {
    e.preventDefault();
    const action = moveFor(targetCol);
    const dragged = drag;
    setOverCol(null);
    setDrag(null);
    if (!action || !dragged || busy) return;

    // Le paiement passe par la modale (date + moyen) avant toute mutation.
    if (action === "pay") {
      const invoice = buckets.unpaidInvoices.find((f) => f.id === dragged.id);
      if (invoice) setPayingInvoice(invoice);
      return;
    }

    setBusy(true);
    try {
      if (action === "accept") {
        await onUpdateDevisStatus(dragged.id, "accepté");
        toast("Devis accepté");
      } else if (action === "unaccept") {
        await onUpdateDevisStatus(dragged.id, "envoyé");
        toast("Devis remis en attente");
      } else if (action === "convert") {
        if (factures.some((f) => f.fromDevis === dragged.id)) {
          toast("Ce devis est déjà facturé");
        } else {
          const result = await onConvertDevis(dragged.id);
          const outcome = result?.results?.[0];
          toast(outcome?.success ? "Facture créée" : outcome?.error || "Aucune conversion effectuée");
        }
      } else if (action === "unpay") {
        await onUpdateFactureStatus(dragged.id, { status: "envoyée" });
        toast("Paiement annulé");
      }
    } catch (err) {
      toast("Erreur : " + (err?.message || "action impossible"));
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentConfirm = async (payment) => {
    if (!payingInvoice) return;
    try {
      await onUpdateFactureStatus(payingInvoice.id, { status: "payée", ...payment });
      toast("Paiement enregistré");
      setPayingInvoice(null);
    } catch (err) {
      toast("Erreur : " + (err?.message || "mise à jour impossible"));
    }
  };

  if (typeof document !== "undefined" && !document.getElementById("kb-css")) {
    const s = document.createElement("style"); s.id = "kb-css"; s.textContent = KANBAN_CSS; document.head.appendChild(s);
  }

  const cols = [
    {
      key: "envoyes",
      title: "Devis envoyés",
      accent: "var(--info)",
      items: buckets.sentQuotes,
      total: total(buckets.sentQuotes),
      empty: "Aucun devis en attente de réponse.",
      hint: "Glissez vers Devis signés.",
      render: (q, i) => (
        <KanbanCard
          key={q.id} doc={q} docType="devis" clients={clients} accent="linear-gradient(135deg,#39A9FF,#2E6BFF)"
          status="envoyé" dateLabel="Émis" dateValue={formatShortDate(q.date)} onOpen={(d) => openPreview("devis", d)} delay={i * 30}
          colKey="envoyes" draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={drag?.id === q.id}
        />
      ),
    },
    {
      key: "acceptes",
      title: "Devis signés",
      accent: "var(--accent-fg)",
      items: buckets.acceptedQuotes,
      total: total(buckets.acceptedQuotes),
      empty: "Aucun devis signé.",
      hint: "Glissez vers Factures envoyées pour facturer.",
      render: (q, i) => {
        const alreadyInvoiced = factures.some((f) => f.fromDevis === q.id);
        return (
          <KanbanCard
            key={q.id} doc={q} docType="devis" clients={clients} accent="linear-gradient(135deg,#7C6BF5,#5B3FE0)"
            status="signé" dateLabel="Signé" dateValue={formatShortDate(q.date)} onOpen={(d) => openPreview("devis", d)} delay={i * 30}
            colKey="acceptes" draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={drag?.id === q.id}
            quickAction={alreadyInvoiced ? (
              <span className="kb__card-date">{Icons.check({ size: 13 })} Facturé</span>
            ) : null}
          />
        );
      },
    },
    {
      key: "encaisser",
      title: "Factures envoyées",
      accent: "var(--warning)",
      items: buckets.unpaidInvoices,
      total: total(buckets.unpaidInvoices),
      empty: "Aucune facture en attente de paiement.",
      hint: "Glissez vers Paiements reçus une fois réglée.",
      render: (f, i) => {
        const overdue = isInvoiceOverdue(f, now);
        const mailto = overdue ? buildReminderMailto(f, findClient(clients, f.clientId)) : null;
        return (
          <KanbanCard
            key={f.id} doc={f} docType="facture" clients={clients} accent={overdue ? "linear-gradient(135deg,#F0506A,#C32742)" : "linear-gradient(135deg,#39A9FF,#2E6BFF)"}
            status={getInvoiceDisplayStatus(f)} dateLabel="Éch." dateValue={formatShortDate(f.dueDate)} onOpen={(d) => openPreview("factures", d)} delay={i * 30}
            colKey="encaisser" draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={drag?.id === f.id}
            quickAction={mailto ? (
              <a className="kb__qa kb__qa--relance" href={mailto} title="Envoyer une relance" onClick={(e) => e.stopPropagation()}>
                {Icons.send({ size: 13 })} Relancer
              </a>
            ) : null}
          />
        );
      },
    },
    {
      key: "recus",
      title: "Paiements reçus",
      accent: "var(--success)",
      items: buckets.paidInvoices,
      total: total(buckets.paidInvoices),
      empty: "Aucun paiement enregistré.",
      hint: "",
      render: (f, i) => (
        <KanbanCard
          key={f.id} doc={f} docType="facture" clients={clients} accent="linear-gradient(135deg,#16B57F,#0C7A55)"
          status="payée" dateLabel="Payée" dateValue={formatShortDate(f.paidAt || f.date)} onOpen={(d) => openPreview("factures", d)} delay={i * 30}
          colKey="recus" draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={drag?.id === f.id}
        />
      ),
    },
  ];

  const kpis = [
    { key: "envoyes", label: "Devis envoyés", icon: Icons.send, accent: "var(--info)", value: String(buckets.sentQuotes.length), detail: `${formatMoney(total(buckets.sentQuotes), displayCurrency)} en attente` },
    { key: "acceptes", label: "Devis signés", icon: Icons.check, accent: "var(--accent-fg)", value: String(buckets.acceptedQuotes.length), detail: `${formatMoney(total(buckets.acceptedQuotes), displayCurrency)} à facturer` },
    { key: "encaisser", label: "Factures envoyées", icon: Icons.paiements, accent: "var(--warning)", value: formatMoney(total(buckets.unpaidInvoices), displayCurrency), detail: `${buckets.unpaidInvoices.length} facture${buckets.unpaidInvoices.length > 1 ? "s" : ""}${overdueCount ? ` · ${overdueCount} en retard` : ""}` },
    { key: "recus", label: "Encaissé", icon: Icons.rapports, accent: "var(--success)", value: formatMoney(total(buckets.paidInvoices), displayCurrency), detail: `${buckets.paidInvoices.length} paiement${buckets.paidInvoices.length > 1 ? "s" : ""}` },
  ];

  const devisCount = buckets.sentQuotes.length + buckets.acceptedQuotes.length;
  const devisTotal = total(buckets.sentQuotes) + total(buckets.acceptedQuotes);
  const factureCount = buckets.unpaidInvoices.length + buckets.paidInvoices.length;
  const factureTotal = total(buckets.unpaidInvoices) + total(buckets.paidInvoices);

  const renderCol = (col) => {
    const isTarget = overCol === col.key && Boolean(moveFor(col.key));
    return (
      <section
        className={"kb__col" + (isTarget ? " is-target" : "")}
        key={col.key}
        style={{ "--kb-accent": col.accent }}
        onDragOver={(e) => onColDragOver(e, col.key)}
        onDragLeave={() => { if (overCol === col.key) setOverCol(null); }}
        onDrop={(e) => onColDrop(e, col.key)}
      >
        <div className="kb__col-h">
          <div className="kb__col-top">
            <span className="kb__col-dot" />
            <span className="kb__col-name">{col.title}</span>
            <span className="kb__col-cnt">{col.items.length}</span>
          </div>
          <div className="kb__col-amt">{formatMoney(col.total, displayCurrency)}</div>
        </div>
        <div className="kb__col-body">
          {col.items.length === 0 ? (
            <div className="kb__empty">
              {col.empty}
              {col.hint && <div className="kb__hint">{col.hint}</div>}
            </div>
          ) : (
            col.items.map((item, i) => col.render(item, i))
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="kb-page">
      <div className="kb-head">
        <div className="kb-head__t">Suivi financier</div>
        <div className="kb-head__s">Glissez les cartes pour faire avancer votre pipeline</div>
        {(hasMoreDevis || hasMoreFactures) && (
          <div className="flex gap-2 mt-3">
            {hasMoreDevis && <button className="chip" disabled={loadingMore === "devis"} onClick={onLoadMoreDevis}>{loadingMore === "devis" ? "Chargement…" : "Plus de devis"}</button>}
            {hasMoreFactures && <button className="chip" disabled={loadingMore === "factures"} onClick={onLoadMoreFactures}>{loadingMore === "factures" ? "Chargement…" : "Plus de factures"}</button>}
          </div>
        )}
      </div>

      <div className="kb-kpi">
        {kpis.map((k) => (
          <div className="kb-kpi__c" key={k.key} style={{ "--kb-accent": k.accent }}>
            <div className="kb-kpi__l">{k.icon({ size: 14 })} {k.label}</div>
            <div className="kb-kpi__v">{k.value}</div>
            <div className="kb-kpi__d">{k.detail}</div>
          </div>
        ))}
      </div>

      <div className="kb">
        <section className="kb-zone kb-zone--devis">
          <div className="kb-zone__head">
            <span className="kb-zone__ic">{Icons.devis({ size: 16 })}</span>
            <span className="kb-zone__t">Devis</span>
            <span className="kb-zone__sp" />
            <span className="kb-zone__meta">{devisCount} · {formatMoney(devisTotal, displayCurrency)}</span>
          </div>
          <div className="kb-zone__cols">{cols.slice(0, 2).map(renderCol)}</div>
        </section>

        <section className="kb-zone kb-zone--facture">
          <div className="kb-zone__head">
            <span className="kb-zone__ic">{Icons.factures({ size: 16 })}</span>
            <span className="kb-zone__t">Factures</span>
            <span className="kb-zone__sp" />
            <span className="kb-zone__meta">{factureCount} · {formatMoney(factureTotal, displayCurrency)}</span>
          </div>
          <div className="kb-zone__cols">{cols.slice(2, 4).map(renderCol)}</div>
        </section>
      </div>

      {payingInvoice && (
        <PaymentModal
          invoice={payingInvoice}
          onSave={handlePaymentConfirm}
          onCancel={() => setPayingInvoice(null)}
        />
      )}

      {previewDoc && (
        <DocPreview
          kind={preview.kind}
          doc={previewDoc}
          client={findClient(clients, previewDoc.clientId)}
          go={go}
          onClose={() => setPreview(null)}
          onUploadAttachment={onUploadAttachment}
          onDeleteAttachment={onDeleteAttachment}
          toast={toast}
        />
      )}
    </div>
  );
}
