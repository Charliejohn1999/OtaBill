import React, { useEffect } from "react";
import { Icons } from "./Icons";
import { BRAND_ASSETS, BrandWordmark } from "./BrandMark";

export const NAV = [
  { id: "dashboard", label: "À traiter", icon: "dashboard" },
  { id: "devis", label: "Devis", icon: "devis" },
  { id: "factures", label: "Factures", icon: "factures" },
  { id: "clients", label: "Clients", icon: "clients" },
  { id: "suivi", label: "Suivi financier", icon: "rapports" },
  { id: "settings", label: "Réglages", icon: "parametres" },
];

const MAIN_NAV = NAV.filter((item) => item.id !== "settings");

const SIDEBAR_CSS = `
.sb{flex:none; display:flex; flex-direction:column; width:252px; padding:20px 14px 14px; background:var(--side-bg); overflow:hidden}
.sb__brand{display:flex; align-items:flex-end; gap:8px; padding:0 10px; color:var(--text-strong)}
.sb__brand img{width:30px; height:30px; display:block}
.sb__brand svg{margin-bottom:3px}
.sb__search{display:flex; align-items:center; gap:9px; width:100%; height:38px; margin:22px 0 12px; padding:0 9px 0 12px;
  border:1px solid var(--hairline); border-radius:11px; background:var(--bg-app); color:var(--text-muted);
  font-family:inherit; font-size:14px; cursor:pointer; text-align:left}
.sb__search:hover{border-color:var(--border-strong)}
.sb__search span{flex:1}
.kbd{display:inline-flex; align-items:center; justify-content:center; min-width:20px; height:20px; padding:0 5px; border-radius:5px;
  background:var(--kbd-bg); color:var(--text-muted); font-family:var(--font); font-size:11px; font-weight:500; line-height:1}
.sb__nav{display:grid; gap:2px}
.item{display:flex; align-items:center; gap:12px; width:100%; height:40px; padding:0 12px; border:none; border-radius:11px;
  background:transparent; color:var(--text-body); font-family:inherit; font-size:14.5px; font-weight:500; text-align:left;
  white-space:nowrap; cursor:pointer}
.item:hover{color:var(--text-strong); background:var(--chip-bg)}
.item__ic{flex:none; display:grid; place-items:center; width:20px; height:20px}
.item__lb{flex:1; overflow:hidden; text-overflow:ellipsis}
.item__n{display:inline-grid; place-items:center; min-width:22px; height:22px; padding:0 6px; border-radius:11px;
  background:var(--pill-gray-bg); color:var(--pill-gray-fg); font-size:12px; font-weight:600; font-variant-numeric:tabular-nums}
.item__n--ball{background:var(--ball); color:#0E1F3D}
.item.on{background:var(--chip-bg); color:var(--text-strong); font-weight:600}
.item__sq{flex:none; width:12px; height:12px; margin:0 4px; border-radius:4px; background:var(--ball)}
.item__sq--late{background:var(--danger)}
.item__sq--ok{background:var(--success)}
.sb__sec{margin:20px 0 8px; padding:18px 12px 0; border-top:1px solid var(--hairline); font-size:13.5px; font-weight:500; color:var(--text-strong)}
.sb__foot{margin-top:auto; display:grid; gap:2px}
.usr{display:flex; align-items:center; gap:11px; margin-top:10px; padding:9px 8px 9px 10px; border:1px solid var(--hairline); border-radius:14px; background:var(--bg-app)}
.usr__av{flex:none; display:grid; place-items:center; width:34px; height:34px; border-radius:50%;
  background:var(--text-strong); color:var(--bg-app); font-size:12.5px; font-weight:600}
.usr__meta{flex:1; min-width:0}
.usr__nm{font-size:14px; font-weight:500; color:var(--text-strong); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.25}
.usr__org{font-size:12px; color:var(--text-subtle); white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.usr__out{flex:none; display:grid; place-items:center; width:30px; height:30px; border:none; border-radius:8px;
  background:transparent; color:var(--text-subtle); cursor:pointer}
.usr__out:hover{background:var(--danger-subtle); color:var(--danger)}
@media (max-width:767px){ .sb{display:none} }
`;

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export function normalizeRoute(view) {
  if (!view) return "dashboard";
  const base = view.split("-")[0];
  const map = {
    dashboard: "dashboard", suivi: "suivi",
    clients: "clients", client: "clients",
    devis: "devis", factures: "factures", facture: "factures",
    settings: "settings", apparence: "settings",
    assistant: "assistant",
    admin: "admin",
  };
  return map[base] || map[view] || base;
}

