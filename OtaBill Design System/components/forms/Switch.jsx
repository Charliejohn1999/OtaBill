import React from "react";

const CSS_ID = "otb-switch-css";
const CSS = `
.otb-switch{ display:inline-flex; align-items:center; gap:10px; cursor:pointer; user-select:none; }
.otb-switch__track{
  --_w:40px; --_h:24px; position:relative; flex:none; width:var(--_w); height:var(--_h);
  border-radius:var(--radius-pill); background:var(--gray-300);
  transition:background var(--dur-base) var(--ease-standard);
}
.otb-switch__thumb{
  position:absolute; top:2px; left:2px; width:20px; height:20px; border-radius:50%;
  background:#fff; box-shadow:var(--shadow-sm);
  transition:transform var(--dur-base) var(--ease-out);
}
.otb-switch input{ position:absolute; opacity:0; width:0; height:0; }
.otb-switch input:checked + .otb-switch__track{ background:var(--brand); }
.otb-switch input:checked + .otb-switch__track .otb-switch__thumb{ transform:translateX(16px); }
.otb-switch input:focus-visible + .otb-switch__track{ box-shadow:var(--focus-ring); }
.otb-switch input:disabled + .otb-switch__track{ opacity:.5; cursor:not-allowed; }
.otb-switch--sm .otb-switch__track{ --_w:32px; --_h:18px; }
.otb-switch--sm .otb-switch__thumb{ width:14px; height:14px; }
.otb-switch--sm input:checked + .otb-switch__track .otb-switch__thumb{ transform:translateX(14px); }
.otb-switch__label{ font-size:var(--fs-body); color:var(--text-body); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Switch({ checked, defaultChecked, onChange, label, size = "md", disabled, className = "", ...rest }) {
  useCss();
  return (
    <label className={["otb-switch", size === "sm" && "otb-switch--sm", className].filter(Boolean).join(" ")}>
      <input
        type="checkbox"
        checked={checked}
        defaultChecked={defaultChecked}
        onChange={onChange}
        disabled={disabled}
        {...rest}
      />
      <span className="otb-switch__track"><span className="otb-switch__thumb" /></span>
      {label && <span className="otb-switch__label">{label}</span>}
    </label>
  );
}
