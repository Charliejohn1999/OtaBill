import * as React from "react";

/** Tag — removable chip for filters, recipients, labels. */
export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Optional leading color swatch. */
  color?: string;
  /** When provided, renders a remove (×) button. */
  onRemove?: () => void;
}
export function Tag(props: TagProps): JSX.Element;
