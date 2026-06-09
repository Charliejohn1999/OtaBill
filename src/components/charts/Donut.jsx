import React, { useState, useEffect } from "react";

export function Donut({ segments, size = 132, thickness = 16, centerTop, centerSub }) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const id = setTimeout(() => setDrawn(true), 60); return () => clearTimeout(id); }, []);
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const R = (size - thickness) / 2;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="var(--chip-border)" strokeWidth={thickness}/>
        {segments.map((s, i) => {
          const frac = s.value / total;
          const dash = frac * C;
          const off = acc * C; acc += frac;
          return (
            <circle key={i} cx={size / 2} cy={size / 2} r={R} fill="none" stroke={s.color}
              strokeWidth={thickness} strokeLinecap="round"
              strokeDasharray={`${drawn ? dash : 0} ${C}`} strokeDashoffset={-off}
              style={{ transition: `stroke-dasharray .9s var(--ease) ${i * 0.12}s` }}/>
          );
        })}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontFamily: "var(--mono)", fontWeight: 700, fontSize: 24, letterSpacing: "-.04em", color: "var(--text-strong)" }}>{centerTop}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{centerSub}</div>
        </div>
      </div>
    </div>
  );
}
