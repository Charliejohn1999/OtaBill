import React from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  FileText,
  HandCoins,
  ReceiptText,
  Send,
  Sparkles,
} from "lucide-react";
import { Badge, Btn, Card } from "../components/primitives";
import { InvoiceQuickActions } from "../components/InvoiceQuickActions";
import { getDashboardStats, getStoredDashboardUser } from "../utils/dashboardStats";

const CARD_ICONS = {
  cashed: Banknote,
  to_cash: HandCoins,
  quotes: FileText,
  late: AlertCircle,
};

const TONE_STYLE = {
  green: ["--green", "--green-soft"],
  accent: ["--accent", "--accent-soft"],
  amber: ["--amber", "--amber-soft"],
  red: ["--red", "--red-soft"],
};

function toneVars(tone) {
  return TONE_STYLE[tone] || TONE_STYLE.accent;
}

function StatCard({ stat }) {
  const Icon = CARD_ICONS[stat.key] || Sparkles;
  const [color, bg] = toneVars(stat.tone);

  return (
    <Card className="min-h-[152px] flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="grid place-items-center w-11 h-11 rounded-2xl" style={{ background: `var(${bg})`, color: `var(${color})` }}>
          <Icon size={21} />
        </div>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(${color})` }} />
      </div>
      <div>
        <div className="text-[13px] font-medium" style={{ color: "var(--muted)" }}>{stat.label}</div>
        <div className="mt-1 text-2xl md:text-3xl font-semibold tracking-tight" style={{ fontFamily: "var(--display)", color: "var(--text)", fontFeatureSettings: '"tnum"' }}>
          {stat.value}
        </div>
        <div className="mt-1 text-xs" style={{ color: "var(--faint)" }}>{stat.detail}</div>
      </div>
    </Card>
  );
}

function ActionRow({ action }) {
  const [color, bg] = toneVars(action.tone);

  return (
    <button onClick={action.onClick} className="w-full flex items-center gap-3 py-3 text-left" style={{ borderTop: "1px solid var(--border2)" }}>
      <span className="grid place-items-center w-9 h-9 rounded-xl shrink-0" style={{ background: `var(${bg})`, color: `var(${color})` }}>
        <ArrowRight size={16} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate" style={{ color: "var(--text)" }}>{action.label}</span>
        <span className="block text-xs truncate" style={{ color: "var(--muted)" }}>{action.detail}</span>
      </span>
    </button>
  );
}

function EmptyActions() {
  return (
    <div className="flex items-center gap-3 py-5">
      <span className="grid place-items-center w-10 h-10 rounded-xl" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
        <CheckCircle2 size={18} />
      </span>
      <div>
        <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>Rien d'urgent</div>
        <div className="text-xs" style={{ color: "var(--muted)" }}>Le bureau est rangé pour aujourd'hui.</div>
      </div>
    </div>
  );
}

function MovementRow({ movement, go, clients, onUpdateFactureStatus, toast }) {
  return (
    <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border2)" }}>
      <div className="w-full grid items-center gap-3 text-left text-sm" style={{ gridTemplateColumns: "1fr auto" }}>
        <button onClick={() => go(movement.route, movement.id)} className="min-w-0 text-left">
          <span className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[13px] font-semibold truncate" style={{ color: "var(--accent-text)" }}>{movement.number}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full shrink-0" style={{ background: "var(--surface2)", color: "var(--muted)" }}>{movement.kind}</span>
          </span>
          <span className="mt-1 grid gap-1 sm:flex sm:items-center sm:gap-2 min-w-0 text-xs" style={{ color: "var(--muted)" }}>
            <span className="truncate">{movement.client}</span>
            <span className="hidden sm:inline" style={{ color: "var(--faint)" }}>·</span>
            <span>{movement.date}</span>
          </span>
        </button>
        <span className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
          <span className="font-mono font-semibold" style={{ color: "var(--text)" }}>{movement.amount}</span>
          <Badge kind={movement.status}>{movement.status}</Badge>
        </span>
      </div>
      {movement.invoice && (
        <div className="mt-3 flex justify-end">
          <InvoiceQuickActions invoice={movement.invoice} clients={clients} onUpdateStatus={onUpdateFactureStatus} toast={toast} compact />
        </div>
      )}
    </div>
  );
}

export function Dashboard({ go, clients, devis, factures, onUpdateFactureStatus, toast }) {
  const dashboard = getDashboardStats({ clients, devis, factures, user: getStoredDashboardUser(), go });

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full pb-24">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-3" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
            <Sparkles size={14} /> Tableau de bord du jour
          </div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
            Salut {dashboard.userName} 👋
          </h1>
          <p className="mt-1 text-sm md:text-base" style={{ color: "var(--muted)" }}>Voilà où en est ton business aujourd'hui.</p>
          <p className="mt-3 text-sm font-medium" style={{ color: "var(--text)" }}>{dashboard.motivation}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" icon={FileText} onClick={() => go("devis-new")}>Nouveau devis</Btn>
          <Btn icon={ReceiptText} onClick={() => go("facture-new")}>Nouvelle facture</Btn>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {dashboard.cards.map((stat) => <StatCard key={stat.key} stat={stat} />)}
      </div>

      <div className="mt-4 grid lg:grid-cols-[0.95fr_1.35fr] gap-4">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>À faire</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>Les petites actions qui font rentrer l'argent.</div>
              </div>
              <Send size={18} style={{ color: "var(--faint)" }} />
            </div>
            <div className="mt-2">
              {dashboard.actions.length > 0
                ? dashboard.actions.map((action) => <ActionRow key={`${action.label}-${action.detail}`} action={action} />)
                : <EmptyActions />}
            </div>
          </Card>

          <Card>
            <div className="text-sm font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Petit résumé</div>
            <div className="mt-3 flex flex-col gap-2">
              {dashboard.summary.map((line) => (
                <p key={line} className="text-sm leading-6" style={{ color: "var(--muted)" }}>{line}</p>
              ))}
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: "var(--faint)" }}>
                <span>Déjà encaissé</span>
                <span>{dashboard.paidRatio}%</span>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--surface2)" }}>
                <div className="h-full rounded-full" style={{ width: `${dashboard.paidRatio}%`, background: "var(--green)" }} />
              </div>
            </div>
          </Card>
        </div>

        <Card pad={false} className="overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Derniers mouvements</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>Devis et factures, sans grand cirque.</div>
            </div>
            <button onClick={() => go("factures")} className="text-xs font-semibold" style={{ color: "var(--accent-text)" }}>Tout voir</button>
          </div>
          <div>
            {dashboard.movements.length > 0
              ? dashboard.movements.map((movement) => <MovementRow key={`${movement.kind}-${movement.id}`} movement={movement} go={go} clients={clients} onUpdateFactureStatus={onUpdateFactureStatus} toast={toast} />)
              : <div className="px-5 py-10 text-sm text-center" style={{ color: "var(--faint)" }}>Aucun mouvement pour le moment.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
