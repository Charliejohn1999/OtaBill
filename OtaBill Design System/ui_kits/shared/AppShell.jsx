/* OtaBill UI kits — shared application shell (sidebar + top bar).
   Loaded as a Babel script; exports to window for the kit screens to use. */

const SHELL_CSS_ID = "otb-shell-css";
const SHELL_CSS = `
.otb-shell{ display:grid; grid-template-columns:var(--sidebar-w) 1fr; height:100vh; width:100vw;
  overflow:hidden; background:var(--bg-app); color:var(--text-body); font-family:var(--font-sans); }
.otb-side{ display:flex; flex-direction:column; background:var(--surface); border-right:1px solid var(--border); min-height:0; }
.otb-side__brand{ display:flex; align-items:center; gap:8px; height:var(--topbar-h); padding:0 18px; border-bottom:1px solid var(--divider); }
.otb-side__brand img{ height:26px; }
.otb-side__nav{ flex:1; overflow-y:auto; padding:14px 12px; display:flex; flex-direction:column; gap:2px; }
.otb-side__sec{ font:var(--fw-semibold) var(--fs-overline)/1 var(--font-sans); letter-spacing:var(--ls-overline);
  text-transform:uppercase; color:var(--text-subtle); padding:14px 10px 6px; }
.otb-nav{ display:flex; align-items:center; gap:10px; height:36px; padding:0 10px; border-radius:var(--radius-md);
  color:var(--text-muted); cursor:pointer; border:none; background:transparent; width:100%; text-align:left;
  font-size:var(--fs-body); font-weight:var(--fw-medium); transition:var(--transition-colors); }
.otb-nav svg{ width:18px; height:18px; flex:none; }
.otb-nav > span:not(.otb-nav__count){ white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; }
.otb-nav:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-nav[aria-current="true"]{ background:var(--brand-subtle); color:var(--brand-fg); }
.otb-nav__count{ margin-left:auto; font-family:var(--font-mono); font-size:11px; color:var(--text-subtle);
  background:var(--gray-100); padding:1px 7px; border-radius:var(--radius-pill); }
.otb-nav[aria-current="true"] .otb-nav__count{ background:var(--brand-subtle-2); color:var(--brand-fg); }
.otb-nav--ai{ position:relative; }
.otb-nav--ai[aria-current="true"]{ background:var(--ai-grad-soft); color:var(--ai-fg); }

.otb-side__user{ display:flex; align-items:center; gap:10px; padding:12px; margin:8px; border-radius:var(--radius-lg);
  border:1px solid var(--border); background:var(--surface); }
.otb-side__user .nm{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-side__user .sb{ font-size:var(--fs-caption); color:var(--text-muted); }

.otb-main{ display:flex; flex-direction:column; min-width:0; min-height:0; }
.otb-top{ height:var(--topbar-h); flex:none; display:flex; align-items:center; gap:16px; padding:0 28px;
  background:color-mix(in srgb, var(--surface) 80%, transparent); backdrop-filter:blur(8px);
  border-bottom:1px solid var(--border); }
.otb-top__title{ font-size:var(--fs-h2); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.015em; }
.otb-top__spacer{ flex:1; }
.otb-search{ display:flex; align-items:center; gap:8px; height:34px; padding:0 12px; min-width:220px;
  background:var(--surface-sunken); border:1px solid var(--border); border-radius:var(--radius-md); color:var(--text-subtle); }
.otb-search svg{ width:15px; height:15px; }
.otb-search input{ border:none; background:transparent; outline:none; font-size:var(--fs-body-sm); color:var(--text-body); width:100%; }
.otb-content{ flex:1; overflow-y:auto; padding:26px 32px 60px; }
.otb-content__inner{ max-width:var(--container-max); margin:0 auto; }
`;

function injectShellCss(){
  if (typeof document === "undefined" || document.getElementById(SHELL_CSS_ID)) return;
  const s = document.createElement("style"); s.id = SHELL_CSS_ID; s.textContent = SHELL_CSS; document.head.appendChild(s);
}
const Icon = (n) => <i data-lucide={n}></i>;
function refreshIcons(){ setTimeout(() => window.lucide && window.lucide.createIcons(), 10); }

function Sidebar({ items, active, onNavigate }){
  const { Avatar } = window.OtaBillDesignSystem_6d1178;
  return (
    <aside className="otb-side">
      <div className="otb-side__brand">
        <img src="../../assets/logo/otabill-lockup.svg" alt="OtaBill" />
      </div>
      <nav className="otb-side__nav">
        {items.map((it, i) => it.section
          ? <div key={"s"+i} className="otb-side__sec">{it.section}</div>
          : (
            <button key={it.id} className={"otb-nav" + (it.ai ? " otb-nav--ai" : "")}
              aria-current={active === it.id} onClick={() => onNavigate && onNavigate(it.id)}>
              {it.ai ? <OtarieOrbInline /> : Icon(it.icon)}
              <span>{it.label}</span>
              {it.count != null && <span className="otb-nav__count">{it.count}</span>}
            </button>
          )
        )}
      </nav>
      <div className="otb-side__user">
        <Avatar name="Camille Roux" status="online" size="sm" />
        <div style={{flex:1, minWidth:0}}>
          <div className="nm">Camille Roux</div>
          <div className="sb">Freelance · Pro plan</div>
        </div>
        {Icon("chevrons-up-down")}
      </div>
    </aside>
  );
}

function OtarieOrbInline(){
  const { OtarieOrb } = window.OtaBillDesignSystem_6d1178;
  return <OtarieOrb size={18} glow={false} state="idle" />;
}

function TopBar({ title, actions, onAskOtarie }){
  const { Button } = window.OtaBillDesignSystem_6d1178;
  return (
    <header className="otb-top">
      <div className="otb-top__title">{title}</div>
      <div className="otb-top__spacer" />
      <div className="otb-search">
        {Icon("search")}<input placeholder="Search or jump to…" />
      </div>
      {actions}
      <Button variant="ai" iconLeft={<OtarieOrbInline />} onClick={onAskOtarie}>Ask Otarie</Button>
    </header>
  );
}

function AppShell({ items, active, onNavigate, title, topActions, onAskOtarie, children }){
  injectShellCss();
  React.useEffect(refreshIcons);
  return (
    <div className="otb-shell">
      <Sidebar items={items} active={active} onNavigate={onNavigate} />
      <div className="otb-main">
        <TopBar title={title} actions={topActions} onAskOtarie={onAskOtarie} />
        <div className="otb-content"><div className="otb-content__inner">{children}</div></div>
      </div>
    </div>
  );
}

const OTABILL_NAV = [
  { section: "Workspace" },
  { id: "dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { id: "quotes", label: "Quotes", icon: "file-text", count: 8 },
  { id: "invoices", label: "Invoices", icon: "receipt", count: 23 },
  { id: "clients", label: "Clients", icon: "users", count: 46 },
  { id: "payments", label: "Payments", icon: "credit-card" },
  { section: "Intelligence" },
  { id: "otarie", label: "Otarie IA", icon: "sparkles", ai: true },
  { section: "Account" },
  { id: "settings", label: "Settings", icon: "settings" },
];

Object.assign(window, { AppShell, Sidebar, TopBar, OtarieOrbInline, Icon, refreshIcons, OTABILL_NAV });
