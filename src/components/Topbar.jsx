import React, { useState, useEffect, useCallback } from "react";
import { Search, Moon, Sun } from "lucide-react";
import { SearchPanel } from "./SearchPanel";

export function Topbar({ title, sub, dark, setDark, go }) {
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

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
      <header className="otb-topbar">
        <div className="otb-topbar__titles">
          <h1 className="otb-topbar__title">{title}</h1>
          {sub && <p className="otb-topbar__sub">{sub}</p>}
        </div>
        <button className="otb-topbar__search" onClick={openSearch}>
          <Search size={15} className="otb-topbar__search-icon" />
          <span className="otb-topbar__search-placeholder">Rechercher…</span>
          <kbd className="otb-topbar__kbd">⌘K</kbd>
        </button>
        <button
          className="otb-topbar__icon-btn"
          onClick={() => setDark(!dark)}
          aria-label={dark ? "Mode clair" : "Mode sombre"}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      {searchOpen && <SearchPanel go={go} onClose={closeSearch} />}
    </>
  );
}
