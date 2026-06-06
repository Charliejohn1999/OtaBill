import React from "react";

const CSS_ID = "otb-input-css";
const CSS = `
.otb-field{ display:flex; flex-direction:column; gap:6px; }
.otb-field__label{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-body); }
.otb-field__label .otb-req{ color:var(--danger); margin-left:2px; }
.otb-field__hint{ font-size:var(--fs-caption); color:var(--text-muted); }
.otb-field__hint--error{ color:var(--danger-fg); }

.otb-input-wrap{ position:relative; display:flex; align-items:center; }
.otb-input{
  width:100%; height:var(--control-h); box-sizing:border-box;
  padding:0 12px; font-family:var(--font-sans); font-size:var(--fs-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  transition:var(--transition-colors); outline:none;
}
.otb-input::placeholder{ color:var(--text-subtle); }
.otb-input:hover:not(:disabled){ border-color:var(--gray-300); }
.otb-input:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-input:disabled{ background:var(--surface-sunken); color:var(--text-muted); cursor:not-allowed; }
.otb-input--invalid{ border-color:var(--danger); }
.otb-input--invalid:focus{ box-shadow:0 0 0 3px var(--danger-subtle); }
.otb-input--has-left{ padding-left:38px; }
.otb-input--has-right{ padding-right:38px; }
.otb-input--lg{ height:var(--control-h-lg); font-size:var(--fs-body-lg); }
.otb-input--sm{ height:var(--control-h-sm); font-size:var(--fs-body-sm); }

.otb-input-affix{ position:absolute; display:grid; place-items:center; color:var(--text-subtle); pointer-events:none; }
.otb-input-affix svg{ width:16px; height:16px; display:block; }
.otb-input-affix--left{ left:12px; }
.otb-input-affix--right{ right:12px; }
`;

function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID; s.textContent = CSS; document.head.appendChild(s);
  }, []);
}

export function Input({
  label,
  hint,
  error,
  required,
  iconLeft,
  iconRight,
  size = "md",       // sm | md | lg
  id,
  className = "",
  ...rest
}) {
  useCss();
  const autoId = React.useId();
  const fieldId = id || autoId;
  const invalid = Boolean(error);
  const inputCls = [
    "otb-input",
    size !== "md" && `otb-input--${size}`,
    iconLeft && "otb-input--has-left",
    iconRight && "otb-input--has-right",
    invalid && "otb-input--invalid",
    className,
  ].filter(Boolean).join(" ");

  const field = (
    <div className="otb-input-wrap">
      {iconLeft && <span className="otb-input-affix otb-input-affix--left">{iconLeft}</span>}
      <input id={fieldId} className={inputCls} aria-invalid={invalid || undefined} {...rest} />
      {iconRight && <span className="otb-input-affix otb-input-affix--right">{iconRight}</span>}
    </div>
  );

  if (!label && !hint && !error) return field;

  return (
    <div className="otb-field">
      {label && (
        <label className="otb-field__label" htmlFor={fieldId}>
          {label}{required && <span className="otb-req">*</span>}
        </label>
      )}
      {field}
      {(error || hint) && (
        <span className={"otb-field__hint" + (error ? " otb-field__hint--error" : "")}>
          {error || hint}
        </span>
      )}
    </div>
  );
}
