import * as React from "react";

/** Tooltip — hover/focus label. Keep content to a few words. */
export interface TooltipProps extends React.HTMLAttributes<HTMLSpanElement> {
  content: React.ReactNode;
  /** @default "top" */
  side?: "top" | "bottom";
}
export function Tooltip(props: TooltipProps): JSX.Element;
