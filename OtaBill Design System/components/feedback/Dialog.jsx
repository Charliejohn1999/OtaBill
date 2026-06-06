import React from "react";

const CSS_ID = "otb-dialog-css";
const CSS = `
.otb-dialog__overlay{ position:fixed; inset:0; z-index:80; background:var(--overlay);
  backdrop-filter:blur(2px); display:grid; place-items:center; padding:24px;
  animation:otb-dialog-fade var(--dur-base) var(--ease-out); }
.otb-dialog{ width:100%; max-width:var(--_w,480px); background:var(--surface);
  border:1px solid var(--border); border-radius:var(--radius-xl); box-shadow:var(--shadow-xl);
  overflow:clip; animation:otb-dialog-pop var(--dur-base) var(--ease-out); }
.otb-dialog__head{ display:flex; align-items:flex-start; gap:12px; padding:20px 20px 0; }
.otb-dialog__titles{ flex:1; min-width:0; }
.otb-dialog__title{ font-size:var(--fs-h3); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.01em; }
.otb-dialog__desc{ margin-top:4px; font-size:var(--fs-body-sm); color:var(--text-muted); line-height:1.5; }
.otb-dialog__close{ flex:none; display:grid; place-items:center; width:30px; height:30px; border:none;
  background:transparent; color:var(--text-muted); border-radius:var(--radius-sm); cursor:pointer; }
.otb-dialog__close:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-dialog__close svg{ width:16px; height:16px; }
.otb-dialog__body{ padding:16px 20px; color:var(--text-body); font-size:var(--fs-body); line-height:var(--lh-body); }
.otb-dialog__foot{ display:flex; justify-content:flex-end; gap:10px; padding:14px 20px;
  border-top:1px solid var(--divider); background:var(--surface-sunken); }
@keyframes otb-dialog-fade{ from{ opacity:0; } to{ opacity:1; } }
@keyframes otb-dialog-pop{ from{ opacity:0; transform:translateY(8px) scale(.98); } to{ opacity:1; transform:none; } }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Dialog({ open = true, onClose, title, description, children, footer, width = 480, ...rest }) {
  useCss();
  if (!open) return null;
  return (
    <div className="otb-dialog__overlay" onClick={onClose}>
      <div
        className="otb-dialog"
        role="dialog"
        aria-modal="true"
        style={{ "--_w": typeof width === "number" ? `${width}px` : width }}
        onClick={(e) => e.stopPropagation()}
        {...rest}
      >
        {(title || onClose) && (
          <div className="otb-dialog__head">
            <div className="otb-dialog__titles">
              {title && <div className="otb-dialog__title">{title}</div>}
              {description && <div className="otb-dialog__desc">{description}</div>}
            </div>
            {onClose && (
              <button className="otb-dialog__close" aria-label="Close" onClick={onClose}>
                <svg viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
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
