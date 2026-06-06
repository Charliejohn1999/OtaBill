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
import { Badge, Button, Card, ProgressBar, StatCard as DesignStatCard } from "../design-system";
import { InvoiceQuickActions } from "../components/InvoiceQuickActions";
import { getDashboardStats, getStoredDashboardUser } from "../utils/dashboardStats";

const CARD_ICONS = {
  cashed: Banknote,
  to_cash: HandCoins,
  quotes: FileText,
  late: AlertCircle,
};

const TONE_VARIANT = {
  green: "success",
  accent: "brand",
  amber: "warning",
  red: "danger",
};

const STATUS_VARIANT = {
  brouillon: "neutral",
  envoyé: "info",
  envoyée: "info",
  accepté: "success",
  refusé: "danger",
  payé: "success",
  payée: "success",
  impayé: "warning",
  retard: "danger",
  "en retard": "danger",
};

function statusVariant(status) {
  return STATUS_VARIANT[status] || "neutral";
}

function DashboardStatCard({ stat }) {
  const Icon = CARD_ICONS[stat.key] || Sparkles;
  const variant = TONE_VARIANT[stat.tone] || "brand";

  return (
    <DesignStatCard
      label={stat.label}
      value={stat.value}
      sub={stat.detail}
      trend="flat"
      icon={<Icon />}
      className={`otb-dashboard-stat otb-dashboard-stat--${variant}`}
    />
  );
}

function SectionTitle({ title, subtitle, icon }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="text-[15px] font-semibold" style={{ color: "var(--text-strong)", letterSpacing: "var(--ls-h3)" }}>{title}</div>
        {subtitle && <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{subtitle}</div>}
      </div>
      {icon && <span style={{ color: "var(--text-subtle)" }}>{icon}</span>}
    </div>
  );
}

function ActionRow({ action }) {
  const variant = TONE_VARIANT[action.tone] || "brand";

  return (
    <button
      onClick={action.onClick}
      className="w-full flex items-center gap-3 py-3 text-left transition-colors"
      style={{ borderTop: "1px solid var(--divider)", color: "var(--text-body)" }}
    >
      <span className={`otb-dashboard-action-icon otb-dashboard-action-icon--${variant}`}>
        <ArrowRight size={16} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate" style={{ color: "var(--text-strong)" }}>{action.label}</span>
        <span className="block text-xs truncate" style={{ color: "var(--text-muted)" }}>{action.detail}</span>
      </span>
    </button>
  );
}

function EmptyActions() {
  return (
    <div className="flex items-center gap-3 py-5">
      <span className="otb-dashboard-action-icon otb-dashboard-action-icon--success">
        <CheckCircle2 size={18} />
      </span>
      <div>
        <div className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>Rien d'urgent</div>
        <div className="text-xs" style={{ color: "var(--text-muted)" }}>Le bureau est rangé pour aujourd'hui.</div>
      </div>
    </div>
  );
}

