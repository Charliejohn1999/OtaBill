import React from "react";
import { Search, Bell, Moon, Sun } from "lucide-react";
import { IconButton } from "../design-system";

export function Topbar({ title, sub, dark, setDark }) {
  return (
    <header
      className="otb-ds-scope sticky top-0 z-20 flex items-center gap-3 px-5 md:px-8 h-16 shrink-0"
      style={{ background: "color-mix(in srgb, var(--bg-app) 82%, transparent)", borderBottom: "1px solid var(--border)", backdropFilter: "blur(10px)" }}
    >
      <div className="flex-1 min-w-0">
        <h1 className="text-[17px] font-semibold truncate" style={{ fontFamily: "var(--font-sans)", color: "var(--text-strong)", letterSpacing: "var(--ls-h3)" }}>{title}</h1>
        {sub && <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{sub}</div>}
      </div>
      <div className="hidden sm:flex items-center gap-2 px-3 h-9 rounded-lg w-56" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <Search size={15} style={{ color: "var(--text-subtle)" }} />
        <input placeholder="Rechercher…" className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} />
        <kbd className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--surface-sunken)", color: "var(--text-subtle)", fontFamily: "var(--font-mono)" }}>⌘K</kbd>
      </div>
      <IconButton aria-label="Notifications" title="Notifications" variant="outline">
        <Bell />
      </IconButton>
      <IconButton aria-label={dark ? "Mode clair" : "Mode sombre"} title={dark ? "Mode clair" : "Mode sombre"} onClick={() => setDark(!dark)} variant="outline">
        {dark ? <Sun /> : <Moon />}
      </IconButton>
    </header>
  );
}
