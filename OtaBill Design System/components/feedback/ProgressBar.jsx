import React from "react";

const CSS_ID = "otb-progress-css";
const CSS = `
.otb-progress{ width:100%; height:var(--_h,8px); border-radius:var(--radius-pill);
  background:var(--chart-track); overflow:hidden; }
.otb-progress--sm{ --_h:6px; }
.otb-progress--lg{ --_h:12px; }
.otb-progress__bar{ height:100%; border-radius:inherit; background:var(--brand);
  transition:width var(--dur-slow) var(--ease-out); }
.otb-progress__bar--ai{ background:var(--ai-grad); }
.otb-progress__bar--success{ background:var(--success); }
.otb-progress__bar--warning{ background:var(--warning); }
.otb-progress__bar--indeterminate{ width:35% !important; animation:otb-prog-indet 1.2s var(--ease-standard) infinite; }
@keyframes otb-prog-indet{ 0%{ margin-left:-35%; } 100%{ margin-left:100%; } }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function ProgressBar({ value, tone = "brand", size = "md", indeterminate = false, className = "", ...rest }) {
  useCss();
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div
      className={["otb-progress", size !== "md" && `otb-progress--${size}`, className].filter(Boolean).join(" ")}
      role="progressbar"
      aria-valuenow={indeterminate ? undefined : pct}
      aria-valuemin={0}
      aria-valuemax={100}
      {...rest}
    >
      <div
        className={[
          "otb-progress__bar",
          tone !== "brand" && `otb-progress__bar--${tone}`,
          indeterminate && "otb-progress__bar--indeterminate",
        ].filter(Boolean).join(" ")}
        style={{ width: indeterminate ? undefined : `${pct}%` }}
      />
    </div>
  );
}
