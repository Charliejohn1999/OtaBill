import React, { useState, useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { Icons } from "../components/Icons";
import { StatusBadge } from "../components/ListFoundations";
import {
  formatEUR,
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

const KANBAN_CSS = `
.kb-page{height:100%; display:flex; flex-direction:column; padding:22px 30px 22px; position:relative; z-index:1; min-height:0}
.kb-head{display:flex; align-items:flex-end; gap:14px; flex-wrap:wrap; margin-bottom:18px; flex:none}
.kb-head__t{font-size:22px; font-weight:700; letter-spacing:-.04em; color:var(--text-strong); line-height:1.1}
.kb-head__s{font-size:13.5px; color:var(--text-muted); margin-top:3px}

.kb{flex:1; min-height:0; display:flex; gap:16px; overflow-x:auto; overflow-y:hidden; padding-bottom:6px;
  scroll-snap-type:x proximity}
.kb__col{flex:0 0 286px; width:286px; display:flex; flex-direction:column; min-height:0; scroll-snap-align:start;
  background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius); box-shadow:var(--glass-shadow)}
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

.kb__col-body{flex:1; min-height:0; overflow-y:auto; padding:10px; display:flex; flex-direction:column; gap:9px}
.kb__empty{padding:26px 14px; text-align:center; color:var(--text-subtle); font-size:12.5px; line-height:1.5}

.kb__card{position:relative; background:var(--bg-app); border:1px solid var(--card-border); border-radius:14px;
  padding:12px 13px; cursor:pointer; transition:transform .16s var(--ease), box-shadow .16s var(--ease), border-color .16s var(--ease);
  animation:kbIn .35s var(--ease) both}
.kb__card:hover{transform:translateY(-2px); border-color:var(--accent-soft); box-shadow:0 12px 24px -14px var(--accent-glow)}
@keyframes kbIn{from{opacity:0; transform:translateY(8px)}to{opacity:1; transform:none}}
.kb__card-top{display:flex; align-items:center; gap:10px}
.kb__av{flex:none; width:30px; height:30px; border-radius:9px; display:grid; place-items:center; color:#fff;
  font-weight:700; font-size:11px; letter-spacing:-.02em; box-shadow:0 5px 12px -6px rgba(20,30,70,.35)}
.kb__card-id{flex:1; min-width:0; display:flex; flex-direction:column}
.kb__card-num{font-size:12.5px; font-weight:600; color:var(--text-strong); letter-spacing:-.01em;
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.kb__card-client{font-size:12px; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.kb__card-amt{font-family:var(--mono); font-weight:700; font-size:14px; color:var(--text-strong);
  font-variant-numeric:tabular-nums; letter-spacing:-.02em; white-space:nowrap}
.kb__card-foot{display:flex; align-items:center; gap:8px; row-gap:8px; margin-top:11px; flex-wrap:wrap}
.kb__card-date{font-size:11.5px; color:var(--text-subtle); display:inline-flex; align-items:center; gap:5px; white-space:nowrap}
.kb__card-sp{flex:1}
.kb__qa{flex:none; display:inline-flex; align-items:center; gap:6px; height:28px; padding:0 10px; border-radius:9px;
  font-family:inherit; font-size:11.5px; font-weight:600; letter-spacing:-.01em; cursor:pointer; border:1px solid transparent; transition:.16s; text-decoration:none}
.kb__qa--relance{background:var(--danger-subtle); color:var(--danger)}
.kb__qa--relance:hover{filter:brightness(.96); transform:translateY(-1px)}
.kb__qa--convert{background:var(--success-subtle); color:var(--success-fg)}
.kb__qa--convert:hover{filter:brightness(.97); transform:translateY(-1px)}
.kb__qa--ghost{width:28px; padding:0; justify-content:center; background:var(--chip-bg); color:var(--text-subtle); border-color:var(--chip-border)}
.kb__qa--ghost:hover{color:var(--text-strong); transform:translateY(-1px)}

@media (max-width:767px){
  .kb-page{height:auto; padding:18px 14px 100px}
  .kb{flex-direction:column; overflow-x:visible; overflow-y:visible; gap:14px}
  .kb__col{flex:none; width:auto}
  .kb__col-body{overflow-y:visible; max-height:none}
}
`;

function KanbanCard({ doc, clients, accent, route, status, dateLabel, dateValue, quickAction, go, delay }) {
  const name = clientName(clients, doc.clientId);

  return (
    <div className="kb__card" style={{ animationDelay: `${delay}ms` }} onClick={() => go(route, doc.id)}>
      <div className="kb__card-top">
        <div className="kb__av" style={{ background: accent }}>{getInitials(name)}</div>
        <div className="kb__card-id">
          <span className="kb__card-num">{safeText(doc.number)}</span>
          <span className="kb__card-client">{name}</span>
        </div>
        <span className="kb__card-amt">{formatEUR(doc.amount)}</span>
      </div>
      <div className="kb__card-foot">
        <StatusBadge status={status} />
        {dateValue && (
          <span className="kb__card-date">{Icons.calendar({ size: 12 })} {dateLabel} {dateValue}</span>
        )}
        <span className="kb__card-sp" />
        {quickAction}
      </div>
    </div>
  );
}

export function SuiviFinancier({ go, clients, devis, factures }) {
  const now = useMemo(() => new Date(), []);

  const cols = useMemo(() => {
    const overdueInvoices = factures
      .filter((f) => isInvoiceOverdue(f, now))
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));

    const unpaidInvoices = factures
      .filter((f) => !isInvoicePaid(f) && !isInvoiceDraft(f) && !isInvoiceOverdue(f, now))
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));

    const sentQuotes = devis.filter((d) => SENT_SET.has(norm(d.status)));

    const convertibleQuotes = devis.filter((d) => {
      if (!ACCEPTED_SET.has(norm(d.status))) return false;
      return !factures.some((f) => f.fromDevis === d.id);
    });

    const recentPayments = factures
      .filter((f) => PAID_SET.has(norm(f.status)))
      .sort((a, b) => new Date(b.paidAt || b.date || 0) - new Date(a.paidAt || a.date || 0))
      .slice(0, 12);

    const total = (list) => list.reduce((s, x) => s + toMoneyNumber(x.amount), 0);

    return [
      {
        key: "attente",
        title: "Devis en attente",
        accent: "var(--info)",
        items: sentQuotes,
        route: "devis-edit",
        total: total(sentQuotes),
        empty: "Aucun devis en attente de réponse.",
        render: (q, i) => (
          <KanbanCard
            key={q.id} doc={q} clients={clients} accent="linear-gradient(135deg,#39A9FF,#2E6BFF)"
            route="devis-edit" status="envoyé" dateLabel="Émis" dateValue={formatShortDate(q.date)} go={go} delay={i * 35}
          />
        ),
      },
      {
        key: "convert",
        title: "À convertir",
        accent: "var(--accent-fg)",
        items: convertibleQuotes,
        route: "devis-edit",
        total: total(convertibleQuotes),
        empty: "Aucun devis accepté à facturer.",
        render: (q, i) => (
          <KanbanCard
            key={q.id} doc={q} clients={clients} accent="linear-gradient(135deg,#7C6BF5,#5B3FE0)"
            route="devis-edit" status="accepté" dateLabel="Accepté" dateValue={formatShortDate(q.date)} go={go} delay={i * 35}
            quickAction={
              <button className="kb__qa kb__qa--convert" title="Créer la facture"
                onClick={(e) => { e.stopPropagation(); go("facture-new"); }}>
                {Icons.swap({ size: 13 })} Facturer
              </button>
            }
          />
        ),
      },
      {
        key: "encaisser",
        title: "À encaisser",
        accent: "var(--warning)",
        items: unpaidInvoices,
        route: "facture-edit",
        total: total(unpaidInvoices),
        empty: "Rien à encaisser pour l'instant.",
        render: (f, i) => (
          <KanbanCard
            key={f.id} doc={f} clients={clients} accent="linear-gradient(135deg,#39A9FF,#2E6BFF)"
            route="facture-edit" status={getInvoiceDisplayStatus(f)} dateLabel="Éch." dateValue={formatShortDate(f.dueDate)} go={go} delay={i * 35}
            quickAction={
              <button className="kb__qa kb__qa--ghost" title="Voir la facture"
                onClick={(e) => { e.stopPropagation(); go("facture-edit", f.id); }}>
                <ChevronRight size={14} />
              </button>
            }
          />
        ),
      },
      {
        key: "retard",
        title: "En retard",
        accent: "var(--danger)",
        items: overdueInvoices,
        route: "facture-edit",
        total: total(overdueInvoices),
        empty: "Aucune facture en retard. Nickel.",
        render: (f, i) => {
          const mailto = buildReminderMailto(f, findClient(clients, f.clientId));
          return (
            <KanbanCard
              key={f.id} doc={f} clients={clients} accent="linear-gradient(135deg,#F0506A,#C32742)"
              route="facture-edit" status="en retard" dateLabel="Échue" dateValue={formatShortDate(f.dueDate)} go={go} delay={i * 35}
              quickAction={
                mailto ? (
                  <a className="kb__qa kb__qa--relance" href={mailto} title="Envoyer une relance"
                    onClick={(e) => e.stopPropagation()}>
                    {Icons.send({ size: 13 })} Relancer
                  </a>
                ) : (
                  <button className="kb__qa kb__qa--ghost" title="Voir la facture"
                    onClick={(e) => { e.stopPropagation(); go("facture-edit", f.id); }}>
                    <ChevronRight size={14} />
                  </button>
                )
              }
            />
          );
        },
      },
      {
        key: "encaisse",
        title: "Encaissé",
        accent: "var(--success)",
        items: recentPayments,
        route: "facture-edit",
        total: total(recentPayments),
        empty: "Aucun paiement enregistré.",
        render: (f, i) => (
          <KanbanCard
            key={f.id} doc={f} clients={clients} accent="linear-gradient(135deg,#16B57F,#0C7A55)"
            route="facture-edit" status="payée" dateLabel="Payée" dateValue={formatShortDate(f.paidAt || f.date)} go={go} delay={i * 35}
          />
        ),
      },
    ];
  }, [factures, devis, clients, go, now]);

  if (typeof document !== "undefined" && !document.getElementById("kb-css")) {
    const s = document.createElement("style"); s.id = "kb-css"; s.textContent = KANBAN_CSS; document.head.appendChild(s);
  }

  return (
    <div className="kb-page">
      <div className="kb-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="kb-head__t">Suivi financier</div>
          <div className="kb-head__s">Votre pipeline, du devis envoyé jusqu'à l'encaissement</div>
        </div>
      </div>

      <div className="kb">
        {cols.map((col) => (
          <section className="kb__col" key={col.key} style={{ "--kb-accent": col.accent }}>
            <div className="kb__col-h">
              <div className="kb__col-top">
                <span className="kb__col-dot" />
                <span className="kb__col-name">{col.title}</span>
                <span className="kb__col-cnt">{col.items.length}</span>
              </div>
              <div className="kb__col-amt">{formatEUR(col.total)}</div>
            </div>
            <div className="kb__col-body">
              {col.items.length === 0 ? (
                <div className="kb__empty">{col.empty}</div>
              ) : (
                col.items.map((item, i) => col.render(item, i))
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
