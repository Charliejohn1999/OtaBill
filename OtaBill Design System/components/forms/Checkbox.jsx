import React from "react";

const CSS_ID = "otb-checkbox-css";
const CSS = `
.otb-check{ display:inline-flex; align-items:flex-start; gap:9px; cursor:pointer; user-select:none; }
.otb-check input{ position:absolute; opacity:0; width:0; height:0; }
.otb-check__box{
  flex:none; width:18px; height:18px; margin-top:1px; border-radius:var(--radius-sm);
  border:1.5px solid var(--gray-300); background:var(--surface);
  display:grid; place-items:center; color:#fff;
  transition:var(--transition-colors);
}
.otb-check__box svg{ width:13px; height:13px; opacity:0; transform:scale(.6); transition:opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out); }
.otb-check input:checked + .otb-check__box{ background:var(--brand); border-color:var(--brand); }
.otb-check input:checked + .otb-check__box svg{ opacity:1; transform:scale(1); }
.otb-check input:focus-visible + .otb-check__box{ box-shadow:var(--focus-ring); }
.otb-check input:disabled + .otb-check__box{ opacity:.5; }
.otb-check__label{ font-size:var(--fs-body); color:var(--text-body); line-height:20px; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Checkbox({ checked, defaultChecked, onChange, label, disabled, className = "", ...rest }) {
  useCss();
  return (
    <label className={["otb-check", className].filter(Boolean).join(" ")}>
      <input type="checkbox" checked={checked} defaultChecked={defaultChecked} onChange={onChange} disabled={disabled} {...rest} />
      <span className="otb-check__box" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
      {label && <span className="otb-check__label">{label}</span>}
    </label>
  );
}
