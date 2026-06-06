import React from "react";

const CSS_ID = "otb-tabs-css";
const CSS = `
.otb-tabs{ display:inline-flex; align-items:center; gap:2px; }
.otb-tabs--line{ gap:18px; border-bottom:1px solid var(--border); width:100%; }
.otb-tabs--pill{ background:var(--surface-sunken); padding:3px; border-radius:var(--radius-md); border:1px solid var(--border); }

.otb-tab{ position:relative; display:inline-flex; align-items:center; gap:7px; border:none; background:transparent;
  font-family:var(--font-sans); font-size:var(--fs-body); font-weight:var(--fw-medium); color:var(--text-muted);
  cursor:pointer; transition:var(--transition-colors); white-space:nowrap; }
.otb-tab svg{ width:16px; height:16px; }
.otb-tab:hover{ color:var(--text-strong); }

.otb-tabs--line .otb-tab{ padding:10px 2px; margin-bottom:-1px; border-bottom:2px solid transparent; }
.otb-tabs--line .otb-tab[aria-selected="true"]{ color:var(--text-strong); border-bottom-color:var(--brand); }

.otb-tabs--pill .otb-tab{ padding:6px 12px; border-radius:var(--radius-sm); }
.otb-tabs--pill .otb-tab[aria-selected="true"]{ color:var(--text-strong); background:var(--surface);
  box-shadow:var(--shadow-xs); }

.otb-tab__count{ font-family:var(--font-mono); font-size:11px; padding:1px 6px; border-radius:var(--radius-pill);
  background:var(--gray-100); color:var(--text-muted); font-variant-numeric:tabular-nums; }
.otb-tab[aria-selected="true"] .otb-tab__count{ background:var(--brand-subtle); color:var(--brand-fg); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Tabs({ items = [], value, defaultValue, onChange, variant = "line", className = "", ...rest }) {
  useCss();
  const isControlled = value !== undefined;
  const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.value);
  const active = isControlled ? value : internal;

  const select = (v) => {
    if (!isControlled) setInternal(v);
    onChange?.(v);
  };

  return (
    <div role="tablist" className={["otb-tabs", `otb-tabs--${variant}`, className].filter(Boolean).join(" ")} {...rest}>
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={active === it.value}
          className="otb-tab"
          onClick={() => select(it.value)}
        >
          {it.icon}
          {it.label}
          {it.count != null && <span className="otb-tab__count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}
