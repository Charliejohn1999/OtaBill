import React from "react";

/**
 * OtarieOrb — the visual presence of Otarie IA, OtaBill's AI copilot.
 * An abstract, premium "intelligence orb" — never a face, never cartoonish.
 * It breathes while idle, spins a thin ring while thinking, and radiates a
 * pulsing glow + orbiting spark while generating.
 */

const KEYFRAME_ID = "otabill-otarie-keyframes";
const KEYFRAMES = `
@keyframes otarie-breathe { 0%,100% { transform: scale(1); } 50% { transform: scale(1.045); } }
@keyframes otarie-drift   { 0%,100% { transform: translate(0,0); } 50% { transform: translate(8%, 6%); } }
@keyframes otarie-spin    { to { transform: rotate(360deg); } }
@keyframes otarie-glow    { 0%,100% { opacity: .55; transform: scale(1); } 50% { opacity: 1; transform: scale(1.18); } }
@keyframes otarie-orbit   { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce){
  [data-otarie] *{ animation: none !important; }
}
`;

function useKeyframes() {
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById(KEYFRAME_ID)) return;
    const el = document.createElement("style");
    el.id = KEYFRAME_ID;
    el.textContent = KEYFRAMES;
    document.head.appendChild(el);
  }, []);
}

export function OtarieOrb({
  size = 48,
  state = "idle",         // 'idle' | 'thinking' | 'generating' | 'happy'
  glow = true,
  style,
  ...rest
}) {
  useKeyframes();

  const thinking = state === "thinking";
  const generating = state === "generating";
  const animated = thinking || generating || state === "idle";

  const breatheDur = generating ? "1.6s" : thinking ? "2.2s" : "3.4s";

  return (
    <div
      data-otarie={state}
      role="img"
      aria-label="Otarie IA"
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "inline-grid",
        placeItems: "center",
        flex: "none",
        ...style,
      }}
      {...rest}
    >
      {/* Ambient glow */}
      {glow && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: `-${Math.round(size * 0.28)}px`,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,122,92,.55) 0%, rgba(255,84,112,.18) 45%, transparent 70%)",
            filter: "blur(2px)",
            animation: generating
              ? "otarie-glow 1.6s var(--ease-breathe, ease-in-out) infinite"
              : "none",
            opacity: generating ? 1 : 0.7,
          }}
        />
      )}

      {/* Thinking / generating ring */}
      {(thinking || generating) && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: `-${Math.round(size * 0.12)}px`,
            borderRadius: "50%",
            background:
              "conic-gradient(from 0deg, transparent 0deg, transparent 250deg, #FF9E6B 300deg, #FF5470 350deg, transparent 360deg)",
            WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.06)}px), #000 calc(100% - ${Math.max(2, size * 0.06)}px))`,
            mask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.06)}px), #000 calc(100% - ${Math.max(2, size * 0.06)}px))`,
            animation: `otarie-spin ${generating ? "0.9s" : "1.5s"} linear infinite`,
          }}
        />
      )}

      {/* The orb */}
      <span
        aria-hidden="true"
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          background:
            "radial-gradient(circle at 34% 30%, #FFD2B8 0%, #FF9E6B 32%, #FF6B5E 62%, #FF4F73 100%)",
          boxShadow:
            "inset 0 -" + Math.round(size * 0.12) + "px " + Math.round(size * 0.22) + "px rgba(180,30,70,.45), inset 0 " + Math.round(size * 0.06) + "px " + Math.round(size * 0.12) + "px rgba(255,255,255,.35)",
          animation: animated ? `otarie-breathe ${breatheDur} var(--ease-breathe, ease-in-out) infinite` : "none",
        }}
      >
        {/* Specular highlight */}
        <span
          style={{
            position: "absolute",
            left: "20%",
            top: "16%",
            width: "34%",
            height: "26%",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,.9) 0%, transparent 70%)",
            animation: animated ? `otarie-drift ${breatheDur} var(--ease-breathe, ease-in-out) infinite` : "none",
          }}
        />
      </span>

      {/* Orbiting spark while generating */}
      {generating && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            animation: "otarie-orbit 2.4s linear infinite",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: "-6%",
              left: "50%",
              width: Math.max(3, size * 0.1),
              height: Math.max(3, size * 0.1),
              marginLeft: -(Math.max(3, size * 0.1) / 2),
              borderRadius: "50%",
              background: "#FFE7D6",
              boxShadow: "0 0 8px 1px rgba(255,180,140,.9)",
            }}
          />
        </span>
      )}
    </div>
  );
}
