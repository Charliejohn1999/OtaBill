import React from "react";
import { Badge } from "../design-system";

const STATUS_VARIANTS = {
  brouillon: "neutral",
  envoyé: "brand",
  envoyée: "brand",
  accepté: "success",
  signé: "success",
  refusé: "danger",
  payé: "success",
  payée: "success",
  impayé: "warning",
  retard: "danger",
  "en retard": "danger",
};

export function StatusBadge({ status }) {
  const label = status || "brouillon";
  return (
    <Badge variant={STATUS_VARIANTS[label] || "neutral"} size="sm" dot>
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </Badge>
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
