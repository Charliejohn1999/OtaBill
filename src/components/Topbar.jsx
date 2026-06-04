import React from "react";
import { Search, Bell, Moon, Sun } from "lucide-react";
import { IconBtn } from "./primitives";

export function Topbar({ title, sub, dark, setDark }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 px-5 md:px-8 h-16 shrink-0"
      style={{ background: "color-mix(in srgb, var(--bg) 80%, transparent)", borderBottom: "1px solid var(--border)", backdropFilter: "blur(10px)" }}>
      <div className="flex-1 min-w-0">
        <h1 className="text-[17px] font-semibold truncate" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{title}</h1>
        {sub && <div className="text-xs truncate" style={{ color: "var(--faint)" }}>{sub}</div>}
      </div>
      <div className="hidden sm:flex items-center gap-2 px-3 h-9 rounded-xl w-56" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <Search size={15} style={{ color: "var(--faint)" }} />
        <input placeholder="Rechercher…" className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
        <kbd className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--surface2)", color: "var(--faint)" }}>⌘K</kbd>
      </div>
      <IconBtn icon={Bell} />
      <IconBtn icon={dark ? Sun : Moon} onClick={() => setDark(!dark)} />
    </header>
  );
}
