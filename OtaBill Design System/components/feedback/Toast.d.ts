import * as React from "react";

/** Toast — transient notification. Use `ai` tone for Otarie completions. */
export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  /** @default "success" */
  tone?: "success" | "danger" | "info" | "ai";
  title?: React.ReactNode;
  message?: React.ReactNode;
  /** Override the default tone icon. */
  icon?: React.ReactNode;
  onClose?: () => void;
}
export function Toast(props: ToastProps): JSX.Element;
