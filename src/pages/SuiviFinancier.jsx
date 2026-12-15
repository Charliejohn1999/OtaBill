import { FinancialCurrencyView } from "../components/FinancialCurrencyView";
import { SummaryErrorBanner } from "../components/ResourceErrorState";
import React, { useState, useMemo, useCallback } from "react";
import { Paperclip } from "lucide-react";
import { Icons } from "../components/Icons";
import { StatusBadge } from "../components/ListFoundations";
import { PaymentModal } from "../modals/PaymentModal";
import { DocPreview } from "../modals/DocPreview";
import { documentTitle } from "../utils/documentTitle";
import { documentNumber } from "../utils";
import { accountCurrency } from "../utils/currency";
import { api } from "../utils/api";
import { isQuoteInvoiced } from "../utils/quoteInvoice";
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
} from "../utils/invoiceActions";

const DRAFT_SET = new Set(["brouillon", "draft"]);
const SENT_SET = new Set(["envoyé", "envoyée", "envoye", "sent"]);
const ACCEPTED_SET = new Set(["accepté", "accepte", "accepted"]);

function norm(s) {
  return String(s || "").trim().toLowerCase();
}

function findClient(clients, id) {
  return clients.find((c) => c.id === id) || null;
}

// Fiche chargée, sinon nom joint au document par le serveur.
function clientName(clients, id, doc) {
  return safeText(findClient(clients, id)?.name || doc?.clientName);
}

// Statuts à demander au serveur pour charger la suite d'une colonne (mêmes
// filtres que les onglets des listes).
const COLUMN_PAGES = {
  dbrouillons: { kind: "devis", statuses: ["brouillon"] },
  envoyes: { kind: "devis", statuses: ["envoyé"] },
  acceptes: { kind: "devis", statuses: ["accepté"] },
  fbrouillons: { kind: "factures", statuses: ["brouillon"] },
  encaisser: { kind: "factures", statuses: ["émise", "envoyée"] },
  retard: { kind: "factures", statuses: ["en retard"] },
  recus: { kind: "factures", statuses: ["payée"] },
};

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
// Uniquement des transitions acceptées par le serveur (un devis accepté ou
// une facture payée ne reviennent pas en arrière). L'envoi d'un brouillon
// passe par l'éditeur (email), pas par un glisser-déposer.
const MOVES = {
  envoyes: { acceptes: "accept" },
  acceptes: { fbrouillons: "convert" },
  encaisser: { recus: "pay" },
  retard: { recus: "pay" },
};

// Totaux d'une colonne : ceux du serveur (tout le compte) quand ils sont
// disponibles, sinon ceux des cartes chargées.
function groupFor(groups = [], status) {
  return groups.find((group) => group.status === status) || { count: 0, amountCts: 0 };
}