export const OPEN_SEARCH_EVENT = "otabill:open-search";

// `counts` : compteurs du résumé serveur ({ todo, overdue, toInvoice, sent }),
// absents tant que le résumé n'est pas chargé.
export function Sidebar({ view, go, user, onLogout, counts = null }) {
  const active = normalizeRoute(view);

  useEffect(() => {
    if (document.getElementById("sb-css")) return;
    const s = document.createElement("style"); s.id = "sb-css"; s.textContent = SIDEBAR_CSS; document.head.appendChild(s);
  }, []);

  const views = [
    { key: "overdue", label: "Factures en retard", tone: "late", count: counts?.overdue, open: () => go("factures", null, { tab: "en retard" }) },
    { key: "toInvoice", label: "Devis à facturer", tone: "ok", count: counts?.toInvoice, open: () => go("devis", null, { tab: "accepté" }) },
    { key: "sent", label: "Devis en attente", tone: "wait", count: counts?.sent, open: () => go("devis", null, { tab: "envoyé" }) },
  ];

  const Item = ({ id, label, icon, count }) => (
    <button type="button" className={"item" + (active === id ? " on" : "")} onClick={() => go(id)} title={label} aria-current={active === id ? "page" : undefined}>
      <span className="item__ic">{Icons[icon]({ size: 19 })}</span>
      <span className="item__lb">{label}</span>
      {count > 0 && <span className="item__n item__n--ball">{count}</span>}
    </button>
  );

  return (
    <aside className="sb">
      <div className="sb__brand">
        <img src={BRAND_ASSETS.symbol} alt="" />
        <BrandWordmark height={18} />
      </div>

      <button type="button" className="sb__search" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
        {Icons.search({ size: 16 })}
        <span>Rechercher</span>
        <kbd className="kbd">Ctrl K</kbd>
      </button>

      <nav className="sb__nav" aria-label="Navigation principale">
        {MAIN_NAV.map((it) => <Item key={it.id} {...it} count={it.id === "dashboard" ? counts?.todo : 0} />)}
      </nav>

      <div className="sb__sec">Vues rapides</div>
      <nav className="sb__nav" aria-label="Vues rapides">
        {views.map((v) => (
          <button type="button" key={v.key} className="item" onClick={v.open}>
            <span className={`item__sq item__sq--${v.tone}`} />
            <span className="item__lb">{v.label}</span>
            {v.count > 0 && <span className="item__n">{v.count}</span>}
          </button>
        ))}
      </nav>

      <div className="sb__foot">
        <Item id="assistant" label="Otarie IA" icon="ia" />
        <Item id="settings" label="Réglages" icon="parametres" />
        {user?.role === "ADMIN" && <Item id="admin" label="Administration" icon="admin" />}
        <div className="usr">
          <div className="usr__av">{getInitials(user?.name)}</div>
          <div className="usr__meta">
            <div className="usr__nm">{user?.name || "Utilisateur"}</div>
            {user?.company && <div className="usr__org">{user.company}</div>}
          </div>
          <button type="button" className="usr__out" title="Se déconnecter" aria-label="Se déconnecter" onClick={onLogout}>
            {Icons.logout({ size: 17 })}
          </button>
        </div>
      </div>
    </aside>
  );
}
