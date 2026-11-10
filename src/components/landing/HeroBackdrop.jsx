import React, { useEffect, useRef } from "react";

/**
 * HeroBackdrop — fond animé, très sobre, du cadre du héros.
 *
 * Mosaïque de cases qui respirent lentement ; la case survolée s'allume en
 * rouge puis s'éteint doucement, ce qui laisse une traîne derrière le curseur.
 *
 * Canvas 2D (aucune dépendance), en pause hors écran, figé si l'utilisateur a
 * demandé moins d'animations.
 */

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hexRgb = (h) => { const n = parseInt(h.replace("#", "").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixRgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

function readColors(el) {
  const cs = getComputedStyle(el);
  const g = (n, f) => (cs.getPropertyValue(n).trim() || f);
  return {
    brand: hexRgb(g("--brand", "#DA291C")),
    subtle: hexRgb(g("--brand-subtle-2", "#FDE1DE")),
    tile: hexRgb(g("--gray-100", "#EEF1F4")),
  };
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

export function HeroBackdrop() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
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
      drawCases(ctx, w, h, now / 1000, pointer, C, state);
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
  }, []);

  return <canvas ref={canvasRef} className="otb-backdrop" aria-hidden="true" />;
}
