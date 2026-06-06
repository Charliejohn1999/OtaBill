import React from "react";

const CSS_ID = "otb-badge-css";
const CSS = `
.otb-badge{
  display:inline-flex; align-items:center; gap:5px; box-sizing:border-box;
  height:22px; padding:0 9px; border-radius:var(--radius-pill);
  font-size:var(--fs-caption); font-weight:var(--fw-medium); line-height:1; white-space:nowrap;
  border:1px solid transparent;
}
.otb-badge svg{ width:12px; height:12px; }
.otb-badge__dot{ width:6px; height:6px; border-radius:50%; background:currentColor; }
.otb-badge--sm{ height:18px; padding:0 7px; font-size:11px; }

.otb-badge--neutral{ background:var(--gray-100); color:var(--text-body); }
.otb-badge--brand{ background:var(--brand-subtle); color:var(--brand-fg); }
.otb-badge--success{ background:var(--success-subtle); color:var(--success-fg); }
.otb-badge--warning{ background:var(--warning-subtle); color:var(--warning-fg); }
.otb-badge--danger{ background:var(--danger-subtle); color:var(--danger-fg); }
.otb-badge--info{ background:var(--info-subtle); color:var(--info-fg); }
.otb-badge--ai{ background:var(--ai-grad-soft); color:var(--ai-fg); border-color:rgba(255,122,92,.22); }

.otb-badge--outline{ background:transparent; border-color:var(--border-strong); color:var(--text-body); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Badge({
  children,
  variant = "neutral",   // neutral | brand | success | warning | danger | info | ai | outline
  size = "md",           // sm | md
  dot = false,
  icon,
  className = "",
  ...rest
}) {
  useCss();
  const cls = ["otb-badge", `otb-badge--${variant}`, size === "sm" && "otb-badge--sm", className].filter(Boolean).join(" ");
  return (
    <span className={cls} {...rest}>
      {dot && <span className="otb-badge__dot" />}
      {icon}
      {children}
    </span>
  );
}
