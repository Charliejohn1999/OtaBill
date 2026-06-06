import React from "react";

const CSS_ID = "otb-tag-css";
const CSS = `
.otb-tag{ display:inline-flex; align-items:center; gap:6px; height:26px; padding:0 4px 0 10px;
  border-radius:var(--radius-pill); background:var(--surface); border:1px solid var(--border-strong);
  font-size:var(--fs-body-sm); color:var(--text-body); }
.otb-tag--plain{ padding-right:10px; }
.otb-tag__remove{ display:grid; place-items:center; width:18px; height:18px; border:none; background:transparent;
  color:var(--text-subtle); border-radius:50%; cursor:pointer; transition:var(--transition-colors); }
.otb-tag__remove:hover{ background:var(--surface-active); color:var(--text-strong); }
.otb-tag__remove svg{ width:12px; height:12px; }
.otb-tag__swatch{ width:8px; height:8px; border-radius:50%; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Tag({ children, color, onRemove, className = "", ...rest }) {
  useCss();
  return (
    <span className={["otb-tag", !onRemove && "otb-tag--plain", className].filter(Boolean).join(" ")} {...rest}>
      {color && <span className="otb-tag__swatch" style={{ background: color }} />}
      {children}
      {onRemove && (
        <button type="button" className="otb-tag__remove" aria-label="Remove" onClick={onRemove}>
          <svg viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
        </button>
      )}
    </span>
  );
}
