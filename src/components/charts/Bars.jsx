import React from "react";

export function Bars({ data, height = 40, color = "var(--accent-from)" }) {
  const max = Math.max(...data) || 1;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height }}>
      {data.map((v, i) => (
        <div key={i} style={{
          flex: 1, height: `${(v / max) * 100}%`, minHeight: 3, borderRadius: 3,
          background: i === data.length - 1 ? "var(--accent-grad)" : color, opacity: i === data.length - 1 ? 1 : 0.28,
          transition: "height .6s var(--ease)"
        }}/>
      ))}
    </div>
  );
}
