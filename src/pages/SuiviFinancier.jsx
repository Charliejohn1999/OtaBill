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
  if (!d) return safeText(v);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

const SUIVI_CSS = `
.sv{flex:1; overflow-y:auto; overflow-x:hidden; padding:26px 30px 80px; position:relative; z-index:1}
.sv__wrap{max-width:1120px; margin:0 auto; display:flex; flex-direction:column; gap:var(--gap)}
.sv__head{display:flex; align-items:center; gap:14px; flex-wrap:wrap}
.sv__title{font-size:22px; font-weight:700; letter-spacing:-.04em; color:var(--text-strong)}
.sv__sub{font-size:13.5px; color:var(--text-muted)}
.sv__tabs{display:flex; gap:2px; padding:3px; border-radius:11px; background:var(--chip-bg); border:1px solid var(--chip-border); flex-wrap:wrap}
.sv__tab{border:none; background:transparent; color:var(--text-muted); font-family:inherit; font-size:12.5px; font-weight:550;
  padding:6px 13px; border-radius:8px; cursor:pointer; transition:.16s; letter-spacing:-.01em; white-space:nowrap; display:flex; align-items:center; gap:6px}
.sv__tab.on{background:var(--bg-app); color:var(--text-strong); box-shadow:0 2px 6px -2px rgba(20,30,70,.18)}
.sv__cnt{font-family:var(--mono); font-size:11px; font-weight:600; padding:2px 7px; border-radius:99px; background:var(--chip-bg); color:var(--text-subtle)}
.sv__tab.on .sv__cnt{background:var(--accent-soft); color:var(--accent-fg)}

.sv__card{background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius); box-shadow:var(--glass-shadow)}
.sv__card-h{display:flex; align-items:center; gap:12px; padding:var(--pad) var(--pad) 0}
.sv__card-h h3{margin:0; font-size:15.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong)}
.sv__card-h .sv__sp{flex:1}
.sv__card-h .sv__badge{font-family:var(--mono); font-size:11px; font-weight:600; padding:3px 10px; border-radius:99px}
.sv__card-h .sv__badge--red{background:var(--danger-subtle); color:var(--danger)}
.sv__card-h .sv__badge--amber{background:var(--warning-subtle); color:var(--warning-fg)}
.sv__card-h .sv__badge--blue{background:var(--info-subtle); color:var(--info)}
.sv__card-h .sv__badge--green{background:var(--success-subtle); color:var(--success-fg)}

.sv__list{padding:6px var(--pad) var(--pad)}
.sv__row{display:flex; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid var(--hairline); cursor:pointer; transition:.16s}
.sv__row:last-child{border-bottom:none}
.sv__row:hover{transform:translateX(3px)}
.sv__row-ic{flex:none; width:38px; height:38px; border-radius:12px; display:grid; place-items:center; font-weight:700; font-size:13px; color:#fff; letter-spacing:-.02em;
  box-shadow:0 6px 14px -6px rgba(20,30,70,.3)}
.sv__row-body{flex:1; min-width:0}
.sv__row-top{display:flex; align-items:center; gap:8px}
.sv__row-num{font-size:13.5px; font-weight:600; color:var(--text-strong); letter-spacing:-.01em}
.sv__row-client{font-size:12.5px; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.sv__row-meta{display:flex; align-items:center; gap:7px; margin-top:2px; font-size:12px; color:var(--text-subtle)}
.sv__row-amt{margin-left:auto; font-family:var(--mono); font-weight:600; font-size:13.5px; color:var(--text-strong); white-space:nowrap; font-variant-numeric:tabular-nums}
.sv__row-actions{flex:none; display:flex; gap:6px}
.sv__row-btn{width:32px; height:32px; border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-muted);
  border-radius:9px; cursor:pointer; display:grid; place-items:center; transition:.16s}
.sv__row-btn:hover{color:var(--text-strong); border-color:var(--accent-soft); transform:translateY(-1px)}
.sv__empty{padding:32px 20px; text-align:center; color:var(--text-subtle); font-size:13.5px}

.sv__summary{display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:14px; padding:0 0 4px}
.sv__stat{background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius);
  padding:18px 20px; box-shadow:var(--glass-shadow)}
.sv__stat-l{font-size:12.5px; color:var(--text-muted); display:flex; align-items:center; gap:7px}
.sv__stat-v{font-family:var(--mono); font-weight:700; font-size:24px; letter-spacing:-.03em; color:var(--text-strong); margin-top:6px; font-variant-numeric:tabular-nums}
.sv__stat-d{font-size:11.5px; color:var(--text-subtle); margin-top:2px}

@media (max-width:767px){
  .sv{padding:18px 14px 100px}
  .sv__summary{grid-template-columns:1fr 1fr}
}
`;

