import React from "react";
import { FileText, ReceiptText, TrendingUp, AlertCircle, Sparkles } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, CartesianGrid, Cell } from "recharts";
import { Badge, Btn, Card } from "../components/primitives";
import { EUR } from "../utils";
import { CHART } from "../data/mock";

function Stat({ label, value, icon: Ico, trend, tint, sub }) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div className="grid place-items-center w-10 h-10 rounded-xl" style={{ background: `var(${tint}-soft)`, color: `var(${tint})` }}>
          <Ico size={19} />
        </div>
        {trend && <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--green)" }}><TrendingUp size={13} />{trend}</span>}
      </div>
      <div className="mt-4 text-2xl font-semibold tracking-tight" style={{ fontFamily: "var(--display)", color: "var(--text)", fontFeatureSettings: '"tnum"' }}>{value}</div>
      <div className="text-[13px] mt-0.5" style={{ color: "var(--muted)" }}>{label}</div>
      {sub && <div className="text-xs mt-1" style={{ color: "var(--faint)" }}>{sub}</div>}
    </Card>
  );
}

export function Dashboard({ go, t, clients, devis, factures, templates }) {
  const totalCA = factures.filter(f => f.status === "payé").reduce((s, f) => s + f.amount, 0);
  const unpaid = factures.filter(f => f.status === "impayé");
  const unpaidTotal = unpaid.reduce((s, f) => s + f.amount, 0);
  const clientName = (id) => clients.find(c => c.id === id)?.name || "—";

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <div className="text-sm" style={{ color: "var(--faint)" }}>Bonjour Charles 👋</div>
          <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Voici l'activité de votre espace</div>
        </div>
        <div className="flex gap-2">
          <Btn variant="ghost" icon={FileText} onClick={() => go("devis-new")}>Nouveau devis</Btn>
          <Btn icon={Sparkles} onClick={() => go("assistant")}>Demander à l'IA</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Devis émis" value={devis.length} icon={FileText} tint="--accent" sub={`${devis.filter(d => d.status === "accepté").length} acceptés`} />
        <Stat label="Factures émises" value={factures.length} icon={ReceiptText} tint="--green" sub={`${factures.filter(f => f.status === "payé").length} payées`} />
        <Stat label="Chiffre d'affaires" value={EUR(totalCA)} icon={TrendingUp} tint="--accent" />
        <Stat label="Factures impayées" value={unpaid.length} icon={AlertCircle} tint="--amber" sub={unpaidTotal > 0 ? `${EUR(unpaidTotal)} en attente` : "Tout est réglé"} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-1">
            <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Chiffre d'affaires mensuel</div>
            <span className="text-xs" style={{ color: "var(--faint)" }}>6 derniers mois</span>
          </div>
          <div className="text-2xl font-semibold mb-3" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{EUR(CHART.reduce((s, c) => s + c.v, 0))}</div>
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CHART} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={t["--border"]} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fill: t["--faint"], fontSize: 12 }} />
                <Tooltip cursor={{ fill: t["--surface2"] }} contentStyle={{ background: t["--surface"], border: `1px solid ${t["--border"]}`, borderRadius: 12, fontSize: 12, color: t["--text"] }} formatter={(v) => [EUR(v), "CA"]} />
                <Bar dataKey="v" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  {CHART.map((e, i) => <Cell key={i} fill={i === CHART.length - 1 ? t["--accent"] : t["--accent-soft"]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Derniers documents</div>
            <button onClick={() => go("devis")} className="text-xs font-medium" style={{ color: "var(--accent-text)" }}>Tout voir</button>
          </div>
          <div className="flex flex-col">
            {[...devis.slice(0, 3).map(d => ({ ...d, kind: "Devis", displayName: clientName(d.clientId) })), ...factures.slice(0, 2).map(f => ({ ...f, kind: "Facture", displayName: clientName(f.clientId) }))].map((d, i) => (
              <button key={i} onClick={() => go(d.kind === "Devis" ? "devis-edit" : "facture-edit", d.id)}
                className="flex items-center gap-3 py-2.5 text-left"
                style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                <div className="grid place-items-center w-8 h-8 rounded-lg shrink-0" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                  {d.kind === "Devis" ? <FileText size={15} /> : <ReceiptText size={15} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{d.displayName}</div>
                  <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{d.id}</div>
                </div>
                <Badge kind={d.status}>{d.status}</Badge>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
