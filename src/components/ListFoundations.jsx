import React from "react";

// Statut discret, comme dans les listes : repère carré et libellé en encre,
// sans fond coloré (src/styles/status.css).
const STATUS_TONES = {
  brouillon: "neutral", envoyé: "info", envoyée: "info", accepté: "ok", refusé: "late",
  payé: "ok", payée: "ok", impayé: "wait", retard: "late", "en retard": "late",
};

export function StatusBadge({ status }) {
  const label = status || "brouillon";
  return (
    <span className="otb-st" data-tone={STATUS_TONES[label] || "neutral"}>
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </span>
  );
}

export function Money({ children, className = "" }) {
  return <span className={["otb-money", className].filter(Boolean).join(" ")}>{children}</span>;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="otb-empty-state">
      {Icon && (
        <div className="otb-empty-state__icon" aria-hidden="true">
          <Icon size={22} />
        </div>
      )}
      <div>
        <div className="otb-empty-state__title">{title}</div>
        {description && <p className="otb-empty-state__desc">{description}</p>}
      </div>
      {action && <div className="otb-empty-state__action">{action}</div>}
    </div>
  );
}
