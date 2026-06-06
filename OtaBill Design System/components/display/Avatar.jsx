import React from "react";

const CSS_ID = "otb-avatar-css";
const CSS = `
.otb-avatar{
  --_s:36px; position:relative; flex:none; width:var(--_s); height:var(--_s);
  border-radius:var(--radius-pill); display:inline-grid; place-items:center; overflow:visible;
  font-family:var(--font-sans); font-weight:var(--fw-semibold); color:#fff; user-select:none;
}
.otb-avatar__inner{ width:100%; height:100%; border-radius:inherit; overflow:hidden; display:grid; place-items:center; }
.otb-avatar img{ width:100%; height:100%; object-fit:cover; }
.otb-avatar--xs{ --_s:22px; font-size:9px; }
.otb-avatar--sm{ --_s:28px; font-size:11px; }
.otb-avatar--md{ --_s:36px; font-size:13px; }
.otb-avatar--lg{ --_s:48px; font-size:17px; }
.otb-avatar--xl{ --_s:64px; font-size:22px; }
.otb-avatar__status{ position:absolute; right:-1px; bottom:-1px; width:30%; height:30%;
  min-width:8px; min-height:8px; border-radius:50%; border:2px solid var(--surface); }
.otb-avatar__status--online{ background:var(--success); }
.otb-avatar__status--busy{ background:var(--danger); }
.otb-avatar__status--away{ background:var(--warning); }
`;

const PALETTE = [
  ["#0E9C8A", "#0A6A61"],
  ["#3B82F6", "#1D4FCB"],
  ["#FF7A5C", "#ED3F63"],
  ["#7C6BF5", "#5B49D6"],
  ["#F0A413", "#C97A06"],
  ["#22B8E6", "#0E8FBA"],
];

function hashHue(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function initials(name = "") {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p[1]?.[0] || "")).toUpperCase() || "?";
}

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Avatar({ name = "", src, size = "md", status, className = "", style, ...rest }) {
  useCss();
  const [a, b] = hashHue(name || src);
  return (
    <span
      className={["otb-avatar", `otb-avatar--${size}`, className].filter(Boolean).join(" ")}
      style={{ background: src ? undefined : `linear-gradient(135deg, ${a}, ${b})`, ...style }}
      title={name || undefined}
      {...rest}
    >
      <span className="otb-avatar__inner">
        {src ? <img src={src} alt={name} /> : initials(name)}
      </span>
      {status && <span className={`otb-avatar__status otb-avatar__status--${status}`} />}
    </span>
  );
}
