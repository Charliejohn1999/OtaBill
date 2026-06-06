import React from "react";

const CSS_ID = "otb-toast-css";
const CSS = `
.otb-toast{ display:flex; align-items:flex-start; gap:12px; width:340px; box-sizing:border-box;
  padding:13px 14px; background:var(--surface); border:1px solid var(--border);
  border-radius:var(--radius-lg); box-shadow:var(--shadow-lg);
  animation:otb-toast-in var(--dur-base) var(--ease-out); }
.otb-toast__icon{ flex:none; width:26px; height:26px; border-radius:var(--radius-sm); display:grid; place-items:center; }
.otb-toast__icon svg{ width:16px; height:16px; }
.otb-toast--success .otb-toast__icon{ background:var(--success-subtle); color:var(--success-fg); }
.otb-toast--danger  .otb-toast__icon{ background:var(--danger-subtle);  color:var(--danger-fg); }
.otb-toast--info    .otb-toast__icon{ background:var(--info-subtle);    color:var(--info-fg); }
.otb-toast--ai      .otb-toast__icon{ background:var(--ai-grad-soft);   color:var(--ai-fg); }
.otb-toast__body{ flex:1; min-width:0; }
.otb-toast__title{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-toast__msg{ margin-top:2px; font-size:var(--fs-caption); color:var(--text-muted); line-height:1.5; }
.otb-toast__close{ flex:none; width:22px; height:22px; display:grid; place-items:center; border:none;
  background:transparent; color:var(--text-subtle); border-radius:var(--radius-sm); cursor:pointer; }
.otb-toast__close:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-toast__close svg{ width:13px; height:13px; }
@keyframes otb-toast-in{ from{ opacity:0; transform:translateY(8px); } to{ opacity:1; transform:none; } }
`;

const ICONS = {
  success: <svg viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  danger:  <svg viewBox="0 0 16 16" fill="none"><path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  info:    <svg viewBox="0 0 16 16" fill="none"><path d="M8 7.5v4M8 5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
};

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Toast({ tone = "success", title, message, icon, onClose, className = "", ...rest }) {
  useCss();
  return (
    <div className={["otb-toast", `otb-toast--${tone}`, className].filter(Boolean).join(" ")} role="status" {...rest}>
      <span className="otb-toast__icon">{icon ?? ICONS[tone] ?? ICONS.info}</span>
      <div className="otb-toast__body">
        {title && <div className="otb-toast__title">{title}</div>}
        {message && <div className="otb-toast__msg">{message}</div>}
      </div>
      {onClose && (
        <button className="otb-toast__close" aria-label="Dismiss" onClick={onClose}>
          <svg viewBox="0 0 14 14" fill="none"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
        </button>
      )}
    </div>
  );
}
