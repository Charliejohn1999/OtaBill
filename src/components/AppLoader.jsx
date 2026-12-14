import React from "react";
import { BRAND_ASSETS } from "./BrandMark";

// Chargement : le symbole de la marque et une barre fine, sans orbe.
export function AppLoader() {
  return (
    <div className="otb-app-loader" role="status" aria-live="polite">
      <img src={BRAND_ASSETS.symbol} alt="" className="otb-app-loader__mark" />
      <span className="otb-app-loader__bar"><span /></span>
      <span className="otb-app-loader__text">Chargement…</span>
    </div>
  );
}
