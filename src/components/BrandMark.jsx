import React from "react";
import otarieLockupUrl from "../../OtaBill Design System/assets/logo/otarie-lockup.svg";
import otarieLockupDarkUrl from "../../OtaBill Design System/assets/logo/otarie-lockup-dark.svg";
import otarieMarkUrl from "../../OtaBill Design System/assets/logo/otarie-mark.svg";
import otarieSymbolUrl from "../../OtaBill Design System/assets/logo/otarie-symbol.svg";
import { WORDMARK_PATHS, WORDMARK_WIDTH } from "./brandPaths";

export const BRAND_ASSETS = {
  lockup: otarieLockupUrl,
  lockupDark: otarieLockupDarkUrl,
  mark: otarieMarkUrl,
  symbol: otarieSymbolUrl,
};

export function BrandMark({ size = 36, className = "", style, ...props }) {
  return (
    <img
      src={otarieMarkUrl}
      alt="OtaBill"
      className={className}
      style={{ width: size, height: size, display: "block", ...style }}
      {...props}
    />
  );
}

export function BrandLockup({ dark = false, height = 52, className = "", style, ...props }) {
  return (
    <img
      src={dark ? otarieLockupDarkUrl : otarieLockupUrl}
      alt="OtaBill"
      className={className}
      style={{ height, width: "auto", display: "block", ...style }}
      {...props}
    />
  );
}

// Lettrage « otabill » seul, en couleur du texte courant (suit le thème clair/sombre).
export function BrandWordmark({ height = 18, className = "", style, ...props }) {
  const vb = `0 -170 ${WORDMARK_WIDTH} 174`;
  return (
    <svg
      viewBox={vb}
      height={height}
      width={(height * WORDMARK_WIDTH) / 174}
      role="img"
      aria-label="OtaBill"
      className={className}
      style={{ display: "block", fill: "currentColor", ...style }}
      {...props}
    >
      {WORDMARK_PATHS.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
