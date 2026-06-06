import React from "react";

const CSS_ID = "otb-statcard-css";
const CSS = `
.otb-stat{ background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg);
  box-shadow:var(--shadow-sm); padding:18px 20px; display:flex; flex-direction:column; gap:10px; min-width:0; }
.otb-stat__value{ overflow:hidden; text-overflow:ellipsis; }
.otb-stat__top{ display:flex; align-items:center; justify-content:space-between; gap:8px; }
.otb-stat__label{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-muted); }
.otb-stat__icon{ width:32px; height:32px; border-radius:var(--radius-md); display:grid; place-items:center;
  background:var(--brand-subtle); color:var(--brand-fg); }
.otb-stat__icon svg{ width:17px; height:17px; }
.otb-stat__value{ font-family:var(--font-mono); font-variant-numeric:tabular-nums;
  font-size:var(--fs-metric); line-height:var(--lh-metric); letter-spacing:var(--ls-metric);
  font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-stat__foot{ display:flex; align-items:center; gap:8px; }
.otb-stat__delta{ display:inline-flex; align-items:center; gap:3px; font-size:var(--fs-caption);
  font-weight:var(--fw-semibold); padding:2px 6px; border-radius:var(--radius-sm); }
.otb-stat__delta svg{ width:12px; height:12px; }
.otb-stat__delta--up{ color:var(--success-fg); background:var(--success-subtle); }
.otb-stat__delta--down{ color:var(--danger-fg); background:var(--danger-subtle); }
.otb-stat__delta--flat{ color:var(--text-muted); background:var(--gray-100); }
.otb-stat__sub{ font-size:var(--fs-caption); color:var(--text-subtle); }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

function Arrow({ dir }) {
  if (dir === "up") return <svg viewBox="0 0 12 12" fill="none"><path d="M6 9.5V2.5M6 2.5L3 5.5M6 2.5l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (dir === "down") return <svg viewBox="0 0 12 12" fill="none"><path d="M6 2.5v7M6 9.5L3 6.5M6 9.5l3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  return null;
}

export function StatCard({ label, value, delta, trend, icon, sub, className = "", ...rest }) {
  useCss();
  const dir = trend || (delta == null ? "flat" : String(delta).trim().startsWith("-") ? "down" : "up");
  return (
    <div className={["otb-stat", className].filter(Boolean).join(" ")} {...rest}>
      <div className="otb-stat__top">
        <span className="otb-stat__label">{label}</span>
        {icon && <span className="otb-stat__icon">{icon}</span>}
      </div>
      <div className="otb-stat__value">{value}</div>
      <div className="otb-stat__foot">
        {delta != null && (
          <span className={`otb-stat__delta otb-stat__delta--${dir}`}>
            <Arrow dir={dir} />{delta}
          </span>
        )}
        {sub && <span className="otb-stat__sub">{sub}</span>}
      </div>
    </div>
  );
}
