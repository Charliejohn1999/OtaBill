import React from "react";

const CSS_ID = "otb-card-css";
const CSS = `
.otb-card{
  background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg);
  box-shadow:var(--shadow-sm); color:var(--text-body); overflow:clip;
  transition:box-shadow var(--dur-base) var(--ease-out), border-color var(--dur-base) var(--ease-out), transform var(--dur-base) var(--ease-out);
}
.otb-card--flat{ box-shadow:none; }
.otb-card--raised{ box-shadow:var(--shadow-md); }
.otb-card--interactive{ cursor:pointer; }
.otb-card--interactive:hover{ box-shadow:var(--shadow-lg); border-color:var(--border-strong); transform:translateY(-2px); }
.otb-card__body{ padding:var(--_pad, 20px); }
.otb-card--p-sm{ --_pad:14px; }
.otb-card--p-lg{ --_pad:24px; }
.otb-card--p-none .otb-card__body{ padding:0; }
.otb-card__header{ display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:16px 20px; border-bottom:1px solid var(--divider); }
.otb-card__title{ font-size:var(--fs-h3); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.01em; }
.otb-card__footer{ padding:14px 20px; border-top:1px solid var(--divider); background:var(--surface-sunken); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Card({
  children,
  title,
  actions,
  footer,
  elevation = "sm",     // flat | sm | raised
  padding = "md",       // none | sm | md | lg
  interactive = false,
  as: Tag = "div",
  className = "",
  ...rest
}) {
  useCss();
  const cls = [
    "otb-card",
    elevation === "flat" && "otb-card--flat",
    elevation === "raised" && "otb-card--raised",
    interactive && "otb-card--interactive",
    padding === "sm" && "otb-card--p-sm",
    padding === "lg" && "otb-card--p-lg",
    padding === "none" && "otb-card--p-none",
    className,
  ].filter(Boolean).join(" ");

  return (
    <Tag className={cls} {...rest}>
      {(title || actions) && (
        <div className="otb-card__header">
          {typeof title === "string" ? <div className="otb-card__title">{title}</div> : title}
          {actions && <div style={{ display: "flex", gap: 8, alignItems: "center" }}>{actions}</div>}
        </div>
      )}
      <div className="otb-card__body">{children}</div>
      {footer && <div className="otb-card__footer">{footer}</div>}
    </Tag>
  );
}
