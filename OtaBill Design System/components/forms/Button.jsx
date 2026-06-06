import React from "react";

const CSS_ID = "otb-button-css";
const CSS = `
.otb-btn{
  --_h: var(--control-h);
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  height:var(--_h); padding:0 14px; box-sizing:border-box;
  font-family:var(--font-sans); font-size:var(--fs-body); font-weight:var(--fw-medium);
  line-height:1; letter-spacing:-0.005em; white-space:nowrap;
  border-radius:var(--radius-md); border:1px solid transparent; cursor:pointer;
  transition:var(--transition-colors), transform var(--dur-fast) var(--ease-out);
  user-select:none; text-decoration:none;
}
.otb-btn:focus-visible{ outline:none; box-shadow:var(--focus-ring); }
.otb-btn:active:not(:disabled){ transform:translateY(0.5px); }
.otb-btn:disabled{ opacity:.5; cursor:not-allowed; }
.otb-btn--sm{ --_h:var(--control-h-sm); padding:0 10px; font-size:var(--fs-body-sm); border-radius:var(--radius-sm); }
.otb-btn--lg{ --_h:var(--control-h-lg); padding:0 18px; font-size:var(--fs-body-lg); }
.otb-btn--full{ width:100%; }

.otb-btn--primary{ background:var(--brand); color:var(--on-brand); box-shadow:var(--shadow-xs); }
.otb-btn--primary:hover:not(:disabled){ background:var(--brand-hover); }
.otb-btn--primary:active:not(:disabled){ background:var(--brand-active); }

.otb-btn--secondary{ background:var(--surface); color:var(--text-strong); border-color:var(--border-strong); box-shadow:var(--shadow-xs); }
.otb-btn--secondary:hover:not(:disabled){ background:var(--surface-hover); border-color:var(--gray-300); }
.otb-btn--secondary:active:not(:disabled){ background:var(--surface-active); }

.otb-btn--ghost{ background:transparent; color:var(--text-body); }
.otb-btn--ghost:hover:not(:disabled){ background:var(--surface-hover); color:var(--text-strong); }
.otb-btn--ghost:active:not(:disabled){ background:var(--surface-active); }

.otb-btn--danger{ background:var(--danger); color:#fff; box-shadow:var(--shadow-xs); }
.otb-btn--danger:hover:not(:disabled){ background:var(--red-600); }

.otb-btn--ai{ color:#fff; border:none; background:var(--ai-grad); box-shadow:var(--ai-glow); }
.otb-btn--ai:hover:not(:disabled){ filter:brightness(1.05); }
.otb-btn--ai:active:not(:disabled){ filter:brightness(.97); }

.otb-btn__spin{ width:15px; height:15px; border-radius:50%;
  border:2px solid currentColor; border-right-color:transparent;
  animation:otb-btn-spin .6s linear infinite; opacity:.9; }
@keyframes otb-btn-spin{ to{ transform:rotate(360deg); } }
.otb-btn__icon{ display:inline-flex; }
.otb-btn__icon svg{ width:16px; height:16px; display:block; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Button({
  children,
  variant = "primary",     // primary | secondary | ghost | danger | ai
  size = "md",             // sm | md | lg
  iconLeft,
  iconRight,
  loading = false,
  fullWidth = false,
  as: Tag = "button",
  className = "",
  disabled,
  ...rest
}) {
  useCss();
  const cls = [
    "otb-btn",
    `otb-btn--${variant}`,
    size !== "md" && `otb-btn--${size}`,
    fullWidth && "otb-btn--full",
    className,
  ].filter(Boolean).join(" ");

  return (
    <Tag className={cls} disabled={Tag === "button" ? disabled || loading : undefined} {...rest}>
      {loading && <span className="otb-btn__spin" aria-hidden="true" />}
      {!loading && iconLeft && <span className="otb-btn__icon">{iconLeft}</span>}
      {children && <span>{children}</span>}
      {!loading && iconRight && <span className="otb-btn__icon">{iconRight}</span>}
    </Tag>
  );
}