const KANBAN_CSS = `
.kb-page{display:flex; flex-direction:column; padding:22px 30px 40px; position:relative; z-index:1}
.kb-head{flex:none; margin-bottom:16px}
.kb-head__t{font-size:22px; font-weight:700; letter-spacing:-.04em; color:var(--text-strong); line-height:1.1}
.kb-head__s{font-size:13.5px; color:var(--text-muted); margin-top:3px}

.kb-kpi{flex:none; display:grid; grid-template-columns:repeat(4, 1fr); gap:14px; margin-bottom:18px}
.kb-kpi__c{background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius);
  box-shadow:var(--glass-shadow); padding:15px 17px; position:relative; overflow:hidden}
.kb-kpi__l{font-size:12px; color:var(--text-muted); display:flex; align-items:center; gap:7px}
.kb-kpi__v{font-family:var(--mono); font-weight:700; font-size:23px; letter-spacing:-.03em; color:var(--text-strong);
  margin-top:7px; font-variant-numeric:tabular-nums; line-height:1}
.kb-kpi__d{font-size:11.5px; color:var(--text-subtle); margin-top:5px}

.kb{display:grid; grid-template-columns:minmax(0,1fr); gap:20px}

/* Zones : enveloppent les colonnes par type (devis / factures) */
.kb-zone{position:relative; display:flex; flex-direction:column; min-height:0; min-width:0;
  padding:14px; border-radius:16px; border:1px solid var(--hairline); overflow:hidden; background:var(--side-bg)}
.kb-zone--devis, .kb-zone--facture{--kb-zone-fg:var(--text-strong)}
.kb-zone__head{flex:none; display:flex; align-items:center; gap:10px; padding:2px 6px 13px}
.kb-zone__ic{flex:none; width:30px; height:30px; border-radius:9px; display:grid; place-items:center;
  color:var(--bg-app); background:var(--text-strong)}
.kb-zone__t{font-size:15px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.kb-zone__sp{flex:1}
.kb-zone__meta{font-family:var(--mono); font-size:12px; font-weight:600; color:color-mix(in srgb, var(--kb-zone-fg) 72%, var(--text-body));
  font-variant-numeric:tabular-nums; padding:4px 10px; border-radius:99px; background:color-mix(in srgb, var(--kb-zone-fg) 12%, transparent)}
.kb-zone__cols{display:grid; grid-template-columns:repeat(var(--kb-cols, 3), minmax(0,1fr)); gap:12px}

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

.kb__col-body{flex:1; min-height:120px; max-height:460px; overflow-y:auto; padding:10px; display:flex; flex-direction:column; gap:9px;
  border-radius:0 0 16px 16px; transition:background .16s var(--ease)}
.kb__empty{padding:26px 14px; text-align:center; color:var(--text-subtle); font-size:12.5px; line-height:1.5}
.kb__hint{margin-top:7px; font-size:11px; color:var(--text-subtle); opacity:.85}
.kb__more{flex:none; display:block; width:100%; padding:9px 12px; border:none; border-top:1px solid var(--hairline); background:none;
  font-family:inherit; font-size:12px; font-weight:600; color:var(--accent-fg); cursor:pointer; text-align:center; border-radius:0 0 16px 16px}
.kb__more:hover{background:var(--chip-bg)}

.kb__card{position:relative; background:var(--bg-app); border:1px solid var(--card-border); border-radius:14px;
  padding:12px 13px; cursor:grab; transition:transform .16s var(--ease), box-shadow .16s var(--ease), border-color .16s var(--ease), opacity .16s var(--ease);
  animation:kbIn .35s var(--ease) both}
.kb__card:hover{border-color:var(--border-strong)}
.kb__card:active{cursor:grabbing}
.kb__card.is-dragging{opacity:.45; cursor:grabbing}
@keyframes kbIn{from{opacity:0; transform:translateY(8px)}to{opacity:1; transform:none}}
.kb__card-top{display:flex; align-items:center; gap:10px}
.kb__av{flex:none; width:30px; height:30px; border-radius:9px; display:grid; place-items:center; color:#fff;
  font-weight:700; font-size:11px; letter-spacing:-.02em; box-shadow:0 5px 12px -6px rgba(20,30,70,.35)}
.kb__card-id{flex:1; min-width:0; display:flex; flex-direction:column}
.kb__card-num{font-family:var(--mono); font-size:12px; font-weight:600; color:var(--text-strong); letter-spacing:-.01em; white-space:nowrap}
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
  .kb-zone__cols{grid-template-columns:repeat(2, minmax(0,1fr))}
}
@media (max-width:767px){
  .kb-page{padding:18px 14px 100px}
  .kb-zone__cols{grid-template-columns:minmax(0,1fr); gap:10px}
  .kb__col-body{max-height:none; overflow-y:visible}
  .kb__card{cursor:default}
}
`;

