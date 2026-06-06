import * as React from "react";

/** Badge — compact status / category pill. Use `ai` for Otarie-generated items. */
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** @default "neutral" */
  variant?: "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "ai" | "outline";
  /** @default "md" */
  size?: "sm" | "md";
  /** Leading status dot. */
  dot?: boolean;
  /** Leading icon node (12px). */
  icon?: React.ReactNode;
}
export function Badge(props: BadgeProps): JSX.Element;
