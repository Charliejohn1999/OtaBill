import React, { useEffect } from "react";

const _I = ({ d, children, size = 20, sw = 1.75 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d ? <path d={d} /> : children}
  </svg>
);

export const Icons = {
  dashboard: (p) => <_I {...p}><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></_I>,
  clients: (p) => <_I {...p}><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6"/><path d="M17.5 14.4a5.5 5.5 0 0 1 3 5.1"/></_I>,
  devis: (p) => <_I {...p}><path d="M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"/><path d="M13 2.75V8.25h5.5"/><path d="M8 13h6M8 16.5h4"/></_I>,
  factures: (p) => <_I {...p}><path d="M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"/><path d="M8 8h6M8 11.5h6M8 15h3.5"/></_I>,
  paiements: (p) => <_I {...p}><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19"/><path d="M6 14.5h3"/></_I>,
  rapports: (p) => <_I {...p}><path d="M4 20V10M9.3 20V5M14.6 20v-7M20 20V8"/></_I>,
  apparence: (p) => <_I {...p}><path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.2 0 1.9-.9 1.9-1.9 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a3.8 3.8 0 0 0 3.8-3.8C20.8 6.4 16.9 3.2 12 3.2Z"/><circle cx="7.7" cy="11" r="1.05" fill="currentColor" stroke="none"/><circle cx="12" cy="7.8" r="1.05" fill="currentColor" stroke="none"/><circle cx="16.2" cy="10.6" r="1.05" fill="currentColor" stroke="none"/></_I>,
  parametres: (p) => <_I {...p}><circle cx="12" cy="12" r="3.1"/><path d="M12 2.6v2.2M12 19.2v2.2M21.4 12h-2.2M4.8 12H2.6M18.6 5.4l-1.6 1.6M7 17l-1.6 1.6M18.6 18.6 17 17M7 7 5.4 5.4"/></_I>,
  ia: (p) => <_I {...p}><path d="M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7L12 3.5Z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/></_I>,
  search: (p) => <_I {...p}><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></_I>,
  logout: (p) => <_I {...p}><path d="M14 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.5"/><path d="M10 12h10M17 9l3 3-3 3"/></_I>,
  collapse: (p) => <_I {...p}><path d="M4 6h16M4 12h16M4 18h16"/></_I>,
  chevron: (p) => <_I {...p}><path d="M9 6l6 6-6 6"/></_I>,
  sun: (p) => <_I {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6"/></_I>,
  moon: (p) => <_I {...p}><path d="M20 13.5A8 8 0 0 1 10.5 4a8 8 0 1 0 9.5 9.5Z"/></_I>,
  plus: (p) => <_I {...p}><path d="M12 5v14M5 12h14"/></_I>,
  bell: (p) => <_I {...p}><path d="M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"/><path d="M10 19.5a2 2 0 0 0 4 0"/></_I>,
  arrowUR: (p) => <_I {...p}><path d="M7 17 17 7M8 7h9v9"/></_I>,
  arrowDR: (p) => <_I {...p}><path d="M7 7l10 10M17 8v9H8"/></_I>,
  send: (p) => <_I {...p}><path d="M21 3 10.5 13.5M21 3l-6.5 18-4-8-8-4L21 3Z"/></_I>,
  wand: (p) => <_I {...p}><path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18.5 3.5 17 5M18.5 8.5 17 7M4 20l9-9"/></_I>,
  clock: (p) => <_I {...p}><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></_I>,
  check: (p) => <_I {...p}><path d="M20 6 9 17l-5-5"/></_I>,
  checkCircle: (p) => <_I {...p}><circle cx="12" cy="12" r="8.5"/><path d="M8.5 12l2.4 2.4 4.6-4.8"/></_I>,
  refresh: (p) => <_I {...p}><path d="M20 11a8 8 0 1 0-1.5 5.5M20 5v6h-6"/></_I>,
  download: (p) => <_I {...p}><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></_I>,
  more: (p) => <_I {...p}><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></_I>,
  trendUp: (p) => <_I {...p}><path d="M3 16.5 9 10l4 4 8-9M21 5v5h-5"/></_I>,
  bolt: (p) => <_I {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></_I>,
  swap: (p) => <_I {...p}><path d="M7 4 3.5 7.5 7 11M3.5 7.5H17M17 20l3.5-3.5L17 13M20.5 16.5H7"/></_I>,
  sparkText: (p) => <_I {...p}><path d="M4 7h10M4 12h7M4 17h5"/><path d="M17.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"/></_I>,
  calendar: (p) => <_I {...p}><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M8 2.5v4M16 2.5v4"/></_I>,
  command: (p) => <_I {...p}><path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6Z"/></_I>,
  admin: (p) => <_I {...p}><path d="M12 2.75 19 5.5v5.5c0 4.4-2.9 8.3-7 9.75-4.1-1.45-7-5.35-7-9.75V5.5l7-2.75Z"/><path d="M9.2 11.8l2 2 3.6-3.8"/></_I>,
};

export function OtaMark({ size = 38, radius = 12 }) {
  const r = radius * (108 / 36);
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-label="OtaBill" style={{ display: "block" }}>
      <defs>
        <linearGradient id="otm-tile" x1="14" y1="8" x2="106" y2="112" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3E6BFF"/><stop offset=".55" stopColor="#173461"/><stop offset="1" stopColor="#0E1F3D"/>
        </linearGradient>
        <radialGradient id="otm-hi" cx=".34" cy=".26" r=".7">
          <stop stopColor="#fff" stopOpacity=".4"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <rect x="6" y="6" width="108" height="108" rx={r} fill="url(#otm-tile)"/>
      <rect x="6" y="6" width="108" height="108" rx={r} fill="url(#otm-hi)"/>
      <path d="M48 49 Q60 44 72 49 Q75 57 60 64 Q45 57 48 49 Z" fill="#fff"/>
      <path d="M60 64 L60 72" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
      <path d="M60 72 C60 82 47 84 39 76" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none"/>
      <path d="M60 72 C60 82 73 84 81 76" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none"/>
      <g stroke="#7FA6FF" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d="M46 66 Q30 63 18 65"/><path d="M74 66 Q90 63 102 65"/>
      </g>
    </svg>
  );
}

export function OtarieOrb({ size = 40, state = "idle" }) {
  const uid = React.useId().replace(/:/g, "");

  useEffect(() => {
    if (document.getElementById("orb-css")) return;
    const s = document.createElement("style"); s.id = "orb-css";
    s.textContent = `
  .orb{}
  .orb::after{content:"";position:absolute;inset:-30%;border-radius:50%;
    background:radial-gradient(circle at 38% 34%, var(--accent-glow), transparent 68%);
    filter:blur(10px);opacity:.85;z-index:0}
  .orb__ring{transform-box:fill-box;transform-origin:center}
  @keyframes orbBreathe{0%,100%{transform:scale(1);opacity:.7}50%{transform:scale(1.12);opacity:1}}
  @keyframes orbSpin{to{transform:rotate(360deg)}}
  @keyframes orbSparkIdle{0%,100%{opacity:.5;r:2.4px}50%{opacity:1;r:3.4px}}
  /* Au repos l'orbe est immobile : une animation infinie sur un halo flouté
     et sur du SVG force un redessin à chaque image (mesuré : ~85 % du CPU
     d'un portable moyen, en permanence). Elle s'anime quand Otarie travaille
     ou au survol. */
  .orb--thinking::after,.orb--generating::after{animation:orbBreathe 4.6s var(--ease) infinite}
  .orb--thinking .orb__ring,.orb--generating .orb__ring{animation:orbSpin 3.4s linear infinite}
  .orb--thinking .orb__spark,.orb--generating .orb__spark{animation:orbSparkIdle 4.6s var(--ease) infinite}
  .orb--generating .orb__ring{animation-duration:1.5s}
  .orb--generating::after{animation-duration:1.6s}
  .orb--idle:hover .orb__ring,:is(a,button,[role="button"]):hover .orb--idle .orb__ring{animation:orbSpin 9s linear infinite}
  @media (prefers-reduced-motion: reduce){.orb::after,.orb__ring,.orb__spark{animation:none!important}}
    `;
    document.head.appendChild(s);
  }, []);

  return (
    <span className={"orb orb--" + state} style={{ width: size, height: size, display: "inline-block", position: "relative" }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 64 64" style={{ display: "block", position: "relative", zIndex: 1 }}>
        <defs>
          <radialGradient id={"og" + uid} cx=".35" cy=".3" r=".85">
            <stop offset="0" stopColor="#9FB4FF"/>
            <stop offset=".45" stopColor="#5B6CFF"/>
            <stop offset="1" stopColor="#7C3AED"/>
          </radialGradient>
          <radialGradient id={"oh" + uid} cx=".32" cy=".26" r=".5">
            <stop offset="0" stopColor="#fff" stopOpacity=".9"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="26" fill={"url(#og" + uid + ")"}/>
        <ellipse cx="25" cy="23" rx="11" ry="8" fill={"url(#oh" + uid + ")"}/>
        <g className="orb__ring" stroke="#fff" strokeOpacity=".5" fill="none" strokeWidth="1.4">
          <ellipse cx="32" cy="32" rx="25" ry="10" transform="rotate(-22 32 32)"/>
        </g>
        <circle className="orb__spark" cx="32" cy="32" r="3" fill="#fff"/>
      </svg>
    </span>
  );
}
