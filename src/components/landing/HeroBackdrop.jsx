import React, { useEffect, useRef } from "react";

/**
 * HeroBackdrop — fond animé, très sobre, du cadre du héros.
 *
 * Quatre propositions, à comparer avec `?fond=` dans l'URL :
 *   points (défaut) — la grille de points s'allume en rouge sous le curseur,
 *                      une onde lente part du centre toutes les quelques secondes ;
 *   aurore           — trois halos flous (rouge, ambre, marine) dérivent lentement ;
 *   relief           — courbes de niveau qui ondulent, le curseur les fait plier ;
 *   cases            — mosaïque de cases qui respirent, la case survolée s'allume.
 *
 * Tout est dessiné en canvas 2D (aucune dépendance), en pause hors écran, et figé
 * si l'utilisateur a demandé moins d'animations.
 */

export const BACKDROPS = ["points", "aurore", "relief", "cases"];

export function backdropFromUrl() {
  if (typeof window === "undefined") return "points";
  const v = new URLSearchParams(window.location.search).get("fond");
  return BACKDROPS.includes(v) ? v : "points";
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hexRgb = (h) => { const n = parseInt(h.replace("#", "").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixRgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

function readColors(el) {
  const cs = getComputedStyle(el);
  const g = (n, f) => (cs.getPropertyValue(n).trim() || f);
  return {
    dot: hexRgb(g("--gray-300", "#C3CAD2")),
    line: hexRgb(g("--gray-200", "#DCE1E7")),
    brand: hexRgb(g("--brand", "#DA291C")),
    subtle: hexRgb(g("--brand-subtle-2", "#FDE1DE")),
    tile: hexRgb(g("--gray-100", "#EEF1F4")),
  };
}

// ---------- dessinateurs : (ctx, w, h, t, pointer, C) ----------
function drawPoints(ctx, w, h, t, p, C) {
  const S = 24, cx = w / 2, cy = h * 0.46, maxD = Math.hypot(w, h) / 2;
  const period = 7, age = (t % period) / period, waveR = age * maxD * 1.25, waveA = 1 - age;
  for (let y = S / 2; y < h; y += S) {
    for (let x = S / 2; x < w; x += S) {
      const dc = Math.hypot((x - cx) / (w * 0.42), (y - cy) / (h * 0.34));
      const keep = 0.25 + 0.75 * smooth(0.55, 1.15, dc);
      let k = 0;
      if (p.on) { const d = Math.hypot(x - p.x, y - p.y); k = Math.exp(-(d * d) / (2 * 70 * 70)); }
      const d0 = Math.hypot(x - cx, y - cy);
      const wv = Math.exp(-((d0 - waveR) ** 2) / (2 * 26 * 26)) * waveA * 0.55;
      const b = Math.max(k, wv);
      ctx.globalAlpha = clamp((0.75 + b) * keep);
      ctx.fillStyle = mixRgb(C.dot, C.brand, clamp(b * 1.2));
      ctx.beginPath(); ctx.arc(x, y, 1.15 + b * 1.9, 0, 6.2832); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRelief(ctx, w, h, t, p, C) {
  const cell = 10, nx = Math.ceil(w / cell) + 1, ny = Math.ceil(h / cell) + 1;
  const f = new Float32Array(nx * ny), tt = t * 0.12;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * cell, y = j * cell;
    let v = Math.sin(x * 0.0062 + tt) + Math.sin(y * 0.0091 - tt * 0.8) + 0.8 * Math.sin((x + y) * 0.0047 + tt * 0.6) + 0.6 * Math.sin(Math.hypot(x - w * 0.3, y - h * 0.8) * 0.011 - tt);
    if (p.on) { const d = Math.hypot(x - p.x, y - p.y); v += 1.4 * Math.exp(-(d * d) / (2 * 90 * 90)); }
    f[j * nx + i] = v;
  }
  const levels = [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1, 2.8];
  ctx.lineWidth = 1;
  levels.forEach((L, li) => {
    const accent = li === 5;
    ctx.strokeStyle = accent ? mixRgb(C.brand, C.brand, 0) : mixRgb(C.line, C.dot, 0.35);
    ctx.globalAlpha = accent ? 0.45 : 0.9;
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = f[j * nx + i], b = f[j * nx + i + 1], c = f[(j + 1) * nx + i + 1], d = f[(j + 1) * nx + i];
      const idx = (a > L) | ((b > L) << 1) | ((c > L) << 2) | ((d > L) << 3);
      if (idx === 0 || idx === 15) continue;
      const x = i * cell, y = j * cell, lerp = (u, v2) => (L - u) / (v2 - u);
      const T = [x + cell * lerp(a, b), y], R = [x + cell, y + cell * lerp(b, c)], B = [x + cell * lerp(d, c), y + cell], Lf = [x, y + cell * lerp(a, d)];
      const seg = { 1: [Lf, T], 2: [T, R], 3: [Lf, R], 4: [R, B], 5: [Lf, T, R, B], 6: [T, B], 7: [Lf, B], 8: [B, Lf], 9: [B, T], 10: [T, R, B, Lf], 11: [B, R], 12: [R, Lf], 13: [R, T], 14: [T, Lf] }[idx];
      for (let s = 0; s < seg.length; s += 2) { ctx.moveTo(seg[s][0], seg[s][1]); ctx.lineTo(seg[s + 1][0], seg[s + 1][1]); }
    }
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function drawCases(ctx, w, h, t, p, C, state) {
  const S = 72, G = 6, cols = Math.ceil(w / S), rows = Math.ceil(h / S);
  const ox = (w - cols * S) / 2;
  if (!state.heat || state.heat.length !== cols * rows) state.heat = new Float32Array(cols * rows);
  const hi = p.on ? Math.floor((p.x - ox) / S) : -1, hj = p.on ? Math.floor(p.y / S) : -1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    state.heat[k] = i === hi && j === hj ? 1 : state.heat[k] * 0.955;
    const x = ox + i * S + G / 2, y = j * S + G / 2, s = S - G;
    const cx = (x + s / 2 - w / 2) / (w * 0.4), cy = (y + s / 2 - h * 0.46) / (h * 0.36);
    const edge = smooth(0.7, 1.25, Math.hypot(cx, cy));
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.6 + i * 1.7 + j * 2.3 + Math.sin(i * 0.9 - j * 0.6) * 3);
    const base = edge * (0.25 + 0.55 * breathe * breathe);
    const heat = state.heat[k];
    if (base < 0.02 && heat < 0.02) continue;
    ctx.globalAlpha = clamp(base * 0.9 + heat * 0.85);
    ctx.fillStyle = mixRgb(C.tile, C.subtle, clamp(heat + breathe * edge * 0.35));
    ctx.beginPath(); ctx.roundRect(x, y, s, s, 12); ctx.fill();
    if (heat > 0.05) { ctx.globalAlpha = heat * 0.6; ctx.strokeStyle = mixRgb(C.brand, C.brand, 0); ctx.lineWidth = 1; ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
}

const DRAW = { points: drawPoints, relief: drawRelief, cases: drawCases };

export function HeroBackdrop({ variant = "points" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (variant === "aurore") return undefined;
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const draw = DRAW[variant];
    const C = readColors(host);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = {}, pointer = { x: 0, y: 0, on: false };
    let w = 1, h = 1, raf = 0, visible = true;

    const resize = () => {
      const r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) frame(performance.now());
    };
    const frame = (now) => {
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h, now / 1000, pointer, C, state);
    };
    const loop = (now) => { if (visible) frame(now); raf = requestAnimationFrame(loop); };
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
      pointer.on = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
    };
    const onLeave = () => { pointer.on = false; };

    const ro = new ResizeObserver(resize); ro.observe(host); resize();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(host);
    addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    if (!reduced) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave);
    };
  }, [variant]);

  if (variant === "aurore") {
    return (
      <div className="otb-backdrop otb-backdrop--aurore" aria-hidden="true">
        <i className="otb-aurore otb-aurore--a" />
        <i className="otb-aurore otb-aurore--b" />
        <i className="otb-aurore otb-aurore--c" />
      </div>
    );
  }
  return <canvas ref={canvasRef} className={`otb-backdrop otb-backdrop--${variant}`} aria-hidden="true" />;
}
