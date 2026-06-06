import React from "react";

const CSS_ID = "otb-tooltip-css";
const CSS = `
.otb-tip{ position:relative; display:inline-flex; }
.otb-tip__pop{
  position:absolute; z-index:60; left:50%; transform:translateX(-50%) translateY(4px);
  background:var(--surface-inverse); color:var(--text-on-inverse);
  font-size:var(--fs-caption); line-height:1.4; font-weight:var(--fw-medium);
  padding:6px 9px; border-radius:var(--radius-sm); white-space:nowrap; box-shadow:var(--shadow-lg);
  opacity:0; pointer-events:none; transition:opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
}
.otb-tip__pop--top{ bottom:calc(100% + 8px); }
.otb-tip__pop--bottom{ top:calc(100% + 8px); }
.otb-tip:hover .otb-tip__pop, .otb-tip:focus-within .otb-tip__pop{ opacity:1; transform:translateX(-50%) translateY(0); }
.otb-tip__arrow{ position:absolute; left:50%; width:8px; height:8px; transform:translateX(-50%) rotate(45deg);
  background:var(--surface-inverse); }
.otb-tip__pop--top .otb-tip__arrow{ bottom:-4px; }
.otb-tip__pop--bottom .otb-tip__arrow{ top:-4px; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Tooltip({ children, content, side = "top", className = "", ...rest }) {
  useCss();
  return (
    <span className={["otb-tip", className].filter(Boolean).join(" ")} {...rest}>
      {children}
      <span className={`otb-tip__pop otb-tip__pop--${side}`} role="tooltip">
        {content}
        <span className="otb-tip__arrow" />
      </span>
    </span>
  );
}
