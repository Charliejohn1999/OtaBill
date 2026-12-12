import { FinancialCurrencyView } from "../components/FinancialCurrencyView";
import { AppLoader } from "../components/AppLoader";
import { ResourceErrorState, SummaryErrorBanner } from "../components/ResourceErrorState";
import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { getDashboardStats } from "../utils/dashboardStats";
import { money } from "../utils";
import { formatListDate } from "../utils/documentDeadline";
import { Icons, OtarieOrb } from "../components/Icons";
import { AreaChart } from "../components/charts/AreaChart";
import { Donut } from "../components/charts/Donut";

const parseAmount = (val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    return parseFloat(val.replace(/[^0-9,.]/g, "").replace(",", ".")) || 0;
  }
  return 0;
};

function getMonthlyRevenue(factures) {
  const now = new Date();
  const months = [];
  const labels = [];
  const FR_MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ year: d.getFullYear(), month: d.getMonth(), total: 0 });
    labels.push(FR_MONTHS[d.getMonth()]);
  }

  const paidStatuses = new Set(["payé", "payée", "paye", "paid", "réglée"]);
  factures.forEach((f) => {
    if (!paidStatuses.has((f.status || "").toLowerCase())) return;
    const date = new Date(f.paidAt || f.date || "");
    if (isNaN(date.getTime())) return;
    const idx = months.findIndex((m) => m.year === date.getFullYear() && m.month === date.getMonth());
    if (idx >= 0) months[idx].total += parseAmount(f.amount);
  });

  return { data: months.map((m) => m.total), labels };
}

function getKpis(devis, factures) {
  const paidStatuses = new Set(["payé", "payée", "paye", "paid", "réglée"]);
  const sentStatuses = new Set(["envoyé", "envoyée", "envoye", "sent", "accepté", "accepte", "accepted"]);
  const acceptedStatuses = new Set(["accepté", "accepte", "accepted"]);

  const paidFactures = factures.filter((f) => paidStatuses.has((f.status || "").toLowerCase()));
  const sentDevis = devis.filter((d) => sentStatuses.has((d.status || "").toLowerCase()));
  const acceptedDevis = devis.filter((d) => acceptedStatuses.has((d.status || "").toLowerCase()));

  const acceptRate = sentDevis.length > 0 ? Math.round((acceptedDevis.length / sentDevis.length) * 100) : 0;
  const totalCA = paidFactures.reduce((s, f) => s + parseAmount(f.amount), 0);
  const avgBasket = paidFactures.length > 0 ? Math.round(totalCA / paidFactures.length) : 0;

  return { acceptRate, avgBasket, answeredCount: sentDevis.length, paidCount: paidFactures.length };
}

function groupFor(groups = [], status) {
  return groups.find((group) => group.status === status) || { count: 0, amountCts: 0 };
}

function monthlyRevenueFromSummary(summary) {
  const byMonth = new Map((summary?.monthlyRevenue || []).map((row) => [row.month, row.amountCts / 100]));
  const data = [];
  const labels = [];
  const names = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = date.toISOString().slice(0, 7);
    data.push(byMonth.get(key) || 0);
    labels.push(names[date.getUTCMonth()]);
  }
  return { data, labels };
}

function dashboardFromSummary(summary, user, go) {
  const displayCurrency = user?.defaultCurrency || "EUR";
  const paid = summary.paid || { count: 0, amountCts: 0, averageCts: 0 };
  const unpaid = summary.unpaid || { count: 0, amountCts: 0 };
  const sent = groupFor(summary.devis, "SENT");
  const accepted = groupFor(summary.devis, "ACCEPTED");
  const pipeline = [
    ["DRAFT", "Brouillon", "var(--text-muted)"],
    ["SENT", "Envoyé", "var(--info)"],
    ["ACCEPTED", "Accepté", "var(--success)"],
  ].map(([status, label, color]) => {
    const group = groupFor(summary.devis, status);
    return { key: status.toLowerCase(), label, color, count: group.count, amount: group.amountCts / 100 };
  });
  const totalPipeline = paid.amountCts + unpaid.amountCts;
  const paidRatio = totalPipeline ? Math.round((paid.amountCts / totalPipeline) * 100) : 0;
  const movements = summary.movements || [];
  const firstLate = movements.find((movement) => movement.kind === "Facture" && movement.status === "en retard");
  const firstSent = movements.find((movement) => movement.kind === "Devis" && movement.status === "envoyé");
  const firstAccepted = movements.find((movement) => movement.kind === "Devis" && movement.status === "accepté");
  const actions = [];
  if (firstLate) actions.push({ label: `Relancer ${firstLate.number}`, detail: `${firstLate.client} · ${money(firstLate.amount, firstLate.currency || displayCurrency)}`, tone: "red", onClick: () => go("facture-edit", firstLate.id) });
  if (firstSent) actions.push({ label: `Relancer ${firstSent.number}`, detail: `${firstSent.client} · ${money(firstSent.amount, firstSent.currency || displayCurrency)}`, tone: "accent", onClick: () => go("devis-edit", firstSent.id) });
  if (firstAccepted) actions.push({ label: "Créer une facture depuis un devis accepté", detail: `${firstAccepted.number} · ${firstAccepted.client}`, tone: "green", onClick: () => go("facture-new", null, { fromDevis: firstAccepted.id }) });

  return {
    userName: user?.name?.split(/\s+/)[0] || user?.email?.split("@")[0] || "vous",
    paidRatio,
    pipeline,
    refused: groupFor(summary.devis, "REFUSED").count,
    todo: summary.todo || null,
    topClients: (summary.topClients || []).map((client) => ({ name: client.name, revenue: client.revenueCts / 100 })),
    cards: [
      { key: "cashed", amount: paid.amountCts / 100, value: money(paid.amountCts / 100, displayCurrency), detail: `${paid.count} facture${paid.count > 1 ? "s" : ""} payée${paid.count > 1 ? "s" : ""}` },
      { key: "to_cash", amount: unpaid.amountCts / 100, value: money(unpaid.amountCts / 100, displayCurrency), detail: `${unpaid.count} facture${unpaid.count > 1 ? "s" : ""} à suivre` },
      { key: "quotes", value: String(sent.count), detail: sent.count ? "Une réponse peut débloquer la suite" : "Aucun devis en attente" },
      { key: "late", value: String(summary.overdueCount || 0), detail: summary.overdueCount ? "À relancer tranquillement" : "Rien à relancer aujourd'hui" },
    ],
    actions,
    movements,
    summary: [
      unpaid.count ? `Tu as ${unpaid.count} facture${unpaid.count > 1 ? "s" : ""} à encaisser pour ${money(unpaid.amountCts / 100, displayCurrency)}.` : "Rien à encaisser pour l'instant. Respire, c'est propre.",
      summary.overdueCount ? `${summary.overdueCount} facture${summary.overdueCount > 1 ? "s" : ""} en retard à relancer.` : "Aucun retard de paiement. Nickel.",
      ...(sent.count ? [`${sent.count} devis ${sent.count > 1 ? "sont" : "est"} encore en attente de réponse.`] : []),
    ],
    kpis: {
      acceptRate: sent.count + accepted.count ? Math.round((accepted.count / (sent.count + accepted.count)) * 100) : 0,
      avgBasket: paid.averageCts / 100,
      answeredCount: sent.count + accepted.count,
      paidCount: paid.count,
    },
  };
}

