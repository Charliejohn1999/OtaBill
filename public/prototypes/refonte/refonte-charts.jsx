/* OtaBill Refonte — lightweight SVG charts (smooth curves, animated, on-brand). */
const { useState: _useState, useEffect: _useEffect, useRef: _useRef, useId: _useId } = React;

/* Catmull-Rom → cubic bezier smooth path through points [[x,y],...] */
function smoothPath(pts, t = 0.5) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + ((p2[0] - p0[0]) / 6) * t * 2;
    const c1y = p1[1] + ((p2[1] - p0[1]) / 6) * t * 2;
    const c2x = p2[0] - ((p3[0] - p1[0]) / 6) * t * 2;
    const c2y = p2[1] - ((p3[1] - p1[1]) / 6) * t * 2;
    d += ` C ${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/* Area + line chart. Fixed viewBox, scales to fill container (no measurement). */
function AreaChart({ data, labels, height = 190, accent = "var(--accent-from)", accent2 = "var(--accent-to)", showAxis = true }) {
  const uid = _useId().replace(/:/g, "");
  const [hover, setHover] = _useState(null);
  const [drawn, setDrawn] = _useState(false);
  _useEffect(() => { const id = setTimeout(() => setDrawn(true), 60); return () => clearTimeout(id); }, []);

  const VBW = 600;
  const padT = 14, padB = showAxis ? 24 : 8;
  const innerH = height - padT - padB;
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * VBW,
    padT + innerH - ((v - min) / span) * innerH * 0.82 - innerH * 0.09,
  ]);
  const line = smoothPath(pts);
  const area = `${line} L ${VBW},${padT + innerH} L 0,${padT + innerH} Z`;
  const xPct = (i) => (i / (data.length - 1)) * 100;

  return (
    <div style={{ width: "100%", position: "relative", height }}
      onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const frac = (e.clientX - r.left) / r.width;
        setHover(Math.max(0, Math.min(data.length - 1, Math.round(frac * (data.length - 1)))));
      }}>
      <svg width="100%" height={height} viewBox={`0 0 ${VBW} ${height}`} preserveAspectRatio="none"
        style={{ display: "block", position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id={"af" + uid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={accent2} stopOpacity="0.36"/>
            <stop offset="1" stopColor={accent} stopOpacity="0"/>
          </linearGradient>
          <linearGradient id={"al" + uid} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={accent}/><stop offset="1" stopColor={accent2}/>
          </linearGradient>
        </defs>
        {showAxis && [0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2={VBW} y1={padT + innerH * g} y2={padT + innerH * g}
            stroke="var(--hairline)" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
        ))}
        <path d={area} fill={`url(#af${uid})`} style={{ opacity: drawn ? 1 : 0, transition: "opacity .8s ease .25s" }}/>
        <path d={line} fill="none" stroke={`url(#al${uid})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ strokeDasharray: 2000, strokeDashoffset: drawn ? 0 : 2000, transition: "stroke-dashoffset 1.1s var(--ease)" }}/>
        {hover != null && (
          <line x1={pts[hover][0]} x2={pts[hover][0]} y1={padT} y2={padT + innerH} stroke="var(--accent-fg)"
            strokeOpacity=".4" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" style={{ pointerEvents: "none" }}/>
        )}
      </svg>
      {hover != null && (
        <div style={{ position: "absolute", left: xPct(hover) + "%", top: pts[hover][1], width: 13, height: 13, marginLeft: -6.5, marginTop: -6.5,
          borderRadius: "50%", background: "var(--accent-from)", border: "2.5px solid #fff", boxShadow: "0 2px 6px rgba(0,0,0,.3)", pointerEvents: "none" }} />
      )}
      {hover != null && (
        <div style={{
          position: "absolute", left: `clamp(44px, ${xPct(hover)}%, calc(100% - 44px))`, top: pts[hover][1] - 42,
          transform: "translateX(-50%)", pointerEvents: "none",
          background: "var(--text-strong)", color: "var(--bg-app)", fontFamily: "var(--mono)", fontSize: 11.5, fontWeight: 600,
          padding: "5px 9px", borderRadius: 8, whiteSpace: "nowrap", boxShadow: "0 6px 18px -6px rgba(0,0,0,.4)"
        }}>
          {labels ? labels[hover] + " · " : ""}{data[hover].toLocaleString("fr-FR")} €
        </div>
      )}
      {showAxis && labels && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "space-between",
          fontFamily: "var(--mono)", fontSize: 10.5, color: "var(--text-subtle)" }}>
          {labels.map((lb, i) => <span key={i}>{lb}</span>)}
        </div>
      )}
    </div>
  );
}

/* Donut — segments:[{label,value,color}] */
function Donut({ segments, size = 132, thickness = 16, centerTop, centerSub }) {
  const [drawn, setDrawn] = _useState(false);
  _useEffect(() => { const id = setTimeout(() => setDrawn(true), 60); return () => clearTimeout(id); }, []);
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

/* Mini sparkline bars */
function Bars({ data, height = 40, color = "var(--accent-from)" }) {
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

Object.assign(window, { AreaChart, Donut, Bars, smoothPath });
