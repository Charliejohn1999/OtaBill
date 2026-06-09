/* OtaBill Refonte — premium glass sidebar. Exports Sidebar to window. */
const { useEffect: _sbEffect } = React;

const NAV_GROUPS = [
  { group: "Pilotage", items: [
    { id: "dash", label: "Tableau de bord", icon: "dashboard" },
    { id: "clients", label: "Clients", icon: "clients" },
  ]},
  { group: "Facturation", items: [
    { id: "devis", label: "Devis", icon: "devis", count: 3 },
    { id: "factures", label: "Factures", icon: "factures", count: 12 },
    { id: "paiements", label: "Paiements", icon: "paiements" },
  ]},
  { group: "Espace", items: [
    { id: "rapports", label: "Rapports", icon: "rapports" },
    { id: "parametres", label: "Réglages", icon: "parametres" },
  ]},
];

const SIDEBAR_CSS = `
.sb{flex:none; display:flex; flex-direction:column; position:relative; z-index:3;
  width:266px; transition:width .36s var(--ease);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  border-right:1px solid var(--glass-border); overflow:hidden}
.sb.is-rail{width:80px}

.sb__top{display:flex; align-items:center; gap:11px; padding:18px 16px 14px}
.sb__brand{display:flex; align-items:center; gap:11px; min-width:0; flex:1}
.sb__mark{flex:none; border-radius:13px; transition:transform .4s var(--spring);
  box-shadow:0 8px 20px -8px rgba(46,107,255,.5)}
.sb__mark:hover{transform:rotate(-7deg) scale(1.06)}
.sb__wm{min-width:0; overflow:hidden; white-space:nowrap}
.sb__name{font-weight:700; font-size:17px; letter-spacing:-.04em; color:var(--text-strong); line-height:1.05}
.sb__name b{background:var(--accent-grad); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent}
.sb__sub{font-size:11px; color:var(--text-subtle); font-weight:450; margin-top:2px; letter-spacing:0}
.sb__burger{flex:none; width:32px; height:32px; display:grid; place-items:center; border:none; cursor:pointer;
  background:transparent; color:var(--text-muted); border-radius:9px; transition:.16s}
.sb__burger:hover{background:var(--chip-bg); color:var(--text-strong)}

.sb__search{margin:2px 14px 14px; position:relative; display:flex; align-items:center}
.sb__search svg{position:absolute; left:12px; color:var(--text-subtle); pointer-events:none}
.sb__search input{width:100%; height:40px; border-radius:12px; border:1px solid var(--chip-border);
  background:var(--chip-bg); padding:0 40px 0 38px; font-family:inherit; font-size:13.5px; color:var(--text-body);
  outline:none; transition:.18s; letter-spacing:-.01em}
.sb__search input::placeholder{color:var(--text-subtle)}
.sb__search input:focus{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.sb__kbd{position:absolute; right:10px; font-family:var(--mono); font-size:10.5px; color:var(--text-subtle);
  background:var(--chip-bg); border:1px solid var(--chip-border); border-radius:6px; padding:2px 6px; line-height:1.3}

.sb__nav{flex:1; overflow-y:auto; overflow-x:hidden; padding:2px 12px 8px}
.sb__grp{font-family:var(--mono); font-size:10px; font-weight:500; letter-spacing:.14em; text-transform:uppercase;
  color:var(--text-subtle); padding:14px 10px 7px; white-space:nowrap; overflow:hidden}
.item{position:relative; display:flex; align-items:center; gap:12px; height:var(--ih); padding:0 12px; margin-bottom:3px;
  border-radius:13px; cursor:pointer; color:var(--text-muted); background:transparent; border:none; width:100%;
  font-family:inherit; font-size:14px; font-weight:500; letter-spacing:-.01em; text-align:left; white-space:nowrap;
  transition:color .2s, background .26s var(--ease), box-shadow .26s var(--ease)}
.item:hover{color:var(--text-strong); background:var(--chip-bg)}
.item__ic{flex:none; display:grid; place-items:center; width:24px; height:24px; transition:transform .3s var(--spring)}
.item:hover .item__ic{transform:translateX(1px) scale(1.1)}
.item__lb{flex:1; overflow:hidden; text-overflow:ellipsis}
.item.on{color:#fff; font-weight:600; background:var(--accent-grad);
  box-shadow:0 12px 26px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,.22)}
.item.on .item__ic{filter:drop-shadow(0 1px 2px rgba(0,0,0,.22))}
.cnt{flex:none; min-width:21px; height:21px; padding:0 6px; border-radius:99px; display:grid; place-items:center;
  font-size:11px; font-weight:600; font-family:var(--mono); background:var(--chip-bg); color:var(--text-muted);
  border:1px solid var(--chip-border); transition:.2s}
.item.on .cnt{background:rgba(255,255,255,.24); color:#fff; border-color:transparent}

.sb__ia{margin:8px 14px 4px; position:relative}
.iaBtn{position:relative; display:flex; align-items:center; gap:12px; width:100%; height:var(--ih); padding:0 12px;
  border-radius:14px; cursor:pointer; border:1px solid transparent; overflow:hidden;
  background:linear-gradient(135deg, var(--accent-soft), transparent 80%);
  box-shadow:inset 0 0 0 1px var(--accent-soft);
  font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; color:var(--accent-fg); transition:.22s}
.iaBtn:hover{transform:translateY(-1px); box-shadow:0 12px 26px -10px var(--accent-glow), inset 0 0 0 1px var(--accent-soft)}
.iaBtn.on{color:#fff; background:var(--accent-grad); box-shadow:0 14px 30px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,.22)}
.iaBtn__lb{flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:flex; flex-direction:column; line-height:1.1}
.iaBtn__lb small{font-size:10.5px; font-weight:500; opacity:.72; letter-spacing:0; margin-top:2px}
.iaBtn__shine{position:absolute; inset:0; background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.4) 50%,transparent 65%);
  transform:translateX(-130%)}
.iaBtn:hover .iaBtn__shine{animation:iaShine 1s var(--ease)}
@keyframes iaShine{to{transform:translateX(130%)}}

.sb__foot{flex:none; padding:10px 12px 14px; border-top:1px solid var(--hairline)}
.usr{display:flex; align-items:center; gap:11px; padding:8px; border-radius:14px; cursor:pointer; transition:.16s; border:1px solid transparent}
.usr:hover{background:var(--chip-bg); border-color:var(--chip-border)}
.usr__av{flex:none; position:relative; width:38px; height:38px; border-radius:12px; display:grid; place-items:center;
  font-weight:700; font-size:14px; color:#fff; letter-spacing:-.02em; background:var(--accent-grad); box-shadow:0 6px 16px -6px var(--accent-glow)}
.usr__dot{position:absolute; right:-2px; bottom:-2px; width:11px; height:11px; border-radius:50%; background:var(--success); border:2.5px solid var(--bg-app)}
.usr__meta{flex:1; min-width:0; overflow:hidden}
.usr__nm{font-weight:600; font-size:13.5px; color:var(--text-strong); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2}
.usr__org{font-size:11.5px; color:var(--text-subtle); white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.usr__out{flex:none; width:32px; height:32px; display:grid; place-items:center; border:none; cursor:pointer; background:transparent;
  color:var(--text-subtle); border-radius:9px; transition:.16s}
.usr__out:hover{background:var(--danger-subtle); color:var(--danger)}

.sb.is-rail .sb__wm, .sb.is-rail .sb__sub, .sb.is-rail .sb__grp, .sb.is-rail .item__lb, .sb.is-rail .cnt,
.sb.is-rail .iaBtn__lb, .sb.is-rail .usr__meta, .sb.is-rail .usr__out, .sb.is-rail .sb__kbd{opacity:0; pointer-events:none; width:0; flex:0}
.sb.is-rail .sb__top{justify-content:center}
.sb.is-rail .item, .sb.is-rail .iaBtn, .sb.is-rail .usr{justify-content:center; padding:0}
.sb.is-rail .sb__search input{padding:0; color:transparent}
.sb.is-rail .sb__search svg{left:50%; transform:translateX(-50%)}
`;

