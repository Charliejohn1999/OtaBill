import React from "react";

const CSS_ID = "otb-aipromptbar-css";
const CSS = `
.otb-aibar{ position:relative; display:flex; align-items:center; gap:10px;
  padding:8px 8px 8px 14px; background:var(--surface); border:1px solid var(--border-strong);
  border-radius:var(--radius-xl); box-shadow:var(--shadow-sm);
  transition:border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out); }
.otb-aibar:focus-within{ border-color:transparent; box-shadow:var(--ai-glow); }
.otb-aibar::before{ content:""; position:absolute; inset:-1px; border-radius:inherit; padding:1px;
  background:var(--ai-grad); -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite:xor; mask-composite:exclude; opacity:0; transition:opacity var(--dur-base) var(--ease-out); pointer-events:none; }
.otb-aibar:focus-within::before{ opacity:1; }
.otb-aibar__input{ flex:1; min-width:0; border:none; outline:none; background:transparent;
  font-family:var(--font-sans); font-size:var(--fs-body-lg); color:var(--text-strong); resize:none; line-height:1.5; padding:6px 0; }
.otb-aibar__input::placeholder{ color:var(--text-subtle); }
.otb-aibar__send{ flex:none; width:38px; height:38px; border:none; border-radius:var(--radius-lg);
  background:var(--ai-grad); color:#fff; display:grid; place-items:center; cursor:pointer;
  box-shadow:var(--shadow-xs); transition:filter var(--dur-fast) var(--ease-out), opacity var(--dur-fast) var(--ease-out); }
.otb-aibar__send:hover:not(:disabled){ filter:brightness(1.06); }
.otb-aibar__send:disabled{ opacity:.45; cursor:not-allowed; }
.otb-aibar__send svg{ width:18px; height:18px; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function AiPromptBar({
  value,
  onChange,
  onSubmit,
  placeholder = "Ask Otarie to draft a quote, add a client, summarize…",
  orb,                 // pass an <OtarieOrb/> node
  disabled = false,
  className = "",
  ...rest
}) {
  useCss();
  const submit = () => { if (!disabled && value?.trim()) onSubmit?.(value); };
  return (
    <div className={["otb-aibar", className].filter(Boolean).join(" ")} {...rest}>
      {orb}
      <textarea
        rows={1}
        className="otb-aibar__input"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
      />
      <button className="otb-aibar__send" aria-label="Send to Otarie" disabled={disabled || !value?.trim()} onClick={submit}>
        <svg viewBox="0 0 18 18" fill="none"><path d="M3 9h11M9.5 4.5L14 9l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </div>
  );
}
