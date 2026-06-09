import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { Badge } from "../design-system";

const STATUS_VARIANTS = {
  brouillon: "neutral",
  "envoyé": "brand",
  "envoyée": "brand",
  "accepté": "success",
  "refusé": "danger",
  "payé": "success",
  "payée": "success",
  "impayé": "warning",
  retard: "danger",
  "en retard": "danger",
};

const DEVIS_STATUSES = ["brouillon", "envoyé", "accepté", "refusé"];
const FACTURE_STATUSES = ["brouillon", "envoyée", "payée"];

export function StatusDropdown({ status, kind, onChangeStatus }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const label = status || "brouillon";
  const variant = STATUS_VARIANTS[label] || "neutral";
  const options = kind === "devis" ? DEVIS_STATUSES : FACTURE_STATUSES;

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
        <Badge variant={variant} size="sm" dot>{label}</Badge>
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
                color: opt === label ? "var(--brand-fg)" : "var(--text-body)",
                background: opt === label ? "var(--brand-subtle)" : "transparent",
              }}
              onMouseEnter={e => { if (opt !== label) e.currentTarget.style.background = "var(--gray-50)"; }}
              onMouseLeave={e => { if (opt !== label) e.currentTarget.style.background = "transparent"; }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: `var(--${STATUS_VARIANTS[opt] === "neutral" ? "text-muted" : STATUS_VARIANTS[opt]})` }}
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
