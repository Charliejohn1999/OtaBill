import React from "react";

const CSS_ID = "otb-iconbutton-css";
const CSS = `
.otb-iconbtn{
  --_s: 36px;
  display:inline-grid; place-items:center; width:var(--_s); height:var(--_s);
  border-radius:var(--radius-md); border:1px solid transparent; background:transparent;
  color:var(--text-muted); cursor:pointer; transition:var(--transition-colors);
}
.otb-iconbtn:hover:not(:disabled){ background:var(--surface-hover); color:var(--text-strong); }
.otb-iconbtn:active:not(:disabled){ background:var(--surface-active); }
.otb-iconbtn:focus-visible{ outline:none; box-shadow:var(--focus-ring); }
.otb-iconbtn:disabled{ opacity:.45; cursor:not-allowed; }
.otb-iconbtn--sm{ --_s:30px; border-radius:var(--radius-sm); }
.otb-iconbtn--lg{ --_s:44px; }
.otb-iconbtn--solid{ background:var(--brand); color:var(--on-brand); }
.otb-iconbtn--solid:hover:not(:disabled){ background:var(--brand-hover); color:var(--on-brand); }
.otb-iconbtn--outline{ border-color:var(--border-strong); color:var(--text-body); background:var(--surface); }
.otb-iconbtn--outline:hover:not(:disabled){ background:var(--surface-hover); border-color:var(--gray-300); }
.otb-iconbtn svg{ width:18px; height:18px; display:block; }
.otb-iconbtn--sm svg{ width:16px; height:16px; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function IconButton({
  children,
  variant = "ghost",   // ghost | solid | outline
  size = "md",         // sm | md | lg
  className = "",
  "aria-label": ariaLabel,
  ...rest
}) {
  useCss();
  const cls = [
    "otb-iconbtn",
    variant !== "ghost" && `otb-iconbtn--${variant}`,
    size !== "md" && `otb-iconbtn--${size}`,
    className,
  ].filter(Boolean).join(" ");
  return (
    <button className={cls} aria-label={ariaLabel} {...rest}>
      {children}
    </button>
  );
}