function getEventColor(status) {
  const s = (status || "").toLowerCase();
  if (["payé", "payée", "paye", "paid", "réglée"].includes(s)) return "linear-gradient(135deg,#16B57F,#0C7A55)";
  if (["retard", "en retard", "overdue"].includes(s)) return "linear-gradient(135deg,#F0506A,#C32742)";
  if (["envoyé", "envoyée", "sent"].includes(s)) return "linear-gradient(135deg,#39A9FF,#2E6BFF)";
  if (["accepté", "accepte", "accepted"].includes(s)) return "linear-gradient(135deg,#16B57F,#0C7A55)";
  return "linear-gradient(135deg,#7C6BF5,#5B3FE0)";
}

function getBadgeKind(status) {
  const s = (status || "").toLowerCase();
  if (["payé", "payée", "paye", "paid", "réglée", "accepté", "accepte"].includes(s)) return "ok";
  if (["retard", "en retard", "overdue"].includes(s)) return "warn";
  if (["envoyé", "envoyée", "sent"].includes(s)) return "info";
  return "info";
}

function getInitials(str) {
  if (!str) return "?";
  const parts = str.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : str.slice(0, 2).toUpperCase();
}

const PANELS_CSS = `
.canvas{flex:1; overflow-y:auto; overflow-x:hidden; padding:26px 30px 80px; position:relative; z-index:1}
.stack{display:flex; flex-direction:column; gap:var(--gap); max-width:1320px; margin:0 auto}
.card{background:var(--card-bg); border:1px solid var(--card-border);
  border-radius:var(--radius); box-shadow:var(--glass-shadow)}
.card__h{display:flex; align-items:center; gap:12px; padding:var(--pad) var(--pad) 0}
.card__h h3{margin:0; font-size:15.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong)}
.card__h .sub{font-size:12px; color:var(--text-muted)}
.card__h .sp{flex:1}
.icBtn{width:34px; height:34px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:10px; cursor:pointer; transition:.16s}
.icBtn:hover{color:var(--text-strong); transform:translateY(-1px)}
.seg{display:flex; gap:2px; padding:3px; border-radius:11px; background:var(--chip-bg); border:1px solid var(--chip-border)}
.seg button{border:none; background:transparent; color:var(--text-muted); font-family:inherit; font-size:12px; font-weight:550;
  padding:5px 11px; border-radius:8px; cursor:pointer; transition:.16s; letter-spacing:-.01em}
.seg button.on{background:var(--bg-app); color:var(--text-strong); box-shadow:0 2px 6px -2px rgba(20,30,70,.18)}
.hero{position:relative; overflow:hidden; border-radius:var(--radius); padding:var(--pad);
  color:#fff; border:1px solid rgba(255,255,255,.14);
  background:
    radial-gradient(120% 130% at 88% -10%, rgba(255,255,255,.22), transparent 46%),
    radial-gradient(90% 120% at 8% 120%, color-mix(in srgb, var(--accent-to) 70%, transparent), transparent 55%),
    linear-gradient(122deg, var(--ota-navy-900) 0%, var(--accent-from) 56%, var(--accent-to) 112%);
  box-shadow:0 30px 60px -24px var(--accent-glow), 0 10px 28px -16px rgba(10,16,40,.5)}
.hero__grain{position:absolute; inset:0; opacity:.5; pointer-events:none;
  background:radial-gradient(closest-side at 70% 30%, rgba(255,255,255,.12), transparent)}
.hero__grid{position:relative; display:grid; grid-template-columns:minmax(0,1fr) minmax(300px,42%); gap:var(--gap); align-items:stretch}
.hero__eyebrow{display:flex; align-items:center; gap:9px; font-size:13px; color:rgba(255,255,255,.78); font-weight:500}
.hero__eyebrow .dot{width:6px; height:6px; border-radius:50%; background:#7CFFC4; box-shadow:0 0 0 4px rgba(124,255,196,.18)}
.hero__hi{margin:12px 0 2px; font-size:30px; font-weight:700; letter-spacing:-.04em; line-height:1.04}
.hero__ca-lb{margin-top:22px; font-size:13px; color:rgba(255,255,255,.72); display:flex; align-items:center; gap:8px}
.hero__ca{display:flex; align-items:flex-end; gap:14px; margin-top:6px; flex-wrap:wrap}
.hero__ca b{font-family:var(--mono); font-weight:700; font-size:clamp(40px,4.4vw,54px); letter-spacing:-.05em; line-height:.92; font-variant-numeric:tabular-nums; white-space:nowrap}
.hero__sub{display:flex; gap:10px; margin-top:26px; flex-wrap:wrap}
.hero__metric{flex:1; min-width:150px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.16);
  border-radius:16px; padding:14px 16px; transition:.2s; cursor:default}
.hero__metric:hover{background:rgba(255,255,255,.16); transform:translateY(-2px)}
.hero__metric .l{font-size:12px; color:rgba(255,255,255,.74); display:flex; align-items:center; gap:7px}
.hero__metric .v{font-family:var(--mono); font-weight:700; font-size:23px; letter-spacing:-.03em; margin-top:8px; font-variant-numeric:tabular-nums; color:#fff}
.hero__metric .m{font-size:11.5px; color:rgba(255,255,255,.6); margin-top:3px}
.btn{display:inline-flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:13px; cursor:pointer;
  font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; border:1px solid transparent; transition:.18s}
.btn--light{background:#fff; color:#1A2240; box-shadow:0 10px 24px -10px rgba(0,0,0,.4)}
.btn--light:hover{transform:translateY(-2px); box-shadow:0 16px 30px -12px rgba(0,0,0,.5)}
.btn--ghostW{background:rgba(255,255,255,.1); color:#fff; border-color:rgba(255,255,255,.22)}
.btn--ghostW:hover{background:rgba(255,255,255,.18)}
.hero__chart{position:relative; background:linear-gradient(180deg, rgba(7,11,30,.34), rgba(7,11,30,.12)); border:1px solid rgba(255,255,255,.16); border-radius:18px;
  padding:14px 16px 10px; display:flex; flex-direction:column}
.hero__chart .ct{display:flex; align-items:center; justify-content:space-between; font-size:12px; color:rgba(255,255,255,.74)}
.hero__chart .ct b{color:#fff; font-weight:600}
.hero__months{display:flex; justify-content:space-between; font-family:var(--mono); font-size:10px; color:rgba(255,255,255,.55); margin-top:2px}
.ai{position:relative; overflow:hidden; border-radius:var(--radius); border:1px solid var(--card-border);
  background:var(--card-bg); box-shadow:var(--glass-shadow); padding:var(--pad)}
.ai::before{content:""; position:absolute; inset:0; pointer-events:none; opacity:.9;
  background:radial-gradient(60% 120% at 0% 0%, var(--accent-soft), transparent 60%)}
.ai__top{position:relative; display:flex; align-items:center; gap:15px}
.ai__title{display:flex; flex-direction:column; min-width:0}
.ai__title h2{margin:0; font-size:19px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong); display:flex; align-items:center; gap:9px}
.ai__title .tag{font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.06em; padding:3px 8px; border-radius:99px;
  background:var(--accent-soft); color:var(--accent-fg)}
.ai__title p{margin:4px 0 0; font-size:13.5px; color:var(--text-muted)}
.ai__compose{position:relative; display:flex; align-items:center; gap:10px; margin-top:16px; padding:8px 8px 8px 16px;
  border-radius:16px; border:1px solid var(--chip-border); background:var(--chip-bg); transition:.18s}
.ai__compose:focus-within{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.ai__compose input{flex:1; min-width:0; border:none; background:transparent; outline:none; font-family:inherit; font-size:14.5px;
  color:var(--text-body); letter-spacing:-.01em}
.ai__compose input::placeholder{color:var(--text-subtle)}
.ai__send{flex:none; width:44px; height:44px; border-radius:12px; border:none; cursor:pointer; display:grid; place-items:center;
  color:#fff; background:var(--accent-grad); box-shadow:0 10px 22px -8px var(--accent-glow); transition:.18s}
.ai__send:hover{filter:brightness(1.06); transform:translateY(-1px)}
.ai__chips{position:relative; display:flex; gap:9px; margin-top:14px; flex-wrap:wrap}
.chip{display:inline-flex; align-items:center; gap:8px; height:40px; padding:0 14px; border-radius:12px; cursor:pointer;
  font-family:inherit; font-size:13.5px; font-weight:550; letter-spacing:-.01em; transition:.18s;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-body)}
.chip:hover{transform:translateY(-2px); color:var(--text-strong); border-color:var(--accent-soft); box-shadow:0 10px 22px -12px var(--accent-glow)}
.chip svg{color:var(--accent-fg)}
.chip--primary{background:var(--accent-grad); color:#fff; border-color:transparent; box-shadow:0 12px 26px -10px var(--accent-glow)}
.chip--primary svg{color:#fff}
.chip--primary:hover{color:#fff; filter:brightness(1.05)}
.r3{display:grid; grid-template-columns:minmax(0,1.5fr) minmax(0,1fr); gap:var(--gap); align-items:start}
.r3 .lcol{display:flex; flex-direction:column; gap:var(--gap); min-width:0}
.r3 .lcol .sub2{display:grid; grid-template-columns:auto minmax(0,1fr); gap:var(--gap)}
.kpis{display:flex; flex-direction:column; gap:0; padding:6px var(--pad) var(--pad)}
.kpi{display:flex; align-items:center; gap:14px; padding:14px 0; border-bottom:1px solid var(--hairline)}
.kpi:last-child{border-bottom:none}
.kpi__txt{flex:1}
.kpi__l{font-size:12.5px; color:var(--text-muted)}
.kpi__v{font-family:var(--mono); font-weight:700; font-size:21px; letter-spacing:-.03em; color:var(--text-strong); margin-top:2px; white-space:nowrap}
.kpi__m{font-size:11.5px; color:var(--text-subtle); margin-top:2px}
.legend{display:flex; flex-direction:column; gap:11px; flex:1; min-width:0}
.lg{display:flex; align-items:center; gap:10px; font-size:13px}
.lg .sw{width:10px; height:10px; border-radius:3px; flex:none}
.lg .lgl{flex:1; color:var(--text-body)}
.lg .lgv{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:12px}
.tl{padding:6px var(--pad) var(--pad); position:relative}
.tl__line{position:absolute; left:calc(var(--pad) + 19px); top:14px; bottom:18px; width:2px; background:var(--hairline)}
.ev{position:relative; display:flex; gap:14px; padding:11px 0; animation:fadeUp .45s var(--ease) both}
.ev__node{flex:none; width:40px; height:40px; border-radius:13px; display:grid; place-items:center; position:relative; z-index:1;
  font-family:var(--mono); font-weight:600; font-size:13px; color:#fff; box-shadow:0 6px 14px -6px rgba(20,30,70,.4); border:2px solid var(--bg-app)}
.ev__body{flex:1; min-width:0; padding-top:1px}
.ev__top{display:flex; align-items:center; gap:8px}
.ev__title{font-size:13.8px; font-weight:550; color:var(--text-strong); letter-spacing:-.01em; line-height:1.3}
.ev__meta{font-size:12px; color:var(--text-muted); margin-top:3px; display:flex; align-items:center; gap:7px}
.ev__amt{margin-left:auto; font-family:var(--mono); font-weight:600; font-size:13.5px; white-space:nowrap; font-variant-numeric:tabular-nums}
.ev__amt.pos{color:var(--success-fg)}
.bdg{font-size:11px; font-weight:600; padding:3px 9px; border-radius:99px; white-space:nowrap; letter-spacing:-.01em}
.bdg--ok{background:var(--success-subtle); color:var(--success-fg)}
.bdg--info{background:var(--info-subtle); color:var(--info)}
.bdg--warn{background:var(--warning-subtle); color:var(--warning-fg)}
.bdg--ia{background:var(--accent-grad); color:#fff}
@keyframes fadeUp{from{transform:translateY(12px)}to{transform:none}}
.pipe{padding:6px var(--pad) var(--pad)}
.pipe__bar{display:flex; height:10px; border-radius:99px; overflow:hidden; gap:2px; margin-top:10px}
.pipe__seg{transition:flex .4s var(--ease)}
.pipe__legend{display:flex; flex-wrap:wrap; gap:16px; margin-top:14px}
.pipe__item{display:flex; align-items:center; gap:8px; font-size:12.5px; cursor:default}
.pipe__dot{width:9px; height:9px; border-radius:3px; flex:none}
.pipe__count{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums}
.pipe__amt{color:var(--text-muted)}
.acts{display:flex; flex-direction:column; gap:0; padding:6px var(--pad) var(--pad)}
.act{display:flex; align-items:center; gap:14px; padding:13px 0; border-bottom:1px solid var(--hairline); cursor:pointer; transition:.16s}
.act:last-child{border-bottom:none}
.act:hover{transform:translateX(3px)}
.act__ic{flex:none; width:38px; height:38px; border-radius:12px; display:grid; place-items:center}
.act__ic--red{background:var(--danger-subtle); color:var(--danger)}
.act__ic--accent{background:var(--info-subtle); color:var(--info)}
.act__ic--green{background:var(--success-subtle); color:var(--success)}
.act__ic--amber{background:var(--warning-subtle); color:var(--warning)}
.act__txt{flex:1; min-width:0}
.act__l{font-size:13.5px; font-weight:550; color:var(--text-strong); letter-spacing:-.01em}
.act__d{font-size:12px; color:var(--text-muted); margin-top:1px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.tc{padding:6px var(--pad) var(--pad)}
.tc__row{display:flex; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid var(--hairline)}
.tc__row:last-child{border-bottom:none}
.tc__rank{flex:none; width:22px; font-family:var(--mono); font-size:12px; font-weight:600; color:var(--text-subtle); text-align:center}
.tc__name{flex:1; font-size:13.5px; font-weight:550; color:var(--text-strong); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.tc__rev{font-family:var(--mono); font-weight:600; font-size:13px; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap}
.r4{display:grid; grid-template-columns:minmax(0,1.5fr) minmax(0,1fr); gap:var(--gap); align-items:start}
.todo{display:flex; flex-direction:column; gap:14px; padding:10px var(--pad) var(--pad)}
.todo__empty{padding:14px var(--pad) var(--pad); font-size:13px; color:var(--text-muted)}
.todo__g{--todo-c:var(--info)}
.todo__g--danger{--todo-c:var(--danger)}
.todo__g--warning{--todo-c:var(--warning)}
.todo__g--success{--todo-c:var(--success)}
.todo__gh{display:flex; align-items:center; gap:8px; margin-bottom:4px}
.todo__gh .sp{flex:1}
.todo__dot{width:8px; height:8px; border-radius:50%; background:var(--todo-c); flex:none}
.todo__gt{font-size:12.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.01em}
.todo__gc{font-family:var(--mono); font-size:11px; font-weight:600; padding:1px 7px; border-radius:99px; background:var(--chip-bg); color:var(--text-muted)}
.todo__more{border:none; background:none; padding:0; cursor:pointer; font-family:inherit; font-size:12px; font-weight:600; color:var(--accent-fg)}
.todo__more:hover{text-decoration:underline}
.todo__row{width:100%; display:grid; grid-template-columns:auto minmax(0,1fr) auto auto; align-items:center; gap:12px;
  padding:9px 10px; margin:0 -10px; border:none; border-radius:10px; background:none; cursor:pointer; text-align:left; font-family:inherit; transition:background .16s}
.todo__row:hover{background:var(--chip-bg)}
.todo__num{font-family:var(--mono); font-size:12px; font-weight:600; color:var(--text-strong); white-space:nowrap}
.todo__client{font-size:13px; color:var(--text-body); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.todo__detail{font-size:12px; font-weight:550; color:color-mix(in srgb, var(--todo-c) 80%, var(--text-strong)); white-space:nowrap}
.todo__amt{font-family:var(--mono); font-size:12.5px; font-weight:600; color:var(--text-strong); white-space:nowrap; font-variant-numeric:tabular-nums; text-align:right; min-width:84px}
.enc{display:flex; gap:20px; align-items:center; padding:14px var(--pad) var(--pad)}
@media (max-width:1080px){
  .hero__grid{grid-template-columns:minmax(0,1fr)} .r3{grid-template-columns:minmax(0,1fr)} .r3 .lcol .sub2{grid-template-columns:minmax(0,1fr)} .r4{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:640px){
  .canvas{padding:16px 16px 96px}
  .hero__hi{font-size:25px}
  .hero__ca b{font-size:clamp(30px,9vw,40px)}
  .hero__metric{min-width:0; flex-basis:100%}
  .ai__top{align-items:flex-start}
  .ai__chips{gap:8px}
  .chip{height:auto; min-height:40px; padding:8px 12px; white-space:normal; text-align:left}
  .enc{flex-wrap:wrap; justify-content:center}
  .legend{flex-basis:100%}
  .ev__top{flex-wrap:wrap}
  .ev__meta{flex-wrap:wrap; row-gap:3px}
  .todo__row{grid-template-columns:auto minmax(0,1fr) auto; row-gap:2px}
  .todo__detail{grid-column:1 / 3; grid-row:2}
  .todo__amt{grid-row:1 / 3; grid-column:3; min-width:0}
  .pipe__legend{gap:10px 16px}
}
`;

