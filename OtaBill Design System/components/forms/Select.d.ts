import * as React from "react";

/** Select — native select styled to match OtaBill inputs, with a custom chevron. */
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** @default "md" */
  size?: "sm" | "md";
}

export function Select(props: SelectProps): JSX.Element;
