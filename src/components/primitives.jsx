import React from "react";
import {
  Send, Check, X, CircleDot, CircleCheck, Clock, AlertCircle
} from "lucide-react";

export function Badge({ kind, children }) {
  const map = {
    brouillon: ["--muted", "--surface2"], envoyé: ["--accent-text", "--accent-soft"], envoyée: ["--accent-text", "--accent-soft"],
    accepté: ["--green", "--green-soft"], refusé: ["--red", "--red-soft"],
    payé: ["--green", "--green-soft"], payée: ["--green", "--green-soft"], impayé: ["--amber", "--amber-soft"],
    retard: ["--red", "--red-soft"], "en retard": ["--red", "--red-soft"],
  };
  const [c, bg] = map[kind] || ["--muted", "--surface2"];
  const dot = { brouillon: CircleDot, envoyé: Send, envoyée: Send, accepté: Check, refusé: X, payé: CircleCheck, payée: CircleCheck, impayé: Clock, retard: AlertCircle, "en retard": AlertCircle }[kind] || CircleDot;
  const Ico = dot;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ color: `var(${c})`, background: `var(${bg})` }}>
      <Ico size={12} /> {typeof children === "string" ? children.charAt(0).toUpperCase() + children.slice(1) : children}
    </span>
  );
}

// `label` : nom accessible et info-bulle, utile quand le texte du bouton est
// masqué sur mobile (icône seule).
export function Btn({ children, variant = "primary", size = "md", icon: Ico, onClick, style, disabled, label }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all active:scale-[.98] select-none cursor-pointer whitespace-nowrap";
  const sizes = { sm: "text-sm px-3 py-1.5", md: "text-sm px-3.5 py-2.5", lg: "text-[15px] px-5 py-3" };
  const variants = {
    primary: { background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)" },
    soft: { background: "var(--accent-soft)", color: "var(--accent-text)" },
    ghost: { background: "transparent", color: "var(--muted)", border: "1px solid var(--border)" },
    danger: { background: "var(--red-soft)", color: "var(--red)" },
  };
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`${base} ${sizes[size]}`} style={{ ...variants[variant], ...style, opacity: disabled ? 0.5 : 1 }}>
      {Ico && <Ico size={size === "sm" ? 14 : 16} />}{children}
    </button>
  );
}

export function Card({ children, className = "", pad = true, style }) {
  return (
    <div className={`rounded-2xl ${pad ? "p-5" : ""} ${className}`}
      style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)", ...style }}>
      {children}
    </div>
  );
}

export function IconBtn({ icon: Ico, onClick, active }) {
  return (
    <button onClick={onClick}
      className="grid place-items-center w-9 h-9 rounded-xl transition-colors"
      style={{ color: active ? "var(--accent-text)" : "var(--muted)", background: active ? "var(--accent-soft)" : "transparent", border: "1px solid var(--border)" }}>
      <Ico size={17} />
    </button>
  );
}

export function Switch({ checked, onChange, id }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative shrink-0 inline-flex h-[22px] w-[40px] items-center rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        background: checked ? "var(--accent)" : "var(--border)",
        outlineColor: "var(--accent-fg)",
      }}
    >
      <span
        className="inline-block h-[16px] w-[16px] rounded-full bg-white shadow-sm transition-transform duration-200"
        style={{ transform: checked ? "translateX(20px)" : "translateX(3px)" }}
      />
    </button>
  );
}

export const InputField = ({ label, value, onChange, placeholder, type = "text" }) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{label}</span>
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
  </label>
);

export const selStyle = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };
