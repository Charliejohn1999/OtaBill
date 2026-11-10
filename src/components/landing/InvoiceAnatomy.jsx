import React, { useEffect, useRef, useState } from "react";

/**
 * InvoiceAnatomy — section 3D procédurale de la landing.
 *
 * Une facture OtaBill (QR-facture suisse) construite entièrement en three.js :
 * aucune image ni modèle. Une boucle de 16 s la démonte couche par couche,
 * fait sortir les modules du QR, appose le tampon « Payée » puis la referme.
 *
 * Règle : tout (pose, caméra, étiquettes, HUD) dérive d'un seul temps `t`,
 * donc le rail de lecture se déplace sans à-coup dans les deux sens.
 * three.js est chargé à la demande quand la section approche de l'écran.
 */

const DUR = 16;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const TR = {
  expl:  [[0, 0], [2.2, 0], [3.8, 1], [7.4, 1], [8.6, 0]],
  qr:    [[8.4, 0], [9.4, 1], [11.2, 1], [12, 0]],
  stamp: [[0, 1], [1.4, 0], [12.1, 0], [12.9, 1], [16, 1]],
  az:    [[0, -0.42], [3.8, -0.78], [7.4, -0.12], [8.6, -0.2], [9.4, 0.28], [11.2, 0.12], [12.9, -0.25], [16, -0.42]],
  el:    [[0, 0.32], [3.8, 0.5], [7.4, 0.42], [9.4, 0.18], [11.2, 0.24], [12.9, 0.36], [16, 0.32]],
  dist:  [[0, 8.6], [3.8, 9.8], [7.4, 9.6], [9.4, 6.4], [11.2, 6.6], [12.9, 8.2], [16, 8.6]],
  ty:    [[0, 0], [8.6, 0], [9.4, -0.85], [11.2, -0.85], [12.4, 0]],
  tx:    [[0, 0], [8.6, 0], [9.4, -0.25], [11.2, -0.25], [12.4, 0]],
};
const sample = (k, t) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {
    const a = k[i - 1], b = k[i];
    return b[0] === a[0] ? b[1] : mix(a[1], b[1], ease((t - a[0]) / (b[0] - a[0])));
  }
  return k[k.length - 1][1];
};

const SECT = [
  { t: 0, b: "Assemblée", m: "Facture émise", s: "F-2026-031 · 5 couches", status: "Émise", layers: "5 / 5", lab: [] },
  { t: 2.2, b: "Éclatée", m: "Vue éclatée", s: "Chaque couche vérifiée", status: "Émise", layers: "5 / 5", lab: ["header", "client", "lines", "totals", "qr"] },
  { t: 8.4, b: "QR-facture", m: "QR-facture", s: "Swiss QR Code · ISO 20022", status: "Envoyée", layers: "QR", lab: ["qrRef", "cross", "slip"] },
  { t: 12.1, b: "Payée", m: "Paiement reçu", s: "Rapprochement automatique", status: "Payée", layers: "5 / 5", lab: ["stamp", "totals"] },
];
const secAt = (t) => { let s = SECT[0]; for (const x of SECT) if (t >= x.t) s = x; return s; };

const LABELS = {
  header: ["En-tête", "Logo, IDE et coordonnées", -1],
  client: ["Client", "Adresse de facturation", -1],
  lines: ["Lignes", "Quantités, unités, prix", 1],
  totals: ["Totaux", "TVA 8,1 % calculée", 1],
  qr: ["Section paiement", "Récépissé et QR-facture", -1],
  qrRef: ["Référence QR", "27 chiffres, contrôle modulo 10", 1],
  cross: ["Croix suisse", "7 × 7 mm, au centre", -1],
  slip: ["Récépissé", "Détaché à la perforation", -1],
  stamp: ["Statut", "Payée le 28 nov.", 1],
};

function cssColor(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

export function InvoiceAnatomy() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const tagsRef = useRef(null);
  const ctl = useRef({ playing: true, t: 0, seek: null });
  const [hud, setHud] = useState({ sec: SECT[0], t: 0, playing: true, failed: false });

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    let disposed = false;
    let cleanup = () => {};
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { ctl.current.playing = false; ctl.current.t = 5; }

    const start = async () => {
      let THREE, RoomEnvironment;
      try {
        THREE = await import("three");
        ({ RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js"));
      } catch {
        if (!disposed) setHud((h) => ({ ...h, failed: true }));
        return;
      }
      if (disposed) return;
      cleanup = build(THREE, RoomEnvironment);
    };

    const build = (THREE, RoomEnvironment) => {
      const canvas = canvasRef.current;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        setHud((h) => ({ ...h, failed: true }));
        return () => {};
      }
      const col = (n, f) => new THREE.Color(cssColor(wrap, n, f));
      const C = {
        paper: col("--surface", "#FFFFFF"),
        ink: col("--ota-navy-900", "#0E1F3D"),
        line: col("--gray-200", "#DCE1E7"),
        muted: col("--gray-300", "#C3CAD2"),
        brand: col("--brand", "#0E9C8A"),
        coral: col("--coral-500", "#FF7A5C"),
        pink: col("--pink-500", "#FF5470"),
        sky: col("--sky-500", "#22B8E6"),
      };

      renderer.setClearColor(0, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.7;
      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

      const key = new THREE.DirectionalLight(0xffffff, 2.1);
      key.position.set(4, 7, 9);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
      key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
      scene.add(key, key.target);
      const fill = new THREE.DirectionalLight(C.sky, 0.45); fill.position.set(-6, -2, 4); scene.add(fill);

      const M = {
        paper: new THREE.MeshPhysicalMaterial({ color: C.paper, roughness: 0.55, clearcoat: 0.2 }),
        ink: new THREE.MeshPhysicalMaterial({ color: C.ink, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 }),
        line: new THREE.MeshStandardMaterial({ color: C.line, roughness: 0.6 }),
        muted: new THREE.MeshStandardMaterial({ color: C.muted, roughness: 0.6 }),
        brand: new THREE.MeshPhysicalMaterial({ color: C.brand, roughness: 0.3, clearcoat: 0.7, emissive: C.brand, emissiveIntensity: 0.08 }),
        coral: new THREE.MeshPhysicalMaterial({ color: C.coral, roughness: 0.3, clearcoat: 0.6, emissive: C.pink, emissiveIntensity: 0.12 }),
        glass: new THREE.MeshPhysicalMaterial({ color: C.paper, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
      };
      const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

      const rounded = (w, h, r, depth) => {
        const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
        s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
        s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
        s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
        return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: Math.min(r * 0.4, 0.01), bevelSegments: 2, curveSegments: 8 });
      };
      const bar = (parent, w, h, x, y, mat, d = 0.014) => {
        const m = new THREE.Mesh(rounded(w, h, Math.min(h / 2, 0.03), d), mat); m.position.set(x + w / 2, y, 0.002); parent.add(shadowed(m)); return m;
      };

      // ---- facture (plan XY, normale +Z) ----
      const root = new THREE.Group(); scene.add(root);
      const W = 2.1, H = 2.97, L = -W / 2 + 0.18;
      const paper = shadowed(new THREE.Mesh(rounded(W, H, 0.06, 0.03), M.paper)); root.add(paper);
      const layer = () => { const g = new THREE.Group(); root.add(g); return g; };
      const anchors = {};
      const anchor = (name, parent, x, y, z = 0.05) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); anchors[name] = o; };

      // En-tête : tuile logo + balle, raison sociale, titre
      const header = layer();
      {
        const tile = shadowed(new THREE.Mesh(rounded(0.3, 0.3, 0.08, 0.05), M.ink)); tile.position.set(L + 0.15, 1.2, 0.002); header.add(tile);
        const ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 16), M.coral)); ball.position.set(L + 0.22, 1.28, 0.1); header.add(ball);
        bar(header, 0.62, 0.07, L + 0.4, 1.25, M.ink); bar(header, 0.44, 0.04, L + 0.4, 1.14, M.muted);
        bar(header, 0.5, 0.09, 0.37, 1.24, M.brand); bar(header, 0.5, 0.04, 0.37, 1.12, M.muted); bar(header, 0.36, 0.04, 0.51, 1.04, M.line);
      }
      anchor("header", header, L + 0.15, 1.2, 0.1);

      const client = layer();
      bar(client, 0.7, 0.05, L, 0.78, M.ink); bar(client, 0.56, 0.04, L, 0.68, M.muted); bar(client, 0.48, 0.04, L, 0.6, M.muted);
      bar(client, 0.42, 0.04, 0.45, 0.78, M.muted); bar(client, 0.3, 0.04, 0.57, 0.68, M.line);
      anchor("client", client, L + 0.3, 0.7);

      const lines = layer();
      {
        bar(lines, W - 0.36, 0.05, L, 0.36, M.line);
        for (let i = 0; i < 4; i++) {
          const y = 0.2 - i * 0.17;
          bar(lines, 0.66 + hash(i) * 0.3, 0.045, L, y, M.ink);
          bar(lines, 0.14, 0.045, 0.2, y, M.muted);
          bar(lines, 0.28, 0.045, W / 2 - 0.18 - 0.28, y, M.ink);
        }
      }
      anchor("lines", lines, W / 2 - 0.3, 0.1);

      const totals = layer();
      {
        const x0 = 0.12;
        bar(totals, 0.4, 0.04, x0, -0.5, M.muted); bar(totals, 0.3, 0.04, W / 2 - 0.48, -0.5, M.muted);
        bar(totals, 0.4, 0.04, x0, -0.6, M.muted); bar(totals, 0.3, 0.04, W / 2 - 0.48, -0.6, M.muted);
        const tw = W / 2 - 0.18 - x0 + 0.04; const tot = shadowed(new THREE.Mesh(rounded(tw, 0.16, 0.05, 0.03), M.brand)); tot.position.set(x0 - 0.04 + tw / 2, -0.76, 0.002); totals.add(tot);
      }
      anchor("totals", totals, W / 2 - 0.2, -0.76, 0.08);

      // Section paiement : perforation, récépissé, QR
      const qr = layer();
      const QY = -1.12, slipW = 0.62;
      {
        for (let i = 0; i < 34; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.006), M.muted); m.position.set(-W / 2 + 0.05 + i * 0.06, -0.92, 0.005); qr.add(m); }
        for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.035, 0.006), M.muted); m.position.set(-W / 2 + slipW, -0.98 - i * 0.06, 0.005); qr.add(m); }
      }
      const slip = new THREE.Group(); qr.add(slip);
      bar(slip, 0.4, 0.04, -W / 2 + 0.1, -1.02, M.ink); bar(slip, 0.36, 0.035, -W / 2 + 0.1, -1.12, M.muted); bar(slip, 0.3, 0.035, -W / 2 + 0.1, -1.2, M.muted); bar(slip, 0.38, 0.05, -W / 2 + 0.1, -1.36, M.ink);
      anchor("slip", slip, -W / 2 + 0.3, -1.2);
      anchor("qr", qr, -W / 2 + 0.3, -1.1);

      // QR : 25 × 25 modules instanciés, trois repères, croix suisse
      const QN = 25, QS = 0.52 / QN, qx0 = -W / 2 + slipW + 0.12, qy0 = QY + 0.26;
      const finder = (i, j) => { const f = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7; return f(0, 0) || f(QN - 7, 0) || f(0, QN - 7); };
      const finderOn = (i, j) => { const loc = (a, b) => { const x = i - a, y = j - b; return Math.max(Math.abs(x - 3), Math.abs(y - 3)) !== 2; }; if (i < 7 && j < 7) return loc(0, 0); if (i >= QN - 7 && j < 7) return loc(QN - 7, 0); return loc(0, QN - 7); };
      const cells = [];
      for (let i = 0; i < QN; i++) for (let j = 0; j < QN; j++) {
        const inCross = Math.abs(i - 12) <= 2 && Math.abs(j - 12) <= 2;
        if (inCross) continue;
        const on = finder(i, j) ? finderOn(i, j) : hash(i * 31 + j * 7) > 0.52;
        if (on) cells.push([i, j]);
      }
      const qrMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(QS * 0.94, QS * 0.94, 0.03), M.ink, cells.length);
      qrMesh.castShadow = true; qrMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); qrMesh.frustumCulled = false; qr.add(qrMesh);
      const crossG = new THREE.Group(); qr.add(crossG);
      {
        const cs = QS * 5;
        const sq = shadowed(new THREE.Mesh(new THREE.BoxGeometry(cs, cs, 0.04), M.ink)); crossG.add(sq);
        const a = new THREE.Mesh(new THREE.BoxGeometry(cs * 0.6, cs * 0.18, 0.05), M.paper), b = new THREE.Mesh(new THREE.BoxGeometry(cs * 0.18, cs * 0.6, 0.05), M.paper);
        crossG.add(a, b);
        crossG.position.set(qx0 + 12 * QS, qy0 - 12 * QS, 0.05);
      }
      anchor("cross", crossG, 0, 0, 0.05);
      anchor("qrRef", qr, qx0 + 0.58, QY + 0.1);
      bar(qr, 0.42, 0.04, qx0 + 0.6, QY + 0.2, M.ink); bar(qr, 0.36, 0.035, qx0 + 0.6, QY + 0.1, M.muted); bar(qr, 0.3, 0.035, qx0 + 0.6, QY + 0.02, M.muted); bar(qr, 0.28, 0.05, qx0 + 0.6, QY - 0.16, M.brand);

      // Tampon « Payée »
      const stamp = new THREE.Group(); root.add(stamp);
      {
        stamp.add(shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.026, 12, 64), M.coral)));
        stamp.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.01, 8, 64), M.coral));
        const ck = new THREE.Shape(); ck.moveTo(-0.13, 0); ck.lineTo(-0.04, -0.09); ck.lineTo(0.14, 0.1); ck.lineTo(0.1, 0.13); ck.lineTo(-0.04, -0.02); ck.lineTo(-0.09, 0.04); ck.closePath();
        stamp.add(shadowed(new THREE.Mesh(new THREE.ExtrudeGeometry(ck, { depth: 0.03, bevelEnabled: false }), M.coral)));
      }
      anchor("stamp", stamp, 0.24, 0.16, 0);
      const layers = [client, lines, totals, header, qr];
      const lift = [0.5, 0.9, 1.3, 1.75, 2.15];

      // Scène : anneaux fins et ombre portée
      const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.12 }));
      shadowPlane.position.z = -0.5; shadowPlane.receiveShadow = true; scene.add(shadowPlane);
      const rings = new THREE.Group(); scene.add(rings);
      const ringMat = new THREE.LineBasicMaterial({ color: C.muted, transparent: true, opacity: 0.6 });
      const dashMat = new THREE.LineDashedMaterial({ color: C.muted, transparent: true, opacity: 0.5, dashSize: 0.12, gapSize: 0.09 });
      const nodeM = new THREE.MeshBasicMaterial({ color: C.brand });
      [[2.6, 0.2, 0, 0], [3.4, -0.3, 0.2, 1], [4.3, 0.5, -0.2, 0]].forEach(([r, rx, rz, dash], i) => {
        const pts = []; for (let k = 0; k <= 160; k++) { const a = (k / 160) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), dash ? dashMat : ringMat);
        if (dash) l.computeLineDistances();
        const o = new THREE.Group(); o.rotation.set(rx, 0, rz); o.add(l); o.position.z = -0.3;
        for (let k = 0; k < 2; k++) { const a = k * 2.6 + i, n = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), nodeM); n.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); o.add(n); }
        rings.add(o);
      });

      // Étiquettes
      const tagsEl = tagsRef.current, svg = svgRef.current, MAXT = 5, tagEls = [];
      for (let i = 0; i < MAXT; i++) {
        const d = document.createElement("div"); d.className = "otb-anat__tag"; d.style.opacity = 0; tagsEl.append(d);
        const ln = document.createElementNS("http://www.w3.org/2000/svg", "line"), c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("r", 3); svg.append(ln, c); tagEls.push({ d, ln, c, key: "" });
      }

      let Wd = 1, Hd = 1;
      const resize = () => {
        Wd = wrap.clientWidth; Hd = wrap.clientHeight;
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
        renderer.setSize(Wd, Hd, false);
        camera.aspect = Wd / Hd; camera.updateProjectionMatrix();
        svg.setAttribute("viewBox", `0 0 ${Wd} ${Hd}`);
      };
      const ro = new ResizeObserver(resize); ro.observe(wrap); resize();

      // Orbite au glisser
      let orbitX = 0, orbitY = 0, ox = 0, oy = 0, drag = null;
      const down = (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.classList.add("is-drag"); };
      const move = (e) => { if (!drag) return; orbitX -= (e.clientX - drag[0]) * 0.006; orbitY = clamp(orbitY + (e.clientY - drag[1]) * 0.004, -0.6, 0.6); drag = [e.clientX, e.clientY]; };
      const up = () => { drag = null; canvas.classList.remove("is-drag"); };
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

      const S = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      const apply = (t) => {
        for (const k in TR) S[k] = sample(TR[k], t);
        const idle = Math.sin(t * 0.9) * 0.03;
        root.rotation.set(-0.18 + idle * 0.4, 0.06 * Math.sin(t * 0.5), 0.02 * Math.sin(t * 0.7));
        root.position.y = 0.06 * Math.sin(t * 1.1);
        layers.forEach((g, i) => {
          g.position.z = S.expl * lift[i];
          g.position.x = S.expl * (i % 2 ? 0.12 : -0.12);
          g.rotation.y = S.expl * (i % 2 ? -0.06 : 0.06);
        });
        paper.position.z = -0.045 - S.expl * 0.15;
        // QR : les modules sortent, tournent puis se rangent
        cells.forEach(([i, j], n) => {
          const h = hash(n * 3.1), h2 = hash(n * 7.7 + 1), k = S.qr;
          v.set(qx0 + i * QS + (i - 12) * QS * 1.6 * k, qy0 - j * QS - (j - 12) * QS * 1.6 * k, 0.015 + k * (0.25 + h * 0.9));
          e3.set(k * (h - 0.5) * 3, k * (h2 - 0.5) * 3, 0); q.setFromEuler(e3);
          m4.compose(v, q, one); qrMesh.setMatrixAt(n, m4);
        });
        qrMesh.instanceMatrix.needsUpdate = true;
        crossG.position.z = 0.02 + S.qr * 1.1; crossG.rotation.z = S.qr * Math.PI * 0.5;
        slip.position.x = -S.qr * 0.35; slip.rotation.z = S.qr * 0.08;
        // tampon
        const st = S.stamp;
        stamp.visible = st > 0.001;
        stamp.position.set(0.24 + (1 - st) * 0.5, 0.16 + (1 - st) * 0.3, 0.03 + S.expl * 1.4 + (1 - st) * 2.6);
        stamp.rotation.set(0, 0, -0.35 - (1 - st) * 1.2);
        stamp.scale.setScalar(mix(1.5, 1, st));
        rings.children.forEach((o, i) => { o.rotation.z = t * 0.04 * (i % 2 ? 1 : -1) + i; });
        // caméra
        ox += (orbitX - ox) * 0.1; oy += (orbitY - oy) * 0.1;
        const narrow = clamp(1.25 / camera.aspect, 1, 1.9);
        const az = S.az + ox, el = clamp(S.el + oy, -0.4, 1.1), d = S.dist * narrow;
        const tg = v.set(S.tx, S.ty, S.expl * 0.9);
        camera.position.set(tg.x + Math.sin(az) * Math.cos(el) * d, tg.y + Math.sin(el) * d * 0.6 - 0.4, tg.z + Math.cos(az) * Math.cos(el) * d);
        camera.lookAt(tg);
      };

      const tmp = new THREE.Vector3();
      const placeTags = (sec) => {
        const want = sec.lab;
        tagEls.forEach((e, i) => {
          const id = want[i];
          if (!id) { e.d.style.opacity = 0; e.ln.setAttribute("opacity", 0); e.c.setAttribute("opacity", 0); return; }
          const [title, sub, side] = LABELS[id];
          if (e.key !== id) { e.key = id; e.d.innerHTML = `<b></b>${title}<i>${sub}</i>`; }
          anchors[id].updateWorldMatrix(true, false);
          tmp.setFromMatrixPosition(anchors[id].matrixWorld).project(camera);
          const x = ((tmp.x + 1) / 2) * Wd, y = ((1 - tmp.y) / 2) * Hd;
          const left = side < 0 && Wd > 640;
          const lx = left ? Math.max(16, Math.min(x - 70, Wd * 0.26)) : Math.min(Wd - 16, Math.max(x + 70, Wd * 0.7));
          const ly = clamp(y, 40, Hd - 60);
          const w = e.d.offsetWidth;
          e.d.style.transform = `translate(${(left ? lx - w : lx) | 0}px,${(ly - 10) | 0}px)`;
          e.d.style.opacity = 1;
          e.ln.setAttribute("x1", x); e.ln.setAttribute("y1", y); e.ln.setAttribute("x2", left ? lx + 6 : lx - 6); e.ln.setAttribute("y2", ly);
          e.ln.setAttribute("opacity", 0.85); e.c.setAttribute("cx", x); e.c.setAttribute("cy", y); e.c.setAttribute("opacity", 1);
        });
      };

      let raf = 0, last = performance.now(), visible = true, lastSec = null, lastHudT = -1;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: "120px" });
      io.observe(wrap);
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const c = ctl.current;
        if (c.seek != null) { c.t = c.seek; c.seek = null; }
        if (visible) {
          if (c.playing) c.t = (c.t + dt) % DUR;
          apply(c.t);
          renderer.render(scene, camera);
          const sec = secAt(c.t);
          placeTags(sec);
          if (sec !== lastSec || Math.abs(c.t - lastHudT) > 0.1) {
            lastSec = sec; lastHudT = c.t;
            setHud({ sec, t: c.t, playing: c.playing, failed: false });
          }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
        tagEls.forEach((e) => { e.d.remove(); e.ln.remove(); e.c.remove(); });
        scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        Object.values(M).forEach((m) => m.dispose());
        pmrem.dispose(); renderer.dispose();
      };
    };

    // Chargement paresseux quand la section approche
    const pre = new IntersectionObserver(([en]) => { if (en.isIntersecting) { pre.disconnect(); start(); } }, { rootMargin: "600px" });
    pre.observe(wrap);
    return () => { disposed = true; pre.disconnect(); cleanup(); };
  }, []);

  const railRef = useRef(null);
  const scrubbing = useRef(false);
  const seekFromEvent = (e) => {
    const r = railRef.current.getBoundingClientRect();
    ctl.current.seek = clamp((e.clientX - r.left) / r.width, 0, 0.9999) * DUR;
  };
  const togglePlay = () => { ctl.current.playing = !ctl.current.playing; setHud((h) => ({ ...h, playing: ctl.current.playing })); };
  const jump = (s) => { ctl.current.seek = s.t + (s.t ? 1.7 : 0.4); };
  const { sec, t, playing, failed } = hud;
  const pct = (t / DUR) * 100;
  const amount = sec.status === "Payée" ? "CHF 0.00" : "CHF 4 860.00";

  return (
    <section id="anatomie" className="otb-anat">
      <div className="otb-anat__head">
        <div className="otb-anat__eyebrow">Sous le capot</div>
        <h2 className="otb-anat__title">Anatomie d'une facture OtaBill</h2>
        <p className="otb-anat__lead">Chaque document est assemblé, vérifié et suivi pièce par pièce, jusqu'au paiement. Faites glisser pour tourner autour.</p>
      </div>
      <div className="otb-anat__stage">
        <div ref={wrapRef} className="otb-anat__view">
          <canvas ref={canvasRef} className="otb-anat__gl" aria-label="Facture OtaBill en 3D, vue éclatée animée" role="img" />
          <svg ref={svgRef} className="otb-anat__leaders" aria-hidden="true" />
          <div ref={tagsRef} className="otb-anat__tags" aria-hidden="true" />
          {failed && <div className="otb-anat__fallback">Aperçu 3D indisponible sur cet appareil.</div>}

          <div className="otb-anat__meta otb-anat__meta--tl">
            <span>Document</span><b>F-2026-031</b>
          </div>
          <div className="otb-anat__meta otb-anat__meta--tr">
            <div><span>Statut</span><b><i className={sec.status === "Payée" ? "is-paid" : ""} />{sec.status}</b></div>
            <div><span>Solde</span><b>{amount}</b></div>
            <div><span>Couches</span><b>{sec.layers}</b></div>
          </div>
          <div className="otb-anat__mode">
            <span>Étape</span>
            <strong>{sec.m}</strong>
            <span>{sec.s}</span>
          </div>
        </div>

        <div className="otb-anat__bar">
          <button type="button" className="otb-anat__play" onClick={togglePlay} aria-label={playing ? "Mettre en pause" : "Lire"}>
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d={playing ? "M2 1h3v10H2zM7 1h3v10H7z" : "M3 1l8 5-8 5z"} /></svg>
          </button>
          <div className="otb-anat__rail-wrap">
            <div
              ref={railRef}
              className="otb-anat__rail"
              role="slider"
              tabIndex={0}
              aria-label="Chronologie"
              aria-valuemin={0}
              aria-valuemax={DUR}
              aria-valuenow={Math.round(t)}
              onPointerDown={(e) => { scrubbing.current = true; e.currentTarget.setPointerCapture(e.pointerId); seekFromEvent(e); }}
              onPointerMove={(e) => { if (scrubbing.current) seekFromEvent(e); }}
              onPointerUp={() => { scrubbing.current = false; }}
              onPointerCancel={() => { scrubbing.current = false; }}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") ctl.current.seek = (t + 0.5) % DUR;
                if (e.key === "ArrowLeft") ctl.current.seek = (t - 0.5 + DUR) % DUR;
              }}
            >
              <div className="otb-anat__track" />
              <div className="otb-anat__fill" style={{ width: `${pct}%` }} />
              {SECT.slice(1).map((s) => <em key={s.t} style={{ left: `${(s.t / DUR) * 100}%` }} />)}
              <div className="otb-anat__knob" style={{ left: `${pct}%` }} />
            </div>
            <div className="otb-anat__steps">
              {SECT.map((s) => (
                <button key={s.t} type="button" className={s === sec ? "is-on" : ""} onClick={() => jump(s)}>{s.b}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