function Hero({ dashboard, monthlyRevenue, go, companyName = "" }) {
  const now = new Date();
  const dayNames = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const monthNames = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const dateStr = `${dayNames[now.getDay()]} ${now.getDate()} ${monthNames[now.getMonth()]}`;
  const eyebrow = companyName ? `${dateStr} · ${companyName}` : dateStr;

  const caCard = dashboard.cards[0];
  const toCashCard = dashboard.cards[1];
  const quotesCard = dashboard.cards[2];

  return (
    <section className="hero">
      <div className="hero__grain" />
      <div className="hero__grid">
        <div>
          <div className="hero__eyebrow"><span className="dot" /> {eyebrow}</div>
          <h1 className="hero__hi">Bonjour {dashboard.userName}</h1>
          <div className="hero__ca-lb">Chiffre d'affaires encaissé</div>
          <div className="hero__ca">
            <b>{caCard?.value || "0 €"}</b>
          </div>
          <div className="hero__sub">
            <div className="hero__metric">
              <div className="l">{Icons.paiements({ size: 15 })} À encaisser</div>
              <div className="v">{toCashCard?.value || "0 €"}</div>
              <div className="m">{toCashCard?.detail || ""}</div>
            </div>
            <div className="hero__metric">
              <div className="l">{Icons.devis({ size: 15 })} Devis en attente</div>
              <div className="v">{quotesCard?.value || "0"}</div>
              <div className="m">{quotesCard?.detail || ""}</div>
            </div>
          </div>
        </div>
        <div className="hero__chart">
          <div className="ct"><span>Revenus · 6 mois</span></div>
          <div style={{ flex: 1, minHeight: 0, marginTop: 6, display: "flex", alignItems: "center" }}>
            <AreaChart
              data={monthlyRevenue.data.length > 0 ? monthlyRevenue.data : [0, 0, 0, 0, 0, 0]}
              height={200} showAxis={false}
              accent="rgba(255,255,255,.98)" accent2="rgba(255,255,255,.85)"
            />
          </div>
          <div className="hero__months">
            {monthlyRevenue.labels.map((m) => <span key={m}>{m}</span>)}
          </div>
        </div>
      </div>
    </section>
  );
}

