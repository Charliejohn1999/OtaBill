import * as React from "react";

/** IconButton — square, icon-only control for toolbars and dense rows. */
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** @default "ghost" */
  variant?: "ghost" | "solid" | "outline";
  /** @default "md" */
  size?: "sm" | "md" | "lg";
  /** Required for accessibility. */
  "aria-label": string;
}

export function IconButton(props: IconButtonProps): JSX.Element;
