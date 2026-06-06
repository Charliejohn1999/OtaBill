import React, { useEffect } from "react";

export function DialogShell({ open = true, onClose, title, description, children, footer, width = 480 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape" && onClose) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="otb-dialog-overlay" onClick={onClose}>
      <div
        className="otb-dialog"
        role="dialog"
        aria-modal="true"
        style={{ "--_dialog-w": typeof width === "number" ? `${width}px` : width }}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || onClose) && (
          <div className="otb-dialog__head">
            <div className="otb-dialog__titles">
              {title && <div className="otb-dialog__title">{title}</div>}
              {description && <div className="otb-dialog__desc">{description}</div>}
            </div>
            {onClose && (
              <button className="otb-dialog__close" aria-label="Fermer" onClick={onClose}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
              </button>
            )}
          </div>
        )}
        <div className="otb-dialog__body">{children}</div>
        {footer && <div className="otb-dialog__foot">{footer}</div>}
      </div>
    </div>
  );
}
