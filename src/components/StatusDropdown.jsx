import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { Badge } from "./primitives";

const STATUS_DOTS = {
  brouillon: "--text-muted",
  "émise": "--accent-fg",
  "envoyé": "--accent-fg",
  "envoyée": "--accent-fg",
  "accepté": "--green",
  "refusé": "--red",
  "payé": "--green",
  "payée": "--green",
  "impayé": "--amber",
  retard: "--red",
  "en retard": "--red",
};

const DEVIS_TRANSITIONS = {
  brouillon: ["brouillon", "envoyé", "accepté", "refusé"],
  "envoyé": ["envoyé", "accepté", "refusé"],
  "accepté": ["accepté"],
  "refusé": ["refusé"],
  "annulé": ["annulé"],
};
const FACTURE_TRANSITIONS = {
  brouillon: ["brouillon"],
  "émise": ["émise", "envoyée", "payée"],
  "envoyée": ["envoyée", "payée"],
  "en retard": ["en retard", "payée"],
  "payée": ["payée"],
  "annulée": ["annulée"],
};
const AVOIR_TRANSITIONS = {
  brouillon: ["brouillon"],
  "émise": ["émise", "envoyée"],
  "envoyée": ["envoyée"],
  "annulée": ["annulée"],
};

export function StatusDropdown({ status, kind, onChangeStatus }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const label = status || "brouillon";
  const transitions = kind === "devis" ? DEVIS_TRANSITIONS : kind === "avoir" ? AVOIR_TRANSITIONS : FACTURE_TRANSITIONS;
  const options = transitions[label] || [label];

  const updatePos = useCallback(() => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, left: r.right });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const close = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      if (btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, updatePos]);

  return (
    <div className="inline-flex" onClick={e => e.stopPropagation()}>
      <button
        ref={btnRef}
        onClick={() => setOpen(v => !v)}
        className="inline-flex items-center gap-0.5 cursor-pointer transition-opacity hover:opacity-80"
      >
        <Badge kind={label}>{label}</Badge>
        <ChevronDown size={12} style={{ color: "var(--text-subtle)" }} />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          className="fixed z-[9999] min-w-[130px] rounded-lg py-1"
          style={{
            top: pos.top,
            left: pos.left,
            transform: "translateX(-100%)",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "0 4px 16px rgba(0,0,0,.12)",
          }}
        >
          {options.map(opt => (
            <button
              key={opt}
              onClick={() => { onChangeStatus(opt); setOpen(false); }}
              className="w-full text-left px-3 py-1.5 text-[12px] flex items-center gap-2 transition-colors"
              style={{
                color: opt === label ? "var(--accent-fg)" : "var(--text-body)",
                background: opt === label ? "var(--accent-soft)" : "transparent",
              }}
              onMouseEnter={e => { if (opt !== label) e.currentTarget.style.background = "var(--surface2)"; }}
              onMouseLeave={e => { if (opt !== label) e.currentTarget.style.background = "transparent"; }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: `var(${STATUS_DOTS[opt] || "--text-muted"})` }}
              />
              {opt}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
