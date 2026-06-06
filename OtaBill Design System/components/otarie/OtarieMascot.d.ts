import * as React from "react";

/**
 * OtarieMascot — the Otarie IA brand character (full figure or head/bust).
 *
 * A premium, soft-gradient vector sea lion with expressive states. Unlike the
 * abstract <OtarieOrb>, this is the literal mascot: round head, big eyes,
 * flippers, whiskers. Reserve it for brand moments — onboarding, empty states,
 * success screens, the AI workspace, loaders — not as generic decoration.
 *
 * @startingPoint section="Otarie IA" subtitle="The Otarie brand character — 6 states, full body or head/bust" viewport="360x300"
 */
export interface OtarieMascotProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** Rendered width in px (height scales with the art). @default 160 */
  size?: number;
  /**
   * Expression / activity state.
   * - `idle` — calm, breathing, occasional blink
   * - `thinking` — looks up, head tilt, thought bubble
   * - `working` — focused at a small screen, light typing motion
   * - `generating` — assembles a block with an integrated progress bar + sparks
   * - `success` — happy eyes, confident bounce, sparkles
   * - `error` — puzzled but reassuring, floating "?"
   * @default "idle"
   */
  state?: "idle" | "thinking" | "working" | "generating" | "success" | "error";
  /** `full` = whole figure; `head` = head + shoulders bust. @default "full" */
  variant?: "full" | "head";
  /** Head/bust only: raise one flipper in a hello wave. @default false */
  wave?: boolean;
}

export function OtarieMascot(props: OtarieMascotProps): JSX.Element;
