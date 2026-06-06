import * as React from "react";

/** Switch — binary toggle. Use for instant-apply settings (e.g. PDF options). */
export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  /** Optional trailing label. */
  label?: React.ReactNode;
  /** @default "md" */
  size?: "sm" | "md";
  disabled?: boolean;
}

export function Switch(props: SwitchProps): JSX.Element;
