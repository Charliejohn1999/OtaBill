import React from "react";
import { BRAND_ASSETS } from "../components/BrandMark";
import "../styles/landing.css";

/**
 * RegisterClosed — écran affiché à la place de l'inscription tant que le
 * paiement (Stripe) n'est pas branché. La création de compte est volontairement
 * bloquée : on invite les visiteurs à se connecter s'ils ont déjà un compte, ou
 * à revenir au lancement. Une future inscription devra être réimplémentée sur
 * le contrat backend vérification-email/feature flag, pas réactiver un prototype.
 */
export function RegisterClosed({ onGoLogin, onGoLanding }) {
  return (
    <div
      className="otb-landing"
      data-ota-root=""
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: "480px",
          background: "#fff",
          border: "1px solid var(--border)",
          borderRadius: "24px",
          boxShadow: "var(--shadow-lg)",
          padding: "48px 40px",
          textAlign: "center",
          overflow: "hidden",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(60% 120% at 50% 0%, rgba(14,156,138,.10) 0%, rgba(14,156,138,0) 60%)",
            pointerEvents: "none",
          }}
        />
        <div style={{ position: "relative" }}>
          <img
            src={BRAND_ASSETS.mark}
            alt=""
            style={{ width: "52px", height: "52px", borderRadius: "14px", boxShadow: "var(--shadow-md)", margin: "0 auto" }}
          />
          <div
            style={{
              margin: "22px 0 0",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 12px",
              borderRadius: "999px",
              background: "var(--brand-subtle)",
              font: "var(--fw-semibold) 11px/1 var(--font-sans)",
              letterSpacing: ".1em",
              textTransform: "uppercase",
              color: "var(--brand-fg)",
            }}
          >
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--brand)" }} />
            Bientôt disponible
          </div>
          <h1
            style={{
              margin: "16px 0 0",
              font: "var(--fw-semibold) 26px/1.15 var(--font-sans)",
              letterSpacing: "-0.02em",
              color: "var(--text-strong)",
            }}
          >
            Les inscriptions ouvriront bientôt
          </h1>
          <p
            style={{
              margin: "14px 0 0",
              font: "var(--fw-regular) 15px/1.6 var(--font-sans)",
              color: "var(--text-muted)",
            }}
          >
            La création de compte n'est pas encore ouverte. Elle le sera au
            lancement d'OtaBill. Si vous avez déjà un compte, vous pouvez vous
            connecter dès maintenant.
          </p>
          <div
            style={{
              margin: "28px 0 0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <a className="otb-btn otb-btn--primary otb-btn--lg" onClick={onGoLogin} style={{ cursor: "pointer" }}>
              Se connecter
            </a>
            <a className="otb-btn otb-btn--ghost otb-btn--lg" onClick={onGoLanding} style={{ cursor: "pointer" }}>
              Retour à l'accueil
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
