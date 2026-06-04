import React from "react";
import {
  LayoutDashboard, Users, LayoutTemplate, FileText, ReceiptText, Sparkles, LogOut
} from "lucide-react";

export const NAV = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "templates", label: "Modèles", icon: LayoutTemplate },
  { id: "devis", label: "Devis", icon: FileText },
  { id: "factures", label: "Factures", icon: ReceiptText },
  { id: "assistant", label: "Assistant IA", icon: Sparkles, badge: "IA" },
];

export function Sidebar({ view, go, user, onLogout }) {
  const root = view.split("-")[0] === "devis" ? "devis" : view.split("-")[0] === "facture" ? "factures" : view;
  const norm = { client: "clients", clients: "clients", template: "templates", templates: "templates", facture: "factures", factures: "factures", devis: "devis", dashboard: "dashboard", assistant: "assistant" };
  const active = norm[view.split("-")[0]] || norm[view] || root;
  return (
    <aside className="hidden md:flex flex-col w-[244px] shrink-0 h-full px-3 py-4"
      style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }}>
      <div className="flex items-center gap-2.5 px-2.5 pb-5">
        <div className="grid place-items-center w-9 h-9 rounded-xl" style={{ background: "var(--accent)" }}>
          <ReceiptText size={18} color="#fff" />
        </div>
        <div className="leading-tight">
          <div style={{ fontFamily: "var(--display)", fontWeight: 700, color: "var(--text)" }}>Otarie<span style={{ color: "var(--accent)" }}>Bill</span></div>
          <div className="text-[11px]" style={{ color: "var(--faint)" }}>Devis & factures IA</div>
        </div>
      </div>
      <nav className="flex flex-col gap-1 flex-1">
        {NAV.map((n) => {
          const on = active === n.id;
          return (
            <button key={n.id} onClick={() => go(n.id)}
              className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-colors"
              style={{ color: on ? "var(--accent-text)" : "var(--muted)", background: on ? "var(--accent-soft)" : "transparent" }}>
              <n.icon size={18} />
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "var(--accent)", color: "#fff" }}>{n.badge}</span>}
            </button>
          );
        })}
      </nav>
      <div className="px-2.5 py-3 rounded-xl flex items-center gap-2.5" style={{ background: "var(--surface2)" }}>
        <div className="grid place-items-center w-8 h-8 rounded-full text-xs font-bold" style={{ background: "var(--accent)", color: "#fff" }}>{user?.initials || "CS"}</div>
        <div className="leading-tight flex-1 min-w-0">
          <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{user?.name || "Charles Sarfati"}</div>
          <div className="text-[11px] truncate" style={{ color: "var(--faint)" }}>{user?.company || "Otarie Studio · EI"}</div>
        </div>
        <button onClick={onLogout} title="Déconnexion">
          <LogOut size={15} style={{ color: "var(--faint)" }} />
        </button>
      </div>
    </aside>
  );
}
