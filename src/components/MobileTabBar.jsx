import React, { useEffect } from "react";
import { Icons } from "./Icons";
import { NAV, normalizeRoute } from "./Sidebar";

const TABBAR_CSS = `
.mtb{display:none}
@media (max-width:767px){
  .mtb{
    display:flex; position:fixed; left:0; right:0; bottom:0; z-index:30;
    justify-content:space-around; align-items:stretch;
    padding:6px 4px calc(6px + env(safe-area-inset-bottom)) 4px;
    background:var(--bg-app); border-top:1px solid var(--hairline)
  }
  /* Fenêtre ouverte : la barre s'efface. Elle est posée hors de la pile de
     l'application, donc devant le pied de la fenêtre : sur un téléphone elle
     recouvrait « Enregistrer » et un appui changeait de page. */
  body:has(.otb-dialog-overlay) .mtb{display:none}
}
.mtb__item{flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px;
  padding:6px 2px; border:none; background:transparent; cursor:pointer; border-radius:9px;
  color:var(--text-subtle); font-family:inherit; font-size:10.5px; font-weight:500; letter-spacing:-.01em;
  transition:color .16s, background .16s var(--ease)}
.mtb__item.on{color:var(--text-strong); font-weight:600}
.mtb__ic{display:grid; place-items:center}
`;

export function MobileTabBar({ view, go }) {
  const active = normalizeRoute(view);

  useEffect(() => {
    if (document.getElementById("mtb-css")) return;
    const s = document.createElement("style"); s.id = "mtb-css"; s.textContent = TABBAR_CSS; document.head.appendChild(s);
  }, []);

  return (
    <nav className="mtb" aria-label="Navigation principale">
      {NAV.map(n => {
        const on = active === n.id;
        return (
          <button
            key={n.id}
            className={"mtb__item" + (on ? " on" : "")}
            onClick={() => go(n.id)}
            aria-current={on ? "page" : undefined}
          >
            <span className="mtb__ic">{Icons[n.icon]({ size: 20 })}</span>
            {n.id === "dashboard" ? "À traiter" : n.label.split(" ")[0]}
          </button>
        );
      })}
    </nav>
  );
}
