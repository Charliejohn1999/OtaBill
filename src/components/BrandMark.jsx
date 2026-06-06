import React from "react";
import otarieLockupUrl from "../../OtaBill Design System/assets/logo/otarie-lockup.svg";
import otarieLockupDarkUrl from "../../OtaBill Design System/assets/logo/otarie-lockup-dark.svg";
import otarieMarkUrl from "../../OtaBill Design System/assets/logo/otarie-mark.svg";

export const BRAND_ASSETS = {
  lockup: otarieLockupUrl,
  lockupDark: otarieLockupDarkUrl,
  mark: otarieMarkUrl,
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
