import * as React from "react";

/**
 * OtarieOrb — the animated presence of Otarie IA, OtaBill's AI copilot.
 *
 * @startingPoint section="Otarie IA" subtitle="The AI mascot orb with idle / thinking / generating states" viewport="320x200"
 */
export interface OtarieOrbProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Pixel diameter of the orb. @default 48 */
  size?: number;
  /** Animation state. @default "idle" */
  state?: "idle" | "thinking" | "generating" | "happy";
  /** Render the ambient glow halo. @default true */
  glow?: boolean;
}

export function OtarieOrb(props: OtarieOrbProps): JSX.Element;