function Sidebar({ active, onNav, rail, onToggleRail }) {
  _sbEffect(() => {
    if (document.getElementById("sb-css")) return;
    const s = document.createElement("style"); s.id = "sb-css"; s.textContent = SIDEBAR_CSS; document.head.appendChild(s);
  }, []);

  return (
    <aside className={"sb" + (rail ? " is-rail" : "")}>
      <div className="sb__top">
        <div className="sb__brand">
          <div className="sb__mark"><OtaMark size={40} /></div>
          <div className="sb__wm">
            <div className="sb__name">Ota<b>Bill</b></div>
            <div className="sb__sub">Devis &amp; factures · IA</div>
          </div>
        </div>
        {!rail && <button className="sb__burger" onClick={onToggleRail} title="Réduire">{Icons.collapse({ size: 19 })}</button>}
      </div>

      <div className="sb__search">
        {Icons.search({ size: 17 })}
        {!rail && <input placeholder="Rechercher…" />}
        {!rail && <span className="sb__kbd">⌘K</span>}
      </div>

      <nav className="sb__nav">
        {NAV_GROUPS.map((g) => (
          <div key={g.group}>
            <div className="sb__grp">{g.group}</div>
            {g.items.map((it) => (
              <button key={it.id} className={"item" + (active === it.id ? " on" : "")} onClick={() => onNav(it.id)} title={it.label}>
                <span className="item__ic">{Icons[it.icon]({ size: 20 })}</span>
                <span className="item__lb">{it.label}</span>
                {it.count != null && <span className="cnt">{it.count}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="sb__ia">
        <button className={"iaBtn" + (active === "ia" ? " on" : "")} onClick={() => onNav("ia")} title="Assistant Otarie IA">
          <span className="iaBtn__shine" />
          <OtarieOrb size={26} state={active === "ia" ? "generating" : "idle"} />
          <span className="iaBtn__lb">Otarie IA{!rail && <small>Votre copilote</small>}</span>
        </button>
      </div>

      <div className="sb__foot">
        <div className="usr">
          <div className="usr__av">CD<span className="usr__dot" /></div>
          <div className="usr__meta">
            <div className="usr__nm">Charlie Dubois</div>
            <div className="usr__org">Atelier Dubois</div>
          </div>
          <button className="usr__out" title="Se déconnecter">{Icons.logout({ size: 18 })}</button>
        </div>
      </div>
    </aside>
  );
}

Object.assign(window, { Sidebar, NAV_GROUPS });
