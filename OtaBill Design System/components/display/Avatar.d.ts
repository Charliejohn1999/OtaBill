import * as React from "react";

/** Avatar — user/client image or auto-colored initials with optional status dot. */
export interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Display name — drives initials and the deterministic gradient. */
  name?: string;
  /** Image URL; falls back to initials when absent. */
  src?: string;
  /** @default "md" */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** Presence indicator. */
  status?: "online" | "busy" | "away";
}
export function Avatar(props: AvatarProps): JSX.Element;
