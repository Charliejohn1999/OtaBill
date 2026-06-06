import * as React from "react";

/**
 * Card — the primary surface container. Compose dashboards, panels and lists
 * from cards rather than heavy tables.
 *
 * @startingPoint section="Surfaces" subtitle="Content card with header, body, footer and elevation/padding options" viewport="420x260"
 */
export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  /** Header title (string renders styled; node renders as-is). */
  title?: React.ReactNode;
  /** Right-aligned header actions. */
  actions?: React.ReactNode;
  /** Footer content (sunken bar). */
  footer?: React.ReactNode;
  /** @default "sm" */
  elevation?: "flat" | "sm" | "raised";
  /** @default "md" */
  padding?: "none" | "sm" | "md" | "lg";
  /** Hover lift + pointer. @default false */
  interactive?: boolean;
  as?: any;
}
export function Card(props: CardProps): JSX.Element;
