import React, { useState, useEffect, useCallback } from "react";
import { Icons } from "./Icons";
import { SearchPanel } from "./SearchPanel";
import { OPEN_SEARCH_EVENT } from "./Sidebar";

const TOPBAR_CSS = `
.topbar{flex:none; height:64px; display:flex; align-items:center; gap:8px; padding:0 32px}
.topbar__date{margin:0; font-size:15px; font-weight:500; color:var(--text-strong)}
.topbar h1{margin:0; font-size:22px; font-weight:700; letter-spacing:-.035em; color:var(--text-strong); white-space:nowrap}
.tb-sp{flex:1}
.tbBtn{width:36px; height:36px; flex:none; display:grid; place-items:center; border:none; background:transparent;
  color:var(--text-muted); border-radius:9px; cursor:pointer}
.tbBtn:hover{color:var(--text-strong); background:var(--chip-bg)}
.tbCta{flex:none; height:36px; margin-left:6px; padding:0 8px 0 12px; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer;
  border-radius:9px; background:var(--brand); color:#fff; font-family:inherit; font-weight:600; font-size:13.5px}
.tbCta:hover{background:var(--brand-hover)}
.tbCta .kbd{background:rgba(255,255,255,.2); color:#fff}
.tbBtn--search, .tbBtn--ia{display:none}
@media (max-width:767px){
  .topbar{padding:0 16px}
  .tbBtn--search, .tbBtn--ia{display:grid}
  .tbCta .kbd{display:none}
  .tbCta{padding:0 12px}
}
@media (max-width:480px){
  .topbar h1{font-size:19px; overflow:hidden; text-overflow:ellipsis; max-width:42vw}
  .tbCta span{display:none}
  .tbCta{width:36px; padding:0; justify-content:center}
}
`;

const isTyping = (target) => {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable);
};

// `cta` : action principale de la page courante ({ label, view }), ou null
// quand la page porte déjà son propre bouton (listes, fiche client, réglages).
// Elle répond aussi à la touche C, hors saisie.
export function Topbar({ title, quiet = false, dark, setDark, go, cta = null }) {
  const [searchOpen, setSearchOpen] = useState(false);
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
        return;
      }
      if (cta && !searchOpen && e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        go(cta.view);
      }
    };
    const onOpen = () => setSearchOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, [cta, go, searchOpen]);

  return (
    <>
      <header className="topbar">
        {quiet ? <p className="topbar__date">{title}</p> : <h1>{title}</h1>}
        <div className="tb-sp" />
        <button className="tbBtn tbBtn--search" onClick={() => setSearchOpen(true)} title="Rechercher" aria-label="Rechercher">
          {Icons.search({ size: 18 })}
        </button>
        <button className="tbBtn tbBtn--ia" onClick={() => go("assistant")} title="Otarie IA" aria-label="Ouvrir Otarie IA">
          {Icons.ia({ size: 18 })}
        </button>
        <button className="tbBtn" onClick={() => setDark(!dark)} title={dark ? "Mode clair" : "Mode sombre"} aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}>
          {dark ? Icons.sun({ size: 18 }) : Icons.moon({ size: 18 })}
        </button>
        {cta && (
          <button className="tbCta" onClick={() => go(cta.view)} title={cta.label} aria-label={cta.label}>
            {Icons.plus({ size: 16 })} <span>{cta.label}</span> <kbd className="kbd">C</kbd>
          </button>
        )}
      </header>
      {searchOpen && <SearchPanel go={go} onClose={closeSearch} />}
    </>
  );
}
