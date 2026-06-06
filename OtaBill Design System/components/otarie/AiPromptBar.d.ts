import * as React from "react";

/**
 * AiPromptBar — the Otarie IA composer. A focus-glowing input with the mascot
 * orb on the left and a gradient send button. Use as the entry point to any AI flow.
 *
 * @startingPoint section="Otarie IA" subtitle="AI composer input with mascot orb and gradient send" viewport="640x140"
 */
export interface AiPromptBarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "onSubmit"> {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  placeholder?: string;
  /** Pass an <OtarieOrb/> node to render on the left. */
  orb?: React.ReactNode;
  disabled?: boolean;
}
export function AiPromptBar(props: AiPromptBarProps): JSX.Element;
