import * as React from "react";

/**
 * Dialog — modal surface with overlay, title/description, body and footer actions.
 *
 * @startingPoint section="Feedback" subtitle="Modal dialog with title, body and footer actions" viewport="560x360"
 */
export interface DialogProps extends React.HTMLAttributes<HTMLDivElement> {
  /** @default true */
  open?: boolean;
  /** Close handler — also wired to overlay click and the × button. */
  onClose?: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Footer node, typically right-aligned buttons. */
  footer?: React.ReactNode;
  /** Max width in px or any CSS length. @default 480 */
  width?: number | string;
}
export function Dialog(props: DialogProps): JSX.Element;
