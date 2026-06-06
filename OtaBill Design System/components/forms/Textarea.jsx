import React from "react";

const CSS_ID = "otb-textarea-css";
const CSS = `
.otb-textarea{
  width:100%; box-sizing:border-box; min-height:88px; padding:10px 12px;
  font-family:var(--font-sans); font-size:var(--fs-body); line-height:var(--lh-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  resize:vertical; outline:none; transition:var(--transition-colors);
}
.otb-textarea::placeholder{ color:var(--text-subtle); }
.otb-textarea:hover{ border-color:var(--gray-300); }
.otb-textarea:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-textarea:disabled{ background:var(--surface-sunken); color:var(--text-muted); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Textarea({ className = "", ...rest }) {
  useCss();
  return <textarea className={["otb-textarea", className].filter(Boolean).join(" ")} {...rest} />;
}