// Chaque raccourci dit ce qu'il fait vraiment : seul le premier passe par
// Otarie IA (brouillon de devis), les autres ouvrent l'écran concerné.
const AI_ACTIONS = [
  { id: "assistant", label: "Préparer un devis avec Otarie", icon: "sparkText", primary: true },
  { id: "devis-accepted", label: "Facturer un devis accepté", icon: "swap" },
  { id: "factures-late", label: "Factures en retard", icon: "send" },
  { id: "summary", label: "Résumé de l'activité", icon: "rapports" },
];

function AIZone({ dashboard, go, displayCurrency }) {
  const currencyLabel = displayCurrency === "EUR" ? "€" : displayCurrency;
  const [text, setText] = useState("");
  const [showSummary, setShowSummary] = useState(false);

  const handleAction = (id) => {
    if (id === "summary") { setShowSummary(true); return; }
    if (id === "factures-late") { go("factures", null, { tab: "en retard" }); return; }
    if (id === "devis-accepted") { go("facture-new", null, { mode: "convert" }); return; }
    go(id);
  };

  const handleSubmit = () => {
    if (!text.trim()) return;
    // La demande part à l'assistant, qui lance la génération du brouillon.
    go("assistant", null, { prompt: text.trim() });
    setText("");
  };

  return (
    <section className="ai">
      <div className="ai__top">
        <OtarieOrb size={52} state="idle" />
        <div className="ai__title">
          <h2>Otarie IA <span className="tag">COPILOTE</span></h2>
          <p>Posez une question sur vos clients et factures, ou décrivez un devis : Otarie prépare, vous validez.</p>
        </div>
      </div>

      <div className="ai__compose">
        {Icons.sparkText({ size: 18 })}
        <input value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) handleSubmit(); }}
          placeholder={`Ex : 3 jours de design pour Studio Marius à 650 ${currencyLabel}/jour…`} />
        <button className="ai__send" title="Demander à Otarie" aria-label="Demander à Otarie" onClick={handleSubmit}>
          {Icons.send({ size: 19 })}
        </button>
      </div>

      <div className="ai__chips">
        {AI_ACTIONS.map((a) => (
          <button key={a.id} className={"chip" + (a.primary ? " chip--primary" : "")} onClick={() => handleAction(a.id)}>
            {Icons[a.icon]({ size: 16 })} {a.label}
          </button>
        ))}
      </div>

      {showSummary && (
        <div style={{ position: "relative", marginTop: 16, borderRadius: 16, border: "1px solid var(--glass-border)",
          background: "var(--bg-app-2)", overflow: "hidden", animation: "fadeUp .45s var(--ease)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "15px 17px", borderBottom: "1px solid var(--hairline)" }}>
            <OtarieOrb size={30} state="idle" />
            <div style={{ flex: 1 }}>
              <b style={{ display: "block", fontSize: 14.5, fontWeight: 650, color: "var(--text-strong)", letterSpacing: "-.02em" }}>Résumé de l'activité</b>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--mono)" }}>Aujourd'hui</span>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--mono)", fontSize: 10, fontWeight: 600,
              letterSpacing: ".04em", padding: "4px 9px", borderRadius: 99, background: "var(--accent-grad)", color: "#fff" }}>
              {Icons.bolt({ size: 11 })} OTARIE
            </span>
          </div>
          <div style={{ padding: "16px 17px", fontSize: 14, lineHeight: 1.55, color: "var(--text-body)" }}>
            {dashboard.summary.map((line, i) => (
              <p key={i} style={{ margin: "0 0 8px" }}>{line}</p>
            ))}
          </div>
          <div style={{ display: "flex", gap: 9, padding: "13px 17px", borderTop: "1px solid var(--hairline)" }}>
            <button className="chip chip--primary" onClick={() => setShowSummary(false)}>
              {Icons.check({ size: 16 })} C'est noté
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function EncaissementsCard({ dashboard }) {
  const cashedCard = dashboard.cards[0];
  const toCashCard = dashboard.cards[1];
  const lateCard = dashboard.cards[3];

  const cashed = cashedCard?.amount ?? parseAmount(cashedCard?.value);
  const toCash = toCashCard?.amount ?? parseAmount(toCashCard?.value);
  const total = cashed + toCash || 1;
  const pct = Math.round((cashed / total) * 100);

  // Le retard est un nombre de factures (déjà inclus dans « En attente ») :
  // il reste dans la légende, pas dans l'anneau des montants.
  const segs = [
    { label: "Encaissé", value: cashed || 0.001, color: "var(--success)" },
    { label: "En attente", value: toCash || 0.001, color: "var(--accent-from)" },
  ];

  return (
    <div className="card">
      <div className="card__h"><h3>Encaissements</h3></div>
      <div className="enc">
        <Donut segments={segs} centerTop={pct + " %"} centerSub="encaissé" />
        <div className="legend">
          {[
            { label: "Encaissé", value: cashedCard?.value || "0 €", color: "var(--success)" },
            { label: "En attente", value: toCashCard?.value || "0 €", color: "var(--accent-from)" },
            { label: "En retard", value: `${lateCard?.value || "0"} facture${Number(lateCard?.value) !== 1 ? "s" : ""}`, color: "var(--danger)" },
          ].map((s) => (
            <div className="lg" key={s.label}>
              <span className="sw" style={{ background: s.color }} />
              <span className="lgl">{s.label}</span>
              <span className="lgv">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

function KpisCard({ devis, factures, serverKpis, displayCurrency }) {
  const { acceptRate, avgBasket, answeredCount, paidCount } = serverKpis || getKpis(devis, factures);
  return (
    <div className="card">
      <div className="card__h"><h3>Indicateurs</h3></div>
      <div className="kpis">
        <div className="kpi">
          <div className="kpi__txt">
            <div className="kpi__l">Devis acceptés</div>
            <div className="kpi__v">{answeredCount ? `${acceptRate} %` : "—"}</div>
            <div className="kpi__m">{answeredCount ? `sur ${answeredCount} devis envoyé${answeredCount > 1 ? "s" : ""}` : "Aucun devis envoyé"}</div>
          </div>
        </div>
        <div className="kpi">
          <div className="kpi__txt">
            <div className="kpi__l">Panier moyen</div>
            <div className="kpi__v">{paidCount ? money(avgBasket, displayCurrency) : "—"}</div>
            <div className="kpi__m">{paidCount ? `sur ${plural(paidCount, "facture")} payée${paidCount > 1 ? "s" : ""}` : "Aucune facture payée"}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Activity({ movements, go, displayCurrency }) {
  const events = movements.slice(0, 8).map((m) => ({
    id: `${m.kind}-${m.id}`,
    title: `${String(m.kind).toLowerCase() === "devis" ? "Devis" : "Facture"} ${m.number}`,
    client: m.client,
    time: formatListDate(m.date),
    amount: parseAmount(m.amount),
    currency: m.currency || displayCurrency,
    pos: ["payé", "payée", "paye", "paid", "réglée"].includes((m.status || "").toLowerCase()),
    initials: getInitials(m.client),
    color: getEventColor(m.status),
    badge: { kind: getBadgeKind(m.status), label: m.status },
    route: m.route,
    docId: m.id,
  }));

  return (
    <div className="card" style={{ alignSelf: "stretch" }}>
      <div className="card__h">
        <h3>Activité récente</h3><div className="sp" />
        <button className="icBtn" title="Tout voir" onClick={() => go("factures")}>
          {Icons.more({ size: 18 })}
        </button>
      </div>
      <div className="tl">
        <div className="tl__line" />
        {events.length === 0 && (
          <div style={{ padding: "24px 0", color: "var(--text-subtle)", fontSize: 13 }}>Aucun mouvement pour le moment.</div>
        )}
        {events.map((e, i) => (
          <div className="ev" key={e.id} style={{ animationDelay: (i * 0.05) + "s" }}>
            <div className="ev__node" style={{ background: e.color }}>{e.initials}</div>
            <div className="ev__body">
              <div className="ev__top">
                <button style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
                  onClick={() => go(e.route, e.docId)}>
                  <span className="ev__title">{e.title}</span>
                </button>
                {e.amount > 0 && (
                  <span className={"ev__amt" + (e.pos ? " pos" : "")}>
                    {e.pos ? "+" : ""}{money(e.amount, e.currency)}
                  </span>
                )}
              </div>
              <div className="ev__meta">
                <span>{e.client}</span><span>·</span><span>{e.time}</span>
                {e.badge && <span className={"bdg bdg--" + e.badge.kind}>{e.badge.label}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PipelineCard({ pipeline, refused = 0, displayCurrency }) {
  const count = pipeline.reduce((s, p) => s + p.count, 0);
  const total = count || 1;
  return (
    <div className="card">
      <div className="card__h">
        <h3>Pipeline devis</h3><div className="sp" />
        <div className="sub">{count} en cours{refused ? ` · ${refused} refusé${refused > 1 ? "s" : ""}` : ""}</div>
      </div>
      <div className="pipe">
        <div className="pipe__bar">
          {pipeline.map((p) => (
            <div key={p.key} className="pipe__seg" style={{ flex: p.count / total, background: p.color, minWidth: p.count ? 4 : 0 }} />
          ))}
        </div>
        <div className="pipe__legend">
          {pipeline.map((p) => (
            <div key={p.key} className="pipe__item">
              <span className="pipe__dot" style={{ background: p.color }} />
              <span className="pipe__count">{p.count}</span>
              <span style={{ color: "var(--text-body)" }}>{p.label}</span>
              <span className="pipe__amt">({money(p.amount, displayCurrency)})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const plural2 = (n, one, many) => `${n} ${n > 1 ? many : one}`;
// Trois lignes par groupe : le reste est un clic plus loin (« Voir les N »).
const TODO_ROWS = 3;

// « À faire » : ce qui appelle une action aujourd'hui, calculé par le serveur
// sur tout le compte (mêmes définitions que les filtres de liste).
function TodoCard({ todo, go }) {
  const groups = [
    {
      key: "overdue",
      title: "Factures en retard",
      tone: "danger",
      count: todo.overdueCount,
      items: todo.overdue.slice(0, TODO_ROWS).map((f) => ({
        id: f.id, number: f.number, client: f.client, amount: money(f.amountCts / 100, f.currency),
        detail: f.daysLate ? `En retard de ${plural2(f.daysLate, "jour", "jours")}` : "Échue",
        onOpen: () => go("facture-edit", f.id),
      })),
      more: () => go("factures", null, { tab: "en retard" }),
    },
    {
      key: "expiring",
      title: "Devis qui expirent",
      tone: "warning",
      count: todo.expiringCount,
      items: todo.expiring.slice(0, TODO_ROWS).map((d) => ({
        id: d.id, number: d.number, client: d.client, amount: money(d.amountCts / 100, d.currency),
        detail: d.daysLeft < 0 ? `Expiré depuis ${plural2(-d.daysLeft, "jour", "jours")}` : d.daysLeft === 0 ? "Expire aujourd'hui" : `Expire dans ${plural2(d.daysLeft, "jour", "jours")}`,
        onOpen: () => go("devis-edit", d.id),
      })),
      more: () => go("devis", null, { tab: "envoyé" }),
    },
    {
      key: "toInvoice",
      title: "Devis acceptés à facturer",
      tone: "success",
      count: todo.toInvoiceCount,
      items: todo.toInvoice.slice(0, TODO_ROWS).map((d) => ({
        id: d.id, number: d.number, client: d.client, amount: money(d.amountCts / 100, d.currency),
        detail: "Créer la facture",
        onOpen: () => go("facture-new", null, { fromDevis: d.id }),
      })),
      more: () => go("devis", null, { tab: "accepté" }),
    },
  ].filter((g) => g.count > 0);

  return (
    <div className="card">
      <div className="card__h"><h3>À faire</h3></div>
      {groups.length === 0 ? (
        <div className="todo__empty">Rien à relancer ni à facturer. Tout est à jour.</div>
      ) : (
        <div className="todo">
          {groups.map((g) => (
            <div key={g.key} className={`todo__g todo__g--${g.tone}`}>
              <div className="todo__gh">
                <span className="todo__dot" />
                <span className="todo__gt">{g.title}</span>
                <span className="todo__gc">{g.count}</span>
                <span className="sp" />
                {g.count > g.items.length && (
                  <button type="button" className="todo__more" onClick={g.more}>Voir les {g.count}</button>
                )}
              </div>
              {g.items.map((it) => (
                <button type="button" key={it.id} className="todo__row" onClick={it.onOpen}>
                  <span className="todo__num">{it.number}</span>
                  <span className="todo__client">{it.client}</span>
                  <span className="todo__detail">{it.detail}</span>
                  <span className="todo__amt">{it.amount}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionsCard({ actions }) {
  const TONE_ICONS = { red: Icons.send, accent: Icons.devis, green: Icons.swap, amber: Icons.parametres };
  if (!actions.length) return null;
  return (
    <div className="card">
      <div className="card__h"><h3>À faire</h3></div>
      <div className="acts">
        {actions.map((a, i) => {
          const ic = TONE_ICONS[a.tone] || Icons.devis;
          return (
            <div key={i} className="act" onClick={a.onClick}>
              <div className={`act__ic act__ic--${a.tone}`}>{ic({ size: 18 })}</div>
              <div className="act__txt">
                <div className="act__l">{a.label}</div>
                <div className="act__d">{a.detail}</div>
              </div>
              <ChevronRight size={16} style={{ color: "var(--text-subtle)", flexShrink: 0 }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopClientsCard({ topClients, go, displayCurrency }) {
  if (!topClients.length) return null;
  return (
    <div className="card">
      <div className="card__h"><h3>Top clients</h3><div className="sp" /><div className="sub">par CA encaissé</div></div>
      <div className="tc">
        {topClients.map((c, i) => (
          <div key={i} className="tc__row">
            <span className="tc__rank">{i + 1}</span>
            <span className="tc__name">{c.name}</span>
            <span className="tc__rev">{money(c.revenue, displayCurrency)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardView({ go, clients, devis, factures, summary = null, summaryError = null, summaryLoading = false, onRetrySummary, user = {}, onUpdateFactureStatus, toast }) {
  const displayCurrency = user?.defaultCurrency || "EUR";
  const dashboard = summary ? dashboardFromSummary(summary, user, go) : getDashboardStats({ clients, devis, factures, user, go });
  const monthlyRevenue = summary ? monthlyRevenueFromSummary(summary) : getMonthlyRevenue(factures);

  if (typeof document !== "undefined" && !document.getElementById("panels-css")) {
    const s = document.createElement("style"); s.id = "panels-css"; s.textContent = PANELS_CSS; document.head.appendChild(s);
  }

  return (
    <div className="canvas">
      <div className="stack">
        {summaryError && (
          <SummaryErrorBanner
            message="Les indicateurs n'ont pas pu être actualisés. Les chiffres affichés peuvent être légèrement décalés."
            retrying={Boolean(summaryLoading)}
            onRetry={onRetrySummary}
          />
        )}
        <Hero dashboard={dashboard} monthlyRevenue={monthlyRevenue} go={go} companyName={user.company || ""} />
        <AIZone dashboard={dashboard} go={go} displayCurrency={displayCurrency} />
        <div className="r4">
          {dashboard.todo ? <TodoCard todo={dashboard.todo} go={go} /> : <ActionsCard actions={dashboard.actions} />}
          <PipelineCard
            pipeline={dashboard.pipeline.filter((p) => p.key !== "refusé")}
            refused={dashboard.refused ?? dashboard.pipeline.find((p) => p.key === "refusé")?.count ?? 0}
            displayCurrency={displayCurrency}
          />
        </div>
        <div className="r3">
          <div className="lcol">
            <div className="sub2">
              <EncaissementsCard dashboard={dashboard} />
              <KpisCard devis={devis} factures={factures} serverKpis={dashboard.kpis} displayCurrency={displayCurrency} />
            </div>
          </div>
          <Activity movements={dashboard.movements} go={go} displayCurrency={displayCurrency} />
        </div>
        <TopClientsCard topClients={dashboard.topClients} go={go} displayCurrency={displayCurrency} />
      </div>
    </div>
  );
}


export function Dashboard(props) {
  // Si le résumé serveur a échoué au chargement initial, on n'affiche pas un
  // tableau de bord vide ou partiel qui ferait croire à 0 € encaissé.
  if (!props.summary && props.summaryError) {
    return (
      <ResourceErrorState
        title="Impossible de charger le tableau de bord"
        description="Les indicateurs du tableau de bord ne répondent pas pour le moment. Vos autres espaces restent accessibles."
        detail={props.summaryError}
        retrying={Boolean(props.summaryLoading)}
        onRetry={props.onRetrySummary}
      />
    );
  }
  if (!props.summary && props.summaryLoading) {
    return <AppLoader />;
  }
  return <FinancialCurrencyView {...props} View={DashboardView} />;
}
