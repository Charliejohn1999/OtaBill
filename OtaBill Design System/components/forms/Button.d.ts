import * as React from "react";

/**
 * Button — primary action control for OtaBill. Use `ai` variant only for
 * Otarie IA actions (generate, draft, ask).
 *
 * @startingPoint section="Forms" subtitle="Primary / secondary / ghost / danger / AI buttons with icons, sizes, loading" viewport="560x240"
 */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. @default "primary" */
  variant?: "primary" | "secondary" | "ghost" | "danger" | "ai";
  /** @default "md" */
  size?: "sm" | "md" | "lg";
  /** Icon node rendered before the label (16px). */
  iconLeft?: React.ReactNode;
  /** Icon node rendered after the label (16px). */
  iconRight?: React.ReactNode;
  /** Show a spinner and disable interaction. @default false */
  loading?: boolean;
  /** Stretch to container width. @default false */
  fullWidth?: boolean;
  /** Render as another element/component (e.g. "a"). @default "button" */
  as?: any;
}

export function Button(props: ButtonProps): JSX.Element;
