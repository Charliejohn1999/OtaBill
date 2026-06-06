import * as React from "react";

/**
 * Input — single-line text field with optional label, hint, error and affix icons.
 *
 * @startingPoint section="Forms" subtitle="Labelled text field with hint, error and icon states" viewport="420x320"
 */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Field label rendered above the control. */
  label?: React.ReactNode;
  /** Helper text below the field. */
  hint?: React.ReactNode;
  /** Error message — turns the field red and overrides `hint`. */
  error?: React.ReactNode;
  /** Show a required asterisk on the label. */
  required?: boolean;
  /** Leading icon (16px). */
  iconLeft?: React.ReactNode;
  /** Trailing icon (16px). */
  iconRight?: React.ReactNode;
  /** @default "md" */
  size?: "sm" | "md" | "lg";
}

export function Input(props: InputProps): JSX.Element;