const TABS = [
  { key: "all", label: "Tout" },
  { key: "overdue", label: "En retard" },
  { key: "unpaid", label: "A encaisser" },
  { key: "quotes", label: "Devis en attente" },
  { key: "convert", label: "A convertir" },
  { key: "paid", label: "Paiements recents" },
];

function getInitials(str) {
  if (!str) return "?";
  const parts = str.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : str.slice(0, 2).toUpperCase();
}

function toneColor(tone) {
  if (tone === "red") return "linear-gradient(135deg,#F0506A,#C32742)";
  if (tone === "green") return "linear-gradient(135deg,#16B57F,#0C7A55)";
  if (tone === "blue") return "linear-gradient(135deg,#39A9FF,#2E6BFF)";
  if (tone === "amber") return "linear-gradient(135deg,#F5A623,#E08A00)";
  return "linear-gradient(135deg,#7C6BF5,#5B3FE0)";
}

function SectionCard({ title, icon, count, tone, children, emptyText }) {
  const badgeClass = `sv__badge sv__badge--${tone || "blue"}`;
  return (
    <div className="sv__card">
      <div className="sv__card-h">
        {icon}
        <h3>{title}</h3>
        <div className="sv__sp" />
        {count > 0 && <span className={badgeClass}>{count}</span>}
      </div>
      <div className="sv__list">
        {count === 0 ? (
          <div className="sv__empty">{emptyText}</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function InvoiceRow({ invoice, clients, go, showReminder }) {
  const client = findClient(clients, invoice.clientId);
  const name = clientName(clients, invoice.clientId);
  const status = getInvoiceDisplayStatus(invoice);
  const mailto = showReminder ? buildReminderMailto(invoice, client) : null;

  return (
    <div className="sv__row" onClick={() => go("facture-edit", invoice.id)}>
      <div className="sv__row-ic" style={{ background: toneColor(status === "en retard" ? "red" : status === "payée" ? "green" : "blue") }}>
        {getInitials(name)}
      </div>
      <div className="sv__row-body">
        <div className="sv__row-top">
          <span className="sv__row-num">{safeText(invoice.number)}</span>
          <StatusBadge status={status} />
        </div>
        <div className="sv__row-meta">
          <span className="sv__row-client">{name}</span>
          {invoice.dueDate && (
            <>
              <span>·</span>
              <span>{formatShortDate(invoice.dueDate)}</span>
            </>
          )}
        </div>
      </div>
      <span className="sv__row-amt">{formatEUR(invoice.amount)}</span>
      <div className="sv__row-actions" onClick={(e) => e.stopPropagation()}>
        {mailto && (
          <a href={mailto} className="sv__row-btn" title="Envoyer une relance" onClick={(e) => e.stopPropagation()}>
            {Icons.send({ size: 15 })}
          </a>
        )}
        <button className="sv__row-btn" title="Voir" onClick={() => go("facture-edit", invoice.id)}>
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

function QuoteRow({ quote, clients, go }) {
  const name = clientName(clients, quote.clientId);
  const status = safeText(quote.status, "brouillon").toLowerCase();

  return (
    <div className="sv__row" onClick={() => go("devis-edit", quote.id)}>
      <div className="sv__row-ic" style={{ background: toneColor(ACCEPTED_SET.has(status) ? "green" : "amber") }}>
        {getInitials(name)}
      </div>
      <div className="sv__row-body">
        <div className="sv__row-top">
          <span className="sv__row-num">{safeText(quote.number)}</span>
          <StatusBadge status={status} />
        </div>
        <div className="sv__row-meta">
          <span className="sv__row-client">{name}</span>
          {quote.date && (
            <>
              <span>·</span>
              <span>{formatShortDate(quote.date)}</span>
            </>
          )}
        </div>
      </div>
      <span className="sv__row-amt">{formatEUR(quote.amount)}</span>
      <div className="sv__row-actions" onClick={(e) => e.stopPropagation()}>
        <button className="sv__row-btn" title="Voir" onClick={() => go("devis-edit", quote.id)}>
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

function ConvertRow({ quote, clients, go }) {
  const name = clientName(clients, quote.clientId);

  return (
    <div className="sv__row" onClick={() => go("facture-new")}>
      <div className="sv__row-ic" style={{ background: toneColor("green") }}>
        {getInitials(name)}
      </div>
      <div className="sv__row-body">
        <div className="sv__row-top">
          <span className="sv__row-num">{safeText(quote.number)}</span>
          <StatusBadge status="accepté" />
        </div>
        <div className="sv__row-meta">
          <span className="sv__row-client">{name}</span>
          <span>·</span>
          <span>Pret a facturer</span>
        </div>
      </div>
      <span className="sv__row-amt">{formatEUR(quote.amount)}</span>
      <div className="sv__row-actions" onClick={(e) => e.stopPropagation()}>
        <button className="sv__row-btn" title="Creer la facture" onClick={() => go("facture-new")} style={{ background: "var(--success-subtle)", color: "var(--success-fg)", borderColor: "var(--success-subtle)" }}>
          {Icons.swap({ size: 15 })}
        </button>
      </div>
    </div>
  );
}

export function SuiviFinancier({ go, clients, devis, factures }) {
  const [tab, setTab] = useState("all");

  const now = useMemo(() => new Date(), []);

  const data = useMemo(() => {
    const overdueInvoices = factures
      .filter((f) => isInvoiceOverdue(f, now))
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));

    const unpaidInvoices = factures
      .filter((f) => !isInvoicePaid(f) && !isInvoiceDraft(f) && !isInvoiceOverdue(f, now))
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));

    const sentQuotes = devis
      .filter((d) => SENT_SET.has(norm(d.status)));

    const convertibleQuotes = devis.filter((d) => {
      if (!ACCEPTED_SET.has(norm(d.status))) return false;
      return !factures.some((f) => f.fromDevis === d.id);
    });

    const recentPayments = factures
      .filter((f) => PAID_SET.has(norm(f.status)))
      .sort((a, b) => new Date(b.paidAt || b.date || 0) - new Date(a.paidAt || a.date || 0))
      .slice(0, 10);

    const overdueTotal = overdueInvoices.reduce((s, f) => s + toMoneyNumber(f.amount), 0);
    const unpaidTotal = unpaidInvoices.reduce((s, f) => s + toMoneyNumber(f.amount), 0);
    const sentTotal = sentQuotes.reduce((s, d) => s + toMoneyNumber(d.amount), 0);
    const paidTotal = recentPayments.reduce((s, f) => s + toMoneyNumber(f.amount), 0);

    return { overdueInvoices, unpaidInvoices, sentQuotes, convertibleQuotes, recentPayments, overdueTotal, unpaidTotal, sentTotal, paidTotal };
  }, [factures, devis, now]);

  const tabCounts = {
    all: data.overdueInvoices.length + data.unpaidInvoices.length + data.sentQuotes.length + data.convertibleQuotes.length,
    overdue: data.overdueInvoices.length,
    unpaid: data.unpaidInvoices.length,
    quotes: data.sentQuotes.length,
    convert: data.convertibleQuotes.length,
    paid: data.recentPayments.length,
  };

  if (typeof document !== "undefined" && !document.getElementById("sv-css")) {
    const s = document.createElement("style"); s.id = "sv-css"; s.textContent = SUIVI_CSS; document.head.appendChild(s);
  }

  const showOverdue = tab === "all" || tab === "overdue";
  const showUnpaid = tab === "all" || tab === "unpaid";
  const showQuotes = tab === "all" || tab === "quotes";
  const showConvert = tab === "all" || tab === "convert";
  const showPaid = tab === "paid";

  return (
    <div className="sv">
      <div className="sv__wrap">
        <div className="sv__head">
          <div style={{ flex: 1 }}>
            <div className="sv__title">Suivi financier</div>
            <div className="sv__sub">Vue operationnelle de votre tresorerie et relances</div>
          </div>
        </div>

        <div className="sv__summary">
          <div className="sv__stat">
            <div className="sv__stat-l">{Icons.send({ size: 14 })} En retard</div>
            <div className="sv__stat-v">{formatEUR(data.overdueTotal)}</div>
            <div className="sv__stat-d">{data.overdueInvoices.length} facture{data.overdueInvoices.length > 1 ? "s" : ""} a relancer</div>
          </div>
          <div className="sv__stat">
            <div className="sv__stat-l">{Icons.paiements({ size: 14 })} A encaisser</div>
            <div className="sv__stat-v">{formatEUR(data.unpaidTotal)}</div>
            <div className="sv__stat-d">{data.unpaidInvoices.length} facture{data.unpaidInvoices.length > 1 ? "s" : ""} en cours</div>
          </div>
          <div className="sv__stat">
            <div className="sv__stat-l">{Icons.devis({ size: 14 })} Devis en attente</div>
            <div className="sv__stat-v">{data.sentQuotes.length}</div>
            <div className="sv__stat-d">{formatEUR(data.sentTotal)} en jeu</div>
          </div>
          <div className="sv__stat">
            <div className="sv__stat-l">{Icons.check({ size: 14 })} Encaisse recemment</div>
            <div className="sv__stat-v">{formatEUR(data.paidTotal)}</div>
            <div className="sv__stat-d">{data.recentPayments.length} paiement{data.recentPayments.length > 1 ? "s" : ""}</div>
          </div>
        </div>

        <div className="sv__tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={"sv__tab" + (tab === t.key ? " on" : "")}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              {tabCounts[t.key] > 0 && <span className="sv__cnt">{tabCounts[t.key]}</span>}
            </button>
          ))}
        </div>

        {showOverdue && (
          <SectionCard
            title="Factures en retard"
            icon={Icons.send({ size: 18 })}
            count={data.overdueInvoices.length}
            tone="red"
            emptyText="Aucune facture en retard. Nickel."
          >
            {data.overdueInvoices.map((f) => (
              <InvoiceRow key={f.id} invoice={f} clients={clients} go={go} showReminder />
            ))}
          </SectionCard>
        )}

        {showUnpaid && (
          <SectionCard
            title="Factures a encaisser"
            icon={Icons.paiements({ size: 18 })}
            count={data.unpaidInvoices.length}
            tone="amber"
            emptyText="Rien a encaisser pour l'instant."
          >
            {data.unpaidInvoices.map((f) => (
              <InvoiceRow key={f.id} invoice={f} clients={clients} go={go} showReminder={false} />
            ))}
          </SectionCard>
        )}

        {showQuotes && (
          <SectionCard
            title="Devis en attente de reponse"
            icon={Icons.devis({ size: 18 })}
            count={data.sentQuotes.length}
            tone="blue"
            emptyText="Aucun devis en attente."
          >
            {data.sentQuotes.map((d) => (
              <QuoteRow key={d.id} quote={d} clients={clients} go={go} />
            ))}
          </SectionCard>
        )}

        {showConvert && (
          <SectionCard
            title="Devis a convertir en facture"
            icon={Icons.swap({ size: 18 })}
            count={data.convertibleQuotes.length}
            tone="green"
            emptyText="Aucun devis accepte a convertir."
          >
            {data.convertibleQuotes.map((d) => (
              <ConvertRow key={d.id} quote={d} clients={clients} go={go} />
            ))}
          </SectionCard>
        )}

        {showPaid && (
          <SectionCard
            title="Paiements recents"
            icon={Icons.check({ size: 18 })}
            count={data.recentPayments.length}
            tone="green"
            emptyText="Aucun paiement enregistre."
          >
            {data.recentPayments.map((f) => (
              <InvoiceRow key={f.id} invoice={f} clients={clients} go={go} showReminder={false} />
            ))}
          </SectionCard>
        )}
      </div>
    </div>
  );
}