function MovementRow({ movement, go, clients, onUpdateFactureStatus, toast }) {
  return (
    <div className="px-5 py-4" style={{ borderTop: "1px solid var(--divider)" }}>
      <div className="w-full grid items-center gap-3 text-left text-sm" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
        <button onClick={() => go(movement.route, movement.id)} className="min-w-0 text-left">
          <span className="flex items-center gap-2 min-w-0">
            <span className="otb-id text-[13px] font-semibold truncate" style={{ color: "var(--brand-fg)" }}>{movement.number}</span>
            <Badge variant="outline" size="sm">{movement.kind}</Badge>
          </span>
          <span className="mt-1 grid gap-1 sm:flex sm:items-center sm:gap-2 min-w-0 text-xs" style={{ color: "var(--text-muted)" }}>
            <span className="truncate">{movement.client}</span>
            <span className="hidden sm:inline" style={{ color: "var(--text-subtle)" }}>·</span>
            <span>{movement.date}</span>
          </span>
        </button>
        <span className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
          <span className="otb-money font-semibold" style={{ color: "var(--text-strong)" }}>{movement.amount}</span>
          <Badge variant={statusVariant(movement.status)} dot>{movement.status}</Badge>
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
    <div className="otb-ds-scope p-5 md:p-8 max-w-[1180px] mx-auto w-full pb-24">
      <style>{`
        .otb-dashboard-stat--success .otb-stat__icon{ background:var(--success-subtle); color:var(--success-fg); }
        .otb-dashboard-stat--warning .otb-stat__icon{ background:var(--warning-subtle); color:var(--warning-fg); }
        .otb-dashboard-stat--danger .otb-stat__icon{ background:var(--danger-subtle); color:var(--danger-fg); }
        .otb-dashboard-action-icon{ width:36px; height:36px; border-radius:var(--radius-md); display:grid; place-items:center; flex:none; background:var(--brand-subtle); color:var(--brand-fg); }
        .otb-dashboard-action-icon--success{ background:var(--success-subtle); color:var(--success-fg); }
        .otb-dashboard-action-icon--warning{ background:var(--warning-subtle); color:var(--warning-fg); }
        .otb-dashboard-action-icon--danger{ background:var(--danger-subtle); color:var(--danger-fg); }
      `}</style>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <Badge variant="brand" icon={<Sparkles size={12} />}>Tableau de bord du jour</Badge>
          <h1 className="mt-3 text-2xl md:text-3xl font-semibold" style={{ color: "var(--text-strong)", letterSpacing: "var(--ls-h1)" }}>
            Salut {dashboard.userName}
          </h1>
          <p className="mt-1 text-sm md:text-base" style={{ color: "var(--text-muted)" }}>Voilà où en est ton business aujourd'hui.</p>
          <p className="mt-3 text-sm font-medium" style={{ color: "var(--text-body)" }}>{dashboard.motivation}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" iconLeft={<FileText />} onClick={() => go("devis-new")}>Nouveau devis</Button>
          <Button iconLeft={<ReceiptText />} onClick={() => go("facture-new")}>Nouvelle facture</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {dashboard.cards.map((stat) => <DashboardStatCard key={stat.key} stat={stat} />)}
      </div>

      <div className="mt-4 grid lg:grid-cols-[0.95fr_1.35fr] gap-4">
        <div className="flex flex-col gap-4">
          <Card>
            <SectionTitle title="À faire" subtitle="Les petites actions qui font rentrer l'argent." icon={<Send size={18} />} />
            <div className="mt-2">
              {dashboard.actions.length > 0
                ? dashboard.actions.map((action) => <ActionRow key={`${action.label}-${action.detail}`} action={action} />)
                : <EmptyActions />}
            </div>
          </Card>

          <Card>
            <SectionTitle title="Petit résumé" />
            <div className="mt-3 flex flex-col gap-2">
              {dashboard.summary.map((line) => (
                <p key={line} className="text-sm leading-6" style={{ color: "var(--text-muted)" }}>{line}</p>
              ))}
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-2" style={{ color: "var(--text-subtle)" }}>
                <span>Déjà encaissé</span>
                <span className="otb-money">{dashboard.paidRatio}%</span>
              </div>
              <ProgressBar value={dashboard.paidRatio} tone="success" size="md" />
            </div>
          </Card>
        </div>

        <Card padding="none">
          <div className="px-5 py-4 flex items-center justify-between gap-3">
            <SectionTitle title="Derniers mouvements" subtitle="Devis et factures, sans grand cirque." />
            <Button variant="ghost" size="sm" iconRight={<ArrowRight />} onClick={() => go("factures")}>Tout voir</Button>
          </div>
          <div>
            {dashboard.movements.length > 0
              ? dashboard.movements.map((movement) => <MovementRow key={`${movement.kind}-${movement.id}`} movement={movement} go={go} clients={clients} onUpdateFactureStatus={onUpdateFactureStatus} toast={toast} />)
              : <div className="px-5 py-10 text-sm text-center" style={{ color: "var(--text-subtle)" }}>Aucun mouvement pour le moment.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