function KanbanCard({ doc, docType, clients, accent, status, dateLabel, dateValue, quickAction, onOpen, delay, colKey, draggable, onDragStart, onDragEnd, dragging }) {
  const name = clientName(clients, doc.clientId, doc);
  const attachmentCount = (doc.attachments || []).length;
  const { title, more, empty } = documentTitle(doc);

  return (
    <div
      className={`kb__card kb__card--${docType}` + (dragging ? " is-dragging" : "")}
      style={{ animationDelay: `${delay}ms` }}
      draggable={draggable}
      role="button"
      tabIndex={0}
      aria-label={`${docType === "devis" ? "Devis" : "Facture"} ${documentNumber(doc)}, ouvrir l'aperçu`}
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
          <span className="kb__card-num">{documentNumber(doc)}</span>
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

function SuiviFinancierView({ go, clients, devis, factures, summary = null, summaryError = null, summaryLoading = false, onRetrySummary, user = {}, onUpdateDevisStatus, onUpdateFactureStatus, onConvertDevis, onMergeDocs, onUploadAttachment, onDeleteAttachment, toast }) {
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

  const displayCurrency = accountCurrency(user);
  // « Facturé » : facture chargée, ou lien donné par le serveur sur le devis.
  const invoiced = useMemo(() => new Set(devis.filter((d) => isQuoteInvoiced(d, factures)).map((d) => d.id)), [devis, factures]);

  // Suite d'une colonne : les totaux viennent du serveur, les cartes des
  // documents chargés. « N de plus » charge la page suivante de la colonne
  // au lieu de laisser les documents anciens hors du tableau.
  const [colPages, setColPages] = useState({});
  const loadMore = async (colKey) => {
    const spec = COLUMN_PAGES[colKey];
    const state = colPages[colKey] || { cursors: {} };
    if (!spec || !onMergeDocs || state.loading) return;
    setColPages((prev) => ({ ...prev, [colKey]: { ...state, loading: true } }));
    const cursors = { ...state.cursors };
    try {
      const known = new Set((spec.kind === "devis" ? devis : factures).map((doc) => doc.id));
      let added = 0;
      // La première page d'un statut recoupe ce que les listes ont déjà
      // chargé : on avance jusqu'à apporter au moins un document nouveau.
      for (let round = 0; round < 6 && added === 0 && spec.statuses.some((status) => cursors[status] !== null); round += 1) {
        for (const status of spec.statuses) {
          if (cursors[status] === null) continue;
          const page = await api[spec.kind].listPage({ limit: 50, status, cursor: cursors[status] });
          onMergeDocs(spec.kind, page.items);
          added += page.items.filter((doc) => !known.has(doc.id)).length;
          cursors[status] = page.nextCursor || null;
        }
      }
      setColPages((prev) => ({ ...prev, [colKey]: { cursors, loading: false } }));
    } catch (err) {
      setColPages((prev) => ({ ...prev, [colKey]: { cursors, loading: false } }));
      toast("Erreur : " + (err?.message || "chargement impossible"));
    }
  };
  const buckets = useMemo(() => {
    const invoices = factures.filter((f) => f.kind !== "CREDIT_NOTE");
    return {
      draftQuotes: devis.filter((d) => DRAFT_SET.has(norm(d.status))),
      sentQuotes: devis.filter((d) => SENT_SET.has(norm(d.status))),
      // Devis acceptés pas encore facturés en premier : c'est l'action à faire.
      acceptedQuotes: devis.filter((d) => ACCEPTED_SET.has(norm(d.status)))
        .sort((a, b) => Number(invoiced.has(a.id)) - Number(invoiced.has(b.id))),
      draftInvoices: invoices.filter((f) => isInvoiceDraft(f)),
      pendingInvoices: invoices.filter((f) => !isInvoicePaid(f) && !isInvoiceDraft(f) && !isInvoiceOverdue(f, now) && norm(f.status) !== "annulée")
        .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0)),
      lateInvoices: invoices.filter((f) => isInvoiceOverdue(f, now))
        .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0)),
      paidInvoices: invoices.filter((f) => isInvoicePaid(f))
        .sort((a, b) => new Date(b.paidAt || b.date || 0) - new Date(a.paidAt || a.date || 0)),
    };
  }, [devis, factures, invoiced, now]);

  const localTotal = (list) => list.reduce((s, x) => s + toMoneyNumber(isInvoicePaid(x) ? x.receivedAmount ?? x.amount : x.outstandingAmount ?? x.amount), 0);
  // Chiffres du serveur (tout le compte), comme le tableau de bord.
  const server = useMemo(() => {
    if (!summary) return null;
    const unpaid = summary.unpaid || { count: 0, amountCts: 0 };
    const overdue = summary.overdue || { count: summary.overdueCount || 0, amountCts: 0 };
    const fromGroup = (g) => ({ count: g.count, amount: g.amountCts / 100 });
    return {
      draftQuotes: fromGroup(groupFor(summary.devis, "DRAFT")),
      sentQuotes: fromGroup(groupFor(summary.devis, "SENT")),
      acceptedQuotes: fromGroup(groupFor(summary.devis, "ACCEPTED")),
      draftInvoices: fromGroup(groupFor(summary.factures, "DRAFT")),
      pendingInvoices: { count: Math.max(0, unpaid.count - overdue.count), amount: Math.max(0, unpaid.amountCts - overdue.amountCts) / 100 },
      lateInvoices: { count: overdue.count, amount: overdue.amountCts / 100 },
      paidInvoices: { count: summary.paid?.count || 0, amount: (summary.paid?.amountCts || 0) / 100 },
      toInvoice: summary.todo?.toInvoiceCount ?? null,
    };
  }, [summary]);
  const stat = (key) => server?.[key] || { count: buckets[key].length, amount: localTotal(buckets[key]) };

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
      const invoice = factures.find((f) => f.id === dragged.id);
      if (invoice) setPayingInvoice(invoice);
      return;
    }

    setBusy(true);
    try {
      if (action === "accept") {
        await onUpdateDevisStatus(dragged.id, "accepté");
        toast("Devis accepté");
      } else if (action === "convert") {
        if (invoiced.has(dragged.id)) {
          toast("Ce devis est déjà facturé");
        } else {
          const result = await onConvertDevis(dragged.id);
          const outcome = result?.results?.[0];
          toast(outcome?.success ? "Facture créée en brouillon" : outcome?.error || "Aucune conversion effectuée");
        }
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

  const card = (doc, i, { docType, colKey, accent, status, dateLabel, dateValue, quickAction }) => (
    <KanbanCard
      key={doc.id} doc={doc} docType={docType} clients={clients} accent={accent}
      status={status} dateLabel={dateLabel} dateValue={dateValue}
      onOpen={(d) => openPreview(docType === "devis" ? "devis" : "factures", d)} delay={Math.min(i, 12) * 30}
      colKey={colKey} draggable={!busy && Boolean(MOVES[colKey])} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={drag?.id === doc.id}
      quickAction={quickAction}
    />
  );

  const devisCols = [
    {
      key: "dbrouillons", bucket: "draftQuotes", title: "Brouillons", accent: "var(--text-muted)",
      empty: "Aucun devis en préparation.", hint: "Envoyez-les depuis l'éditeur.",
      list: { view: "devis", tab: "brouillon" },
      render: (q, i) => card(q, i, { docType: "devis", colKey: "dbrouillons", accent: "var(--text-subtle)", status: "brouillon", dateLabel: "Créé", dateValue: formatShortDate(q.date),
        quickAction: (
          <button type="button" className="kb__qa kb__qa--relance" style={{ background: "var(--pill-gray-bg)", color: "var(--pill-gray-fg)" }}
            onClick={(e) => { e.stopPropagation(); go("devis-edit", q.id); }}>
            Terminer
          </button>
        ),
      }),
    },
    {
      key: "envoyes", bucket: "sentQuotes", title: "Envoyés", accent: "var(--info)",
      empty: "Aucun devis en attente de réponse.", hint: "Glissez vers Acceptés une fois signé.",
      list: { view: "devis", tab: "envoyé" },
      render: (q, i) => card(q, i, { docType: "devis", colKey: "envoyes", accent: "var(--info)", status: "envoyé", dateLabel: "Émis", dateValue: formatShortDate(q.date),
        quickAction: (
          <button type="button" className="kb__qa kb__qa--relance" style={{ background: "var(--pill-yellow-bg)", color: "var(--pill-yellow-fg)" }}
            onClick={(e) => { e.stopPropagation(); go("devis-edit", q.id); }}>
            Relancer
          </button>
        ),
      }),
    },
    {
      key: "acceptes", bucket: "acceptedQuotes", title: "Acceptés", accent: "var(--success)",
      empty: "Aucun devis accepté.", hint: "Glissez vers Factures · Brouillons pour facturer.",
      list: { view: "devis", tab: "accepté" },
      render: (q, i) => card(q, i, {
        docType: "devis", colKey: "acceptes", accent: "var(--success)", status: "accepté", dateLabel: "Émis", dateValue: formatShortDate(q.date),
        quickAction: invoiced.has(q.id)
          ? <span className="kb__card-date">{Icons.check({ size: 13 })} Facturé</span>
          : (
            <button type="button" className="kb__qa kb__qa--relance" style={{ background: "var(--success-subtle)", color: "var(--success-fg)" }}
              onClick={(e) => { e.stopPropagation(); go("facture-new", null, { fromDevis: q.id }); }}>
              Facturer
            </button>
          ),
      }),
    },
  ];

  const factureCols = [
    {
      key: "fbrouillons", bucket: "draftInvoices", title: "Brouillons", accent: "var(--text-muted)",
      empty: "Aucune facture en préparation.", hint: "Émettez-les depuis l'éditeur.",
      list: { view: "factures", tab: "brouillon" },
      render: (f, i) => card(f, i, { docType: "facture", colKey: "fbrouillons", accent: "var(--text-subtle)", status: "brouillon", dateLabel: "Créée", dateValue: formatShortDate(f.date),
        quickAction: (
          <button type="button" className="kb__qa kb__qa--relance" style={{ background: "var(--pill-gray-bg)", color: "var(--pill-gray-fg)" }}
            onClick={(e) => { e.stopPropagation(); go("facture-edit", f.id); }}>
            Terminer
          </button>
        ),
      }),
    },
    {
      key: "encaisser", bucket: "pendingInvoices", title: "À encaisser", accent: "var(--warning)",
      empty: "Aucune facture en attente de paiement.", hint: "Glissez vers Payées une fois réglée.",
      list: { view: "factures", tab: "envoyée" },
      render: (f, i) => card(f, i, { docType: "facture", colKey: "encaisser", accent: "var(--info)", status: getInvoiceDisplayStatus(f), dateLabel: "Éch.", dateValue: formatShortDate(f.dueDate),
        quickAction: (
          <button type="button" className="kb__qa kb__qa--relance" style={{ background: "var(--pill-green-bg)", color: "var(--pill-green-fg)" }}
            onClick={(e) => { e.stopPropagation(); setPayingInvoice(f); }}>
            Encaisser
          </button>
        ),
      }),
    },
    {
      key: "retard", bucket: "lateInvoices", title: "En retard", accent: "var(--danger)",
      empty: "Aucune facture en retard.", hint: "",
      list: { view: "factures", tab: "en retard" },
      render: (f, i) => card(f, i, {
        docType: "facture", colKey: "retard", accent: "var(--danger)", status: "en retard", dateLabel: "Éch.", dateValue: formatShortDate(f.dueDate),
        quickAction: (
          <button type="button" className="kb__qa kb__qa--relance" title="Relancer par email"
            onClick={(e) => { e.stopPropagation(); go("facture-edit", f.id, { openSend: true }); }}>
            {Icons.send({ size: 13 })} Relancer
          </button>
        ),
      }),
    },
    {
      key: "recus", bucket: "paidInvoices", title: "Payées", accent: "var(--success)",
      empty: "Aucun paiement enregistré.", hint: "",
      list: { view: "factures", tab: "payée" },
      render: (f, i) => card(f, i, { docType: "facture", colKey: "recus", accent: "var(--success)", status: "payée", dateLabel: "Payée", dateValue: formatShortDate(f.paidAt || f.date) }),
    },
  ];

  const sentStat = stat("sentQuotes");
  const acceptedStat = stat("acceptedQuotes");
  const pendingStat = stat("pendingInvoices");
  const lateStat = stat("lateInvoices");
  const paidStat = stat("paidInvoices");
  const toInvoice = server?.toInvoice ?? buckets.acceptedQuotes.filter((q) => !invoiced.has(q.id)).length;
  const kpis = [
    { key: "envoyes", label: "Devis en attente", icon: Icons.send, accent: "var(--info)", value: String(sentStat.count), detail: `${formatMoney(sentStat.amount, displayCurrency)} en jeu` },
    { key: "acceptes", label: "Devis acceptés", icon: Icons.check, accent: "var(--success)", value: String(acceptedStat.count), detail: toInvoice ? `${toInvoice} à facturer` : "Tous facturés" },
    { key: "encaisser", label: "À encaisser", icon: Icons.paiements, accent: "var(--warning)", value: formatMoney(pendingStat.amount + lateStat.amount, displayCurrency), detail: `${pendingStat.count + lateStat.count} facture${pendingStat.count + lateStat.count > 1 ? "s" : ""}${lateStat.count ? ` · ${lateStat.count} en retard` : ""}` },
    { key: "recus", label: "Encaissé", icon: Icons.rapports, accent: "var(--success)", value: formatMoney(paidStat.amount, displayCurrency), detail: `${paidStat.count} paiement${paidStat.count > 1 ? "s" : ""}` },
  ];

  const renderCol = (col) => {
    const isTarget = overCol === col.key && Boolean(moveFor(col.key));
    const items = buckets[col.bucket];
    const { count, amount } = stat(col.bucket);
    const hidden = Math.max(0, count - items.length);
    const pages = colPages[col.key];
    const spec = COLUMN_PAGES[col.key];
    // Tant que le serveur a une page de plus pour cette colonne.
    const canLoadMore = Boolean(onMergeDocs && spec) && (!pages || spec.statuses.some((status) => pages.cursors[status] !== null));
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
            <span className="kb__col-cnt">{count}</span>
          </div>
          <div className="kb__col-amt">{formatMoney(amount, displayCurrency)}</div>
        </div>
        <div className="kb__col-body">
          {items.length === 0 ? (
            <div className="kb__empty">
              {hidden ? `${count} document${count > 1 ? "s" : ""} plus ancien${count > 1 ? "s" : ""}.` : col.empty}
              {!hidden && col.hint && <div className="kb__hint">{col.hint}</div>}
            </div>
          ) : (
            items.map((item, i) => col.render(item, i))
          )}
        </div>
        {hidden > 0 && (canLoadMore ? (
          <button type="button" className="kb__more" disabled={pages?.loading} onClick={() => loadMore(col.key)}>
            {pages?.loading ? "Chargement…" : `${hidden} de plus · afficher la suite`}
          </button>
        ) : (
          <button type="button" className="kb__more" onClick={() => go(col.list.view, null, { tab: col.list.tab })}>
            {`${hidden} de plus · voir la liste`}
          </button>
        ))}
      </section>
    );
  };

  const zoneMeta = (cols) => {
    const totals = cols.map((c) => stat(c.bucket));
    return `${totals.reduce((s, t) => s + t.count, 0)} · ${formatMoney(totals.reduce((s, t) => s + t.amount, 0), displayCurrency)}`;
  };

  return (
    <div className="kb-page">
      <div className="kb-head">
        <div className="kb-head__s">Chaque carte porte sa prochaine étape. Vous pouvez aussi la glisser vers la colonne suivante.</div>
      </div>

      {summaryError && (
        <div style={{ marginBottom: 16 }}>
          <SummaryErrorBanner
            message={summary
              ? "Les totaux globaux du compte n'ont pas pu être actualisés."
              : "Les totaux globaux du compte sont temporairement indisponibles : seuls les documents chargés sont comptés."}
            retrying={Boolean(summaryLoading)}
            onRetry={onRetrySummary}
          />
        </div>
      )}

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
            <span className="kb-zone__meta">{zoneMeta(devisCols)}</span>
          </div>
          <div className="kb-zone__cols" style={{ "--kb-cols": devisCols.length }}>{devisCols.map(renderCol)}</div>
        </section>

        <section className="kb-zone kb-zone--facture">
          <div className="kb-zone__head">
            <span className="kb-zone__ic">{Icons.factures({ size: 16 })}</span>
            <span className="kb-zone__t">Factures</span>
            <span className="kb-zone__sp" />
            <span className="kb-zone__meta">{zoneMeta(factureCols)}</span>
          </div>
          <div className="kb-zone__cols" style={{ "--kb-cols": factureCols.length }}>{factureCols.map(renderCol)}</div>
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


export function SuiviFinancier(props) {
  return <FinancialCurrencyView {...props} View={SuiviFinancierView} />;
}
