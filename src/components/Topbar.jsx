import React, { useState, useEffect, useCallback } from "react";
import { Icons } from "./Icons";
import { SearchPanel } from "./SearchPanel";

const TOPBAR_CSS = `
.topbar{flex:none; height:66px; display:flex; align-items:center; gap:14px; padding:0 30px; position:relative; z-index:2;
  border-bottom:1px solid var(--hairline); background:var(--glass-bg);
  -webkit-backdrop-filter:blur(var(--glass-blur)); backdrop-filter:blur(var(--glass-blur))}
.topbar .crumb{font-family:var(--mono); font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--text-subtle)}
.topbar h1{margin:2px 0 0; font-size:18px; font-weight:650; letter-spacing:-.03em; color:var(--text-strong)}
.tb-sp{flex:1}
.tbBtn{width:40px; height:40px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:12px; cursor:pointer; transition:.16s; position:relative}
.tbBtn:hover{color:var(--text-strong); transform:translateY(-1px); border-color:var(--accent-soft)}
.tbBtn .ndot{position:absolute; top:9px; right:9px; width:7px; height:7px; border-radius:50%; background:var(--danger); border:2px solid var(--glass-bg)}
.tbCta{height:40px; padding:0 16px; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer; border-radius:12px;
  background:var(--accent-grad); color:#fff; font-family:inherit; font-weight:600; font-size:13.5px; letter-spacing:-.01em;
  box-shadow:0 10px 24px -10px var(--accent-glow); transition:.16s}
.tbCta:hover{filter:brightness(1.05); transform:translateY(-1px)}
.tbBtn--ia{display:none}

@media (max-width:767px){
  .tbBtn--rail{display:none}
  .tbBtn--ia{display:grid}
}
@media (max-width:860px){
  .topbar{padding:0 16px; gap:8px}
  .tbCta span{display:none}
  .tbCta{width:40px; padding:0; gap:0}
}
@media (max-width:480px){
  .topbar .crumb{display:none}
  .topbar h1{font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:38vw}
}
`;

export function Topbar({ title, sub, dark, setDark, go, rail, onExpandRail }) {
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    if (document.getElementById("topbar-css")) return;
    const s = document.createElement("style"); s.id = "topbar-css"; s.textContent = TOPBAR_CSS; document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header className="topbar">
        {rail && (
          <button className="tbBtn tbBtn--rail" onClick={onExpandRail} title="Déployer la barre laterale">
            {Icons.collapse({ size: 18 })}
          </button>
        )}
        <div>
          {sub && <div className="crumb">{sub}</div>}
          <h1>{title}</h1>
        </div>
        <div className="tb-sp" />
        <button className="tbBtn" onClick={openSearch} title="Rechercher (⌘K)" aria-label="Rechercher (⌘K)">
          {Icons.search({ size: 18 })}
        </button>
        <button className="tbBtn tbBtn--ia" onClick={() => go("assistant")} title="Otarie IA" aria-label="Ouvrir Otarie IA">
          {Icons.ia({ size: 18 })}
        </button>
        <button className="tbBtn" onClick={() => setDark(!dark)} title={dark ? "Mode clair" : "Mode sombre"} aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}>
          {dark ? Icons.sun({ size: 18 }) : Icons.moon({ size: 18 })}
        </button>
        <button className="tbBtn" title="Notifications" aria-label="Notifications">
          {Icons.bell({ size: 18 })}
          <span className="ndot" />
        </button>
        <button className="tbCta" onClick={() => go("devis-new")} title="Nouveau devis" aria-label="Nouveau devis">
          {Icons.plus({ size: 17 })} <span>Nouveau devis</span>
        </button>
      </header>
      {searchOpen && <SearchPanel go={go} onClose={closeSearch} />}
    </>
  );
}
