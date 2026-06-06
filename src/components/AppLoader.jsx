import React from "react";
import { OtarieOrb } from "../design-system/index.js";

export function AppLoader() {
  return (
    <div className="otb-app-loader">
      <OtarieOrb size={40} state="thinking" glow={false} />
      <span className="otb-app-loader__text">Chargement…</span>
    </div>
  );
}
