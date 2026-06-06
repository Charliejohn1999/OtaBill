import React from "react";
import { Search, Moon, Sun } from "lucide-react";

export function Topbar({ title, sub, dark, setDark }) {
  return (
    <header className="otb-topbar">
      <div className="otb-topbar__titles">
        <h1 className="otb-topbar__title">{title}</h1>
        {sub && <p className="otb-topbar__sub">{sub}</p>}
      </div>
      <div className="otb-topbar__search">
        <Search size={15} className="otb-topbar__search-icon" />
        <input placeholder="Rechercher…" className="otb-topbar__search-input" />
        <kbd className="otb-topbar__kbd">⌘K</kbd>
      </div>
      <button
        className="otb-topbar__icon-btn"
        onClick={() => setDark(!dark)}
        aria-label={dark ? "Mode clair" : "Mode sombre"}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </header>
  );
}
