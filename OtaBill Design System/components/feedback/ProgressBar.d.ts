import * as React from "react";

/** ProgressBar — determinate or indeterminate. Use `ai` tone for Otarie generation. */
export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 0–100. Ignored when `indeterminate`. */
  value?: number;
  /** @default "brand" */
  tone?: "brand" | "ai" | "success" | "warning";
  /** @default "md" */
  size?: "sm" | "md" | "lg";
  indeterminate?: boolean;
}
export function ProgressBar(props: ProgressBarProps): JSX.Element;
