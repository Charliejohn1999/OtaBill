import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";

// Menu « … » d'une ligne de liste. Les actions secondaires (dupliquer,
// télécharger, supprimer) y sont regroupées pour ne pas exposer une action
// destructive en permanence sur chaque ligne.
//
// actions: [{ label, icon: LucideIcon, onSelect, danger?, disabled? }]
export function RowActionsMenu({ label, actions }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const updatePos = useCallback(() => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, left: r.right });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    menuRef.current?.querySelector("button:not([disabled])")?.focus();
    const close = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, updatePos]);

  return (
    <div className="inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="otb-row-menu__trigger"
      >
        <MoreHorizontal size={16} />
      </button>

      {open && createPortal(
        <div ref={menuRef} role="menu" aria-label={label} className="otb-row-menu" style={{ top: pos.top, left: pos.left }}>
          {actions.map(({ label: itemLabel, icon: Icon, onSelect, danger, disabled }) => (
            <button
              key={itemLabel}
              type="button"
              role="menuitem"
              disabled={disabled}
              data-danger={danger ? "true" : undefined}
              className="otb-row-menu__item"
              onClick={() => { setOpen(false); onSelect(); }}
            >
              {Icon && <Icon size={14} />}
              {itemLabel}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
