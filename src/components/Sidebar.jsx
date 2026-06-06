import React from "react";
import {
  LayoutDashboard, Users, FileText, ReceiptText, Settings, Sparkles, LogOut, Blocks
} from "lucide-react";
import { Avatar, Badge, IconButton } from "../design-system";

export const NAV = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "services", label: "Prestations", icon: Blocks },
  { id: "devis", label: "Devis", icon: FileText },
  { id: "factures", label: "Factures", icon: ReceiptText },
  { id: "settings", label: "Paramètres", icon: Settings },
  { id: "assistant", label: "Assistant IA", icon: Sparkles, badge: "IA" },
];

export function Sidebar({ view, go, user, onLogout }) {
  const root = view.split("-")[0] === "devis" ? "devis" : view.split("-")[0] === "facture" ? "factures" : view;
  const norm = { client: "clients", clients: "clients", facture: "factures", factures: "factures", devis: "devis", dashboard: "dashboard", services: "services", settings: "settings", assistant: "assistant" };
  const active = norm[view.split("-")[0]] || norm[view] || root;

  return (
    <aside
      className="otb-ds-scope hidden md:flex flex-col w-[248px] shrink-0 h-full px-3 py-4"
      style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }}
    >
      <style>{`
        .otb-sidebar-brand-mark{ width:36px; height:36px; border-radius:var(--radius-lg); display:grid; place-items:center; color:var(--on-brand); background:var(--brand); box-shadow:var(--shadow-xs); }
        .otb-sidebar-nav-item{ display:flex; align-items:center; gap:12px; width:100%; padding:9px 10px; border-radius:var(--radius-md); font-size:var(--fs-body); font-weight:var(--fw-medium); color:var(--text-muted); transition:var(--transition-colors); }
        .otb-sidebar-nav-item:hover{ background:var(--surface-hover); color:var(--text-strong); }
        .otb-sidebar-nav-item[aria-current="page"]{ background:var(--brand-subtle); color:var(--brand-fg); }
        .otb-sidebar-nav-item svg{ width:18px; height:18px; }
      `}</style>

      <div className="flex items-center gap-2.5 px-2.5 pb-5">
        <div className="otb-sidebar-brand-mark">
          <ReceiptText size={18} />
        </div>
        <div className="leading-tight">
          <div style={{ fontFamily: "var(--font-sans)", fontWeight: "var(--fw-bold)", color: "var(--text-strong)" }}>Ota<span style={{ color: "var(--brand)" }}>Bill</span></div>
          <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>Devis & factures</div>
        </div>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {NAV.map((n) => {
          const on = active === n.id;
          return (
            <button key={n.id} onClick={() => go(n.id)} className="otb-sidebar-nav-item" aria-current={on ? "page" : undefined}>
              <n.icon />
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge && <Badge variant="ai" size="sm">{n.badge}</Badge>}
            </button>
          );
        })}
      </nav>

      <div
        className="px-2.5 py-3 rounded-xl flex items-center gap-2.5"
        style={{ background: "var(--surface-sunken)", border: "1px solid var(--border)" }}
      >
        <Avatar name={user?.name || user?.initials || "Utilisateur"} size="sm" />
        <div className="leading-tight flex-1 min-w-0">
          <div className="text-[13px] font-medium truncate" style={{ color: "var(--text-strong)" }}>{user?.name || "Utilisateur"}</div>
          <div className="text-[11px] truncate" style={{ color: "var(--text-subtle)" }}>{user?.company || ""}</div>
        </div>
        <IconButton onClick={onLogout} title="Déconnexion" aria-label="Déconnexion" size="sm">
          <LogOut />
        </IconButton>
      </div>
    </aside>
  );
}
