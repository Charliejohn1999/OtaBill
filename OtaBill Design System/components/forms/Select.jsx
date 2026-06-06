import React from "react";

const CSS_ID = "otb-select-css";
const CSS = `
.otb-select-wrap{ position:relative; display:inline-flex; width:100%; }
.otb-select{
  width:100%; height:var(--control-h); box-sizing:border-box;
  padding:0 36px 0 12px; font-family:var(--font-sans); font-size:var(--fs-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  appearance:none; -webkit-appearance:none; cursor:pointer; outline:none;
  transition:var(--transition-colors);
}
.otb-select:hover{ border-color:var(--gray-300); }
.otb-select:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-select:disabled{ background:var(--surface-sunken); color:var(--text-muted); cursor:not-allowed; }
.otb-select--sm{ height:var(--control-h-sm); font-size:var(--fs-body-sm); }
.otb-select__chevron{ position:absolute; right:12px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--text-subtle); display:grid; }
.otb-select__chevron svg{ width:16px; height:16px; display:block; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Select({ children, size = "md", className = "", ...rest }) {
  useCss();
  return (
    <span className="otb-select-wrap">
      <select className={["otb-select", size === "sm" && "otb-select--sm", className].filter(Boolean).join(" ")} {...rest}>
        {children}
      </select>
      <span className="otb-select__chevron" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
    </span>
  );
}
