import React from "react";

const PRIMARY_BTN_STYLE = {
  border: "none",
  cursor: "pointer",
  fontFamily: "inherit",
  fontSize: 14,
  fontWeight: 600,
  color: "#fff",
  background: "var(--accent-grad, var(--brand))",
  padding: "10px 22px",
  borderRadius: 12,
};

const SECONDARY_BTN_STYLE = {
  cursor: "pointer",
  fontFamily: "inherit",
  fontSize: 14,
  fontWeight: 550,
  color: "var(--text-muted)",
  background: "transparent",
  border: "1px solid var(--chip-border, currentColor)",
  padding: "10px 18px",
  borderRadius: 12,
};

export function ResourceErrorState({
  title = "Impossible de charger vos données",
  description = "Vos données sont en sécurité, mais le serveur ne répond pas pour le moment. Vérifiez votre connexion puis réessayez.",
  detail = null,
  retrying = false,
  onRetry,
  secondaryAction = null,
  fullScreen = false,
}) {
  const card = (
    <div
      role="alert"
      style={{
        maxWidth: 460,
        width: "100%",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        ...(fullScreen
          ? {}
          : {
            background: "var(--card-bg)",
            border: "1px solid var(--card-border)",
            borderRadius: "var(--radius, 18px)",
            boxShadow: "var(--glass-shadow)",
            padding: "28px 24px",
          }),
      }}
    >
      <div style={{ fontSize: 19, fontWeight: 700, color: "var(--text-strong)" }}>{title}</div>
      <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)", lineHeight: 1.5 }}>
        {description}
      </p>
      {detail && (
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-subtle)", lineHeight: 1.45 }}>
          {detail}
        </p>
      )}
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 2 }}>
        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            style={{
              ...PRIMARY_BTN_STYLE,
              opacity: retrying ? 0.7 : 1,
              cursor: retrying ? "default" : "pointer",
            }}
          >
            {retrying ? "Nouvel essai…" : "Réessayer"}
          </button>
        )}
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            style={SECONDARY_BTN_STYLE}
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--bg-app)",
          color: "var(--text-body)",
          fontFamily: "var(--font)",
          display: "grid",
          placeItems: "center",
          padding: 24,
        }}
      >
        {card}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        padding: "48px 24px",
        color: "var(--text-body)",
      }}
    >
      {card}
    </div>
  );
}

export function SummaryErrorBanner({
  message,
  retrying = false,
  onRetry,
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        padding: "12px 16px",
        borderRadius: "var(--radius, 16px)",
        background: "var(--warning-subtle)",
        border: "1px solid var(--card-border)",
        color: "var(--text-strong)",
        fontSize: 13.5,
        lineHeight: 1.45,
      }}
    >
      <span style={{ flex: "1 1 240px" }}>{message}</span>
      {onRetry && (
        <button
          type="button"
          disabled={retrying}
          onClick={onRetry}
          style={{
            border: "1px solid var(--chip-border, currentColor)",
            background: "var(--card-bg)",
            color: "var(--text-strong)",
            fontFamily: "inherit",
            fontSize: 13,
            fontWeight: 600,
            padding: "6px 14px",
            borderRadius: 10,
            cursor: retrying ? "default" : "pointer",
            opacity: retrying ? 0.7 : 1,
            flexShrink: 0,
          }}
        >
          {retrying ? "Nouvel essai…" : "Réessayer"}
        </button>
      )}
    </div>
  );
}
