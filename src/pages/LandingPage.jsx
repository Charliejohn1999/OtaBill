import React, { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { AnimatedGroup } from "@/components/ui/animated-group";
import "../styles/landing.css";

/**
 * LandingPage — page marketing publique d'OtaBill.
 *
 * Base : maquette "Refonte landing page" du projet Claude Design.
 * Le héros a été retravaillé pour un rendu plus premium : entrée animée
 * (flou + slide échelonnés via framer-motion / AnimatedGroup), halos en dégradé
 * teal, pilotage "pill" au scroll et cadre d'application soigné.
 *
 * Le héros et la navigation sont rendus en JSX (pour l'animation) ; les sections
 * suivantes restent du markup fidèle à la maquette (dangerouslySetInnerHTML),
 * avec les composants du Design System (Badge, StatCard, OtarieOrb) réécrits en
 * HTML/CSS scopés sous .otb-landing.
 */

const A = "/landing/assets";

// Variantes d'entrée premium : flou + léger déplacement, ressort doux.
const heroVariants = {
  container: {
    hidden: {},
    visible: { transition: { staggerChildren: 0.12, delayChildren: 0.15 } },
  },
  item: {
    hidden: { opacity: 0, filter: "blur(12px)", y: 14 },
    visible: {
      opacity: 1,
      filter: "blur(0px)",
      y: 0,
      transition: { type: "spring", bounce: 0.3, duration: 1.4 },
    },
  },
};
const sceneVariants = {
  container: {
    hidden: {},
    visible: { transition: { delayChildren: 0.6 } },
  },
  item: {
    hidden: { opacity: 0, filter: "blur(14px)", y: 28, scale: 0.98 },
    visible: {
      opacity: 1,
      filter: "blur(0px)",
      y: 0,
      scale: 1,
      transition: { type: "spring", bounce: 0.2, duration: 1.8 },
    },
  },
};

// OtarieOrb — réplique statique du composant React du Design System.
function orb(size, state) {
  const r = (n) => Math.round(n);
  const mx = (n) => Math.max(2, n);
  const thinking = state === "thinking";
  const generating = state === "generating";
  const animated = thinking || generating || state === "idle";
  const dur = generating ? "1.6s" : thinking ? "2.2s" : "3.4s";

  const glow = `<span aria-hidden="true" style="position:absolute;inset:-${r(size * 0.28)}px;border-radius:50%;background:radial-gradient(circle, rgba(255,122,92,.55) 0%, rgba(255,84,112,.18) 45%, transparent 70%);filter:blur(2px);${generating ? "animation:otarie-glow 1.6s ease-in-out infinite;opacity:1" : "opacity:.7"}"></span>`;

  const ring = (thinking || generating)
    ? `<span aria-hidden="true" style="position:absolute;inset:-${r(size * 0.12)}px;border-radius:50%;background:conic-gradient(from 0deg, transparent 0deg, transparent 250deg, #FF9E6B 300deg, #FF5470 350deg, transparent 360deg);-webkit-mask:radial-gradient(farthest-side, transparent calc(100% - ${mx(size * 0.06)}px), #000 calc(100% - ${mx(size * 0.06)}px));mask:radial-gradient(farthest-side, transparent calc(100% - ${mx(size * 0.06)}px), #000 calc(100% - ${mx(size * 0.06)}px));animation:otarie-spin ${generating ? "0.9s" : "1.5s"} linear infinite"></span>`
    : "";

  const orbBody = `<span aria-hidden="true" style="position:relative;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 34% 30%, #FFD2B8 0%, #FF9E6B 32%, #FF6B5E 62%, #FF4F73 100%);box-shadow:inset 0 -${r(size * 0.12)}px ${r(size * 0.22)}px rgba(180,30,70,.45), inset 0 ${r(size * 0.06)}px ${r(size * 0.12)}px rgba(255,255,255,.35);${animated ? `animation:otarie-breathe ${dur} ease-in-out infinite` : ""}"><span style="position:absolute;left:20%;top:16%;width:34%;height:26%;border-radius:50%;background:radial-gradient(circle, rgba(255,255,255,.9) 0%, transparent 70%);${animated ? `animation:otarie-drift ${dur} ease-in-out infinite` : ""}"></span></span>`;

  const spark = generating
    ? `<span aria-hidden="true" style="position:absolute;inset:0;animation:otarie-orbit 2.4s linear infinite"><span style="position:absolute;top:-6%;left:50%;width:${mx(size * 0.1)}px;height:${mx(size * 0.1)}px;margin-left:-${mx(size * 0.1) / 2}px;border-radius:50%;background:#FFE7D6;box-shadow:0 0 8px 1px rgba(255,180,140,.9)"></span></span>`
    : "";

  return `<span data-otarie="${state}" role="img" aria-label="Otarie IA" style="position:relative;width:${size}px;height:${size}px;display:inline-grid;place-items:center;flex:none">${glow}${ring}${orbBody}${spark}</span>`;
}

// Badge du Design System.
function badge(variant, label) {
  return `<span class="otb-badge otb-badge--${variant} otb-badge--sm">${label}</span>`;
}

// StatCard du Design System.
function stat(label, value, delta, sub) {
  const dir = delta == null ? "flat" : String(delta).trim().startsWith("-") ? "down" : "up";
  const arrow = dir === "up"
    ? `<svg viewBox="0 0 12 12" fill="none"><path d="M6 9.5V2.5M6 2.5L3 5.5M6 2.5l3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : "";
  const deltaHtml = delta != null ? `<span class="otb-stat__delta otb-stat__delta--${dir}">${arrow}${delta}</span>` : "";
  const subHtml = sub ? `<span class="otb-stat__sub">${sub}</span>` : "";
  return `<div class="otb-stat" style="width:100%"><div class="otb-stat__top"><span class="otb-stat__label">${label}</span></div><div class="otb-stat__value">${value}</div><div class="otb-stat__foot">${deltaHtml}${subHtml}</div></div>`;
}

const check = (stroke = "var(--brand)", w = "2.4") =>
  `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;

function statusSvg() {
  return `<span style="display:inline-flex;gap:3px;align-items:center"><svg width="15" height="11" viewBox="0 0 18 12" fill="none"><rect x="0" y="7" width="3" height="5" rx="1" fill="currentColor"/><rect x="4" y="4.5" width="3" height="7.5" rx="1" fill="currentColor"/><rect x="8" y="2" width="3" height="10" rx="1" fill="currentColor"/><rect x="12" y="0" width="3" height="12" rx="1" fill="currentColor" opacity=".35"/></svg></span>`;
}

// Le tableau de bord "app" mis en avant dans le héros (construit en CSS).
function dashboardHtml() {
  return `
<div style="position:relative;background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:0 50px 100px -40px rgba(20,30,55,.5),0 0 0 1px rgba(255,255,255,.6);overflow:hidden">
  <div style="display:flex;align-items:center;gap:10px;height:44px;padding:0 14px;border-bottom:1px solid var(--border)">
    <span style="width:8px;height:8px;border-radius:50%;background:var(--gray-200)"></span><span style="width:8px;height:8px;border-radius:50%;background:var(--gray-200)"></span><span style="width:8px;height:8px;border-radius:50%;background:var(--gray-200)"></span>
    <div style="margin-left:8px;display:flex;align-items:center;gap:8px;font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-muted)"><span style="width:16px;height:16px;border-radius:5px;background:var(--brand);display:inline-block"></span>OtaBill</div>
    <div style="margin-left:auto;display:flex;align-items:center;gap:7px;height:26px;padding:0 10px 0 8px;border-radius:999px;background:var(--ai-grad-soft);border:1px solid rgba(255,122,92,.22);font:var(--fw-medium) 11.5px/1 var(--font-sans);color:var(--ai-fg)">${orb(14, "idle")}Otarie</div>
  </div>
  <div style="display:grid;grid-template-columns:148px 1fr">
    <div style="border-right:1px solid var(--border);padding:13px 11px;display:flex;flex-direction:column;gap:2px">
      <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:8px;background:var(--brand-subtle);font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--brand-fg)"><span style="width:13px;height:13px;border-radius:3px;background:var(--brand)"></span>Aperçu</div>
      <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-muted)"><span style="width:13px;height:13px;border-radius:3px;border:1.5px solid var(--gray-300)"></span>Factures</div>
      <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-muted)"><span style="width:13px;height:13px;border-radius:3px;border:1.5px solid var(--gray-300)"></span>Devis</div>
      <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-muted)"><span style="width:13px;height:13px;border-radius:3px;border:1.5px solid var(--gray-300)"></span>Clients</div>
      <div style="display:flex;align-items:center;gap:9px;padding:7px 9px;font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-muted)"><span style="width:13px;height:13px;border-radius:3px;border:1.5px solid var(--gray-300)"></span>Paiements</div>
    </div>
    <div style="padding:14px 14px 16px">
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px">
        <div style="border:1px solid var(--border);border-radius:9px;padding:11px"><div style="font:var(--fw-medium) 9.5px/1 var(--font-sans);letter-spacing:.04em;text-transform:uppercase;color:var(--text-subtle)">Encaissé</div><div style="margin-top:7px;font:var(--fw-semibold) 17px/1 var(--font-mono);letter-spacing:-0.01em;white-space:nowrap;color:var(--gray-900)">28 940 €</div><div style="margin-top:5px;font:var(--fw-semibold) 10px/1 var(--font-sans);color:var(--success-fg)">+12 %</div></div>
        <div style="border:1px solid var(--border);border-radius:9px;padding:11px"><div style="font:var(--fw-medium) 9.5px/1 var(--font-sans);letter-spacing:.04em;text-transform:uppercase;color:var(--text-subtle)">À encaisser</div><div style="margin-top:7px;font:var(--fw-semibold) 17px/1 var(--font-mono);letter-spacing:-0.01em;white-space:nowrap;color:var(--gray-900)">4 580 €</div><div style="margin-top:5px;font:var(--fw-regular) 10px/1 var(--font-sans);color:var(--text-muted)">6 factures</div></div>
        <div style="border:1px solid var(--border);border-radius:9px;padding:11px"><div style="font:var(--fw-medium) 9.5px/1 var(--font-sans);letter-spacing:.04em;text-transform:uppercase;color:var(--text-subtle)">Devis</div><div style="margin-top:7px;font:var(--fw-semibold) 17px/1 var(--font-mono);letter-spacing:-0.01em;color:var(--gray-900)">6</div><div style="margin-top:5px;font:var(--fw-regular) 10px/1 var(--font-sans);color:var(--text-muted)">en attente</div></div>
      </div>
      <div style="margin-top:10px;border:1px solid var(--border);border-radius:9px;padding:13px">
        <div style="display:flex;align-items:center;justify-content:space-between"><span style="font:var(--fw-semibold) 12px/1 var(--font-sans);color:var(--text-strong)">Revenus</span><span style="font:var(--fw-medium) 10px/1 var(--font-mono);color:var(--text-muted)">6 mois</span></div>
        <svg viewBox="0 0 420 110" width="100%" height="84" style="margin-top:10px;display:block" preserveAspectRatio="none">
          <defs><linearGradient id="hdg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".18"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
          <line x1="0" y1="37" x2="420" y2="37" stroke="var(--chart-grid)" stroke-width="1"/><line x1="0" y1="74" x2="420" y2="74" stroke="var(--chart-grid)" stroke-width="1"/>
          <path d="M0 84 L84 66 L168 72 L252 44 L336 50 L420 20 L420 110 L0 110 Z" fill="url(#hdg)"/>
          <path d="M0 84 L84 66 L168 72 L252 44 L336 50 L420 20" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="420" cy="20" r="3.5" fill="var(--brand)" stroke="#fff" stroke-width="2"/>
        </svg>
      </div>
      <div style="margin-top:10px;border:1px solid var(--border);border-radius:9px;overflow:hidden">
        <div style="display:grid;grid-template-columns:1.3fr 1fr auto;gap:10px;align-items:center;padding:10px 13px;border-bottom:1px solid var(--divider)"><span style="font:var(--fw-medium) 11px/1 var(--font-mono);color:var(--text-body)">INV-2025-0143</span><span style="font:var(--fw-medium) 11.5px/1 var(--font-sans);color:var(--text-strong)">Studio Marin</span>${badge("success", "Payé")}</div>
        <div style="display:grid;grid-template-columns:1.3fr 1fr auto;gap:10px;align-items:center;padding:10px 13px"><span style="font:var(--fw-medium) 11px/1 var(--font-mono);color:var(--text-body)">Q-2025-014</span><span style="font:var(--fw-medium) 11.5px/1 var(--font-sans);color:var(--text-strong)">Atelier Nord</span>${badge("warning", "En attente")}</div>
      </div>
    </div>
  </div>
</div>

<div style="position:absolute;z-index:9;bottom:-22px;left:-26px;display:flex;align-items:center;gap:11px;padding:12px 14px;background:#fff;border:1px solid var(--brand-border);border-radius:14px;box-shadow:0 22px 44px -18px rgba(20,30,55,.4)">
  <span style="width:34px;height:34px;border-radius:10px;background:var(--brand-subtle);color:var(--brand);display:inline-flex;align-items:center;justify-content:center"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg></span>
  <div style="display:flex;flex-direction:column;gap:2px"><span style="font:var(--fw-semibold) 12px/1 var(--font-sans);color:var(--text-strong)">Paiement reçu</span><span style="font-family:var(--font-mono);font-size:13.5px;font-weight:600;color:var(--brand);white-space:nowrap">2 450,00 €</span></div>
</div>
`;
}

// Sections sous le héros (fonctionnalités → footer), fidèles à la maquette.
function restHtml() {
  return `
<!-- FEATURES -->
<section id="features" style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div style="max-width:680px">
    <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brand-fg)">Tout au même endroit</div>
    <h2 style="margin:14px 0 0;font:var(--fw-semibold) clamp(26px,3.4vw,38px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Une entreprise bien gérée ne devrait pas dépendre de cinq outils et trois feuilles Excel.</h2>
    <p style="margin:18px 0 0;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted);text-wrap:pretty">OtaBill réunit la création de vos documents, le suivi commercial et la gestion des paiements dans une seule interface. Vous arrêtez de jongler — vous voyez clair.</p>
  </div>
  <div style="margin-top:40px;display:grid;grid-template-columns:repeat(4,1fr);gap:16px">
    ${[
      ['<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z"/><path d="M9 13h6"/><path d="M9 17h4"/>', "Devis professionnels", "Des devis nets, prêts à signer en ligne.", false],
      ['<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1V2l-2 1-2-1-2 1-2-1-2 1-2-1Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>', "Factures personnalisées", "Votre logo, vos couleurs, vos mentions.", false],
      ['<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>', "Suivi des paiements", "Échéances et encaissements en un coup d'œil.", false],
      ['<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', "Gestion des clients", "Tout l'historique d'un client réuni.", false],
      ['<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', "Relances automatiques", "Plus de factures oubliées.", false],
      ['<path d="M12 3l1.8 4.7L18.5 9.5 13.8 11.3 12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 14l.6 1.6L21.5 16.2l-1.9.6L19 18.6l-.6-1.8L16.5 16.2l1.9-.6L19 14Z"/>', "Assistant Otarie IA", "Un copilote qui rédige vos brouillons.", true],
      ['<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>', "Aperçu PDF en direct", "Vous voyez le résultat en temps réel.", false],
      ['<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>', "Tableau de bord", "Signé, payé ou en retard, en direct.", false],
    ].map(([path, title, desc, ai]) => `
    <div data-feat style="display:flex;flex-direction:column;gap:12px;padding:20px;background:#fff;border:1px solid var(--border);border-radius:12px;box-shadow:var(--shadow-sm)"><span style="width:40px;height:40px;border-radius:10px;background:${ai ? "var(--ai-grad-soft)" : "var(--brand-subtle)"};color:${ai ? "var(--ai-fg)" : "var(--brand)"};display:inline-flex;align-items:center;justify-content:center"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span><div><div style="font:var(--fw-semibold) 15px/1.3 var(--font-sans);color:var(--text-strong)">${title}</div><p style="margin:6px 0 0;font:var(--fw-regular) 13.5px/1.5 var(--font-sans);color:var(--text-muted)">${desc}</p></div></div>`).join("")}
  </div>
</section>

<!-- CYCLE -->
<section id="cycle" style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div style="max-width:680px">
    <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brand-fg)">Le cycle complet</div>
    <h2 style="margin:14px 0 0;font:var(--fw-semibold) clamp(26px,3.4vw,38px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Du premier devis au dernier paiement, rien ne se perd.</h2>
    <p style="margin:18px 0 0;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted);text-wrap:pretty">Chaque document avance d'une étape à l'autre sans ressaisie. Vous voyez toujours où en est chaque client.</p>
  </div>
  <div style="margin-top:40px;display:grid;grid-template-columns:repeat(5,1fr);gap:14px">
    ${[
      ['<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z"/><path d="M12 11v6"/><path d="M9 14h6"/>', "01", "Créez votre devis", "Lignes, montants et conditions en quelques clics — ou demandez à Otarie.", true],
      ['<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/>', "02", "Envoyez-le à votre client", "Un e-mail propre, un lien clair, un PDF à votre image.", false],
      ['<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m9 11 3 3L22 4"/>', "03", "Suivez sa réponse", "Accepté, en attente ou refusé : le statut se met à jour tout seul.", false],
      ['<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>', "04", "Transformez-le en facture", "Le devis accepté devient une facture, sans tout retaper.", false],
      ['<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>', "05", "Suivez le paiement", "Échéances, encaissements et relances réunis au même endroit.", false],
    ].map(([path, num, title, desc, first]) => `
    <div data-step style="position:relative;padding:22px 18px;background:#fff;border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm)">
      <div style="display:flex;align-items:center;justify-content:space-between"><span style="width:34px;height:34px;border-radius:10px;background:${first ? "var(--brand)" : "var(--brand-subtle)"};color:${first ? "#fff" : "var(--brand)"};display:inline-flex;align-items:center;justify-content:center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span><span style="font-family:var(--font-mono);font-size:13px;font-weight:600;color:var(--gray-300)">${num}</span></div>
      <div style="margin-top:16px;font:var(--fw-semibold) 15px/1.3 var(--font-sans);color:var(--text-strong)">${title}</div>
      <p style="margin:8px 0 0;font:var(--fw-regular) 13px/1.5 var(--font-sans);color:var(--text-muted)">${desc}</p>
    </div>`).join("")}
  </div>
</section>

<!-- MOBILE -->
<section style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div data-2col style="display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center">
    <div>
      <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brand-fg)">Sur mobile</div>
      <h2 style="margin:14px 0 0;font:var(--fw-semibold) clamp(26px,3.4vw,38px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Votre activité dans votre poche.</h2>
      <p style="margin:18px 0 0;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted);text-wrap:pretty">Créez une facture, encaissez un paiement, relancez un client — depuis votre téléphone. Tout se synchronise automatiquement, où que vous soyez.</p>
      <div style="margin:24px 0 0;display:flex;flex-direction:column;gap:13px">
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Facturez et envoyez en déplacement</div>
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Notifications de paiement en temps réel</div>
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Relances et rappels en un geste</div>
      </div>
      <div style="margin:28px 0 0">
        <a class="otb-btn otb-btn--secondary otb-btn--lg" href="#join" data-nav="register">Découvrir l'application</a>
      </div>
    </div>
    <div style="display:flex;justify-content:center;align-items:flex-end;gap:0;position:relative">
      <div aria-hidden="true" style="position:absolute;inset:6% 8%;background:radial-gradient(50% 50% at 50% 45%,rgba(14,156,138,.12),transparent 72%);filter:blur(8px);pointer-events:none"></div>
      <div style="position:relative;z-index:2;width:236px;border-radius:38px;background:#fff;border:1px solid var(--border);box-shadow:0 40px 80px -34px rgba(20,30,55,.42),0 0 0 1px rgba(255,255,255,.6);padding:9px;transform:translateY(8px) rotate(-3deg)">
        <div style="border-radius:30px;overflow:hidden;background:var(--bg-app);border:1px solid var(--border-subtle)">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:11px 16px 4px;font:var(--fw-semibold) 11px/1 var(--font-sans);color:var(--text-strong)"><span>9:41</span>${statusSvg()}</div>
          <div style="padding:8px 16px 0;display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:center;gap:8px"><span style="width:22px;height:22px;border-radius:7px;background:var(--brand);display:inline-block"></span><span style="font:var(--fw-semibold) 13px/1 var(--font-sans);color:var(--text-strong)">OtaBill</span></div><span style="width:26px;height:26px;border-radius:50%;background:var(--ota-belly);border:1px solid var(--border)"></span></div>
          <div style="padding:14px 16px 0"><div style="font:var(--fw-semibold) 17px/1.2 var(--font-sans);color:var(--text-strong)">Bonjour, Emma</div><div style="margin-top:3px;font:var(--fw-regular) 11px/1 var(--font-sans);color:var(--text-muted)">Voici votre activité</div></div>
          <div style="margin:12px 16px 0;padding:13px;background:#fff;border:1px solid var(--border);border-radius:14px">
            <div style="font:var(--fw-medium) 9.5px/1 var(--font-sans);letter-spacing:.04em;text-transform:uppercase;color:var(--text-subtle)">Chiffre d'affaires</div>
            <div style="margin-top:6px;display:flex;align-items:baseline;gap:7px"><span style="font:var(--fw-semibold) 21px/1 var(--font-mono);letter-spacing:-0.01em;color:var(--text-strong);white-space:nowrap">24 580 €</span><span style="font:var(--fw-semibold) 10px/1 var(--font-sans);color:var(--success-fg)">+12 %</span></div>
            <svg viewBox="0 0 200 56" width="100%" height="44" style="margin-top:8px;display:block" preserveAspectRatio="none"><defs><linearGradient id="mg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".2"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs><path d="M0 44 L40 34 L80 38 L120 22 L160 26 L200 8 L200 56 L0 56 Z" fill="url(#mg1)"/><path d="M0 44 L40 34 L80 38 L120 22 L160 26 L200 8" fill="none" stroke="var(--brand)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </div>
          <div style="margin:10px 16px 0;display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div style="padding:10px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="font:var(--fw-medium) 8.5px/1 var(--font-sans);letter-spacing:.03em;text-transform:uppercase;color:var(--text-subtle)">Factures</div><div style="margin-top:5px;font:var(--fw-semibold) 16px/1 var(--font-mono);color:var(--text-strong)">12</div><div style="margin-top:3px;font:var(--fw-regular) 9px/1 var(--font-sans);color:var(--text-muted)">en cours</div></div>
            <div style="padding:10px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="font:var(--fw-medium) 8.5px/1 var(--font-sans);letter-spacing:.03em;text-transform:uppercase;color:var(--text-subtle)">Devis</div><div style="margin-top:5px;font:var(--fw-semibold) 16px/1 var(--font-mono);color:var(--text-strong)">6</div><div style="margin-top:3px;font:var(--fw-regular) 9px/1 var(--font-sans);color:var(--text-muted)">en attente</div></div>
          </div>
          <div style="margin:12px 0 0;height:54px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-around;padding:0 14px;background:#fff">
            <span style="width:18px;height:18px;border-radius:5px;background:var(--brand)"></span><span style="width:18px;height:18px;border-radius:5px;border:1.5px solid var(--gray-300)"></span><span style="width:30px;height:30px;border-radius:50%;background:var(--brand);display:inline-flex;align-items:center;justify-content:center;color:#fff;margin-top:-14px;box-shadow:0 8px 16px -6px var(--brand)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span><span style="width:18px;height:18px;border-radius:5px;border:1.5px solid var(--gray-300)"></span><span style="width:18px;height:18px;border-radius:5px;border:1.5px solid var(--gray-300)"></span>
          </div>
        </div>
      </div>
      <div style="position:relative;z-index:1;width:236px;margin-left:-58px;border-radius:38px;background:#fff;border:1px solid var(--border);box-shadow:0 40px 80px -34px rgba(20,30,55,.42),0 0 0 1px rgba(255,255,255,.6);padding:9px;transform:translateY(-14px) rotate(4deg)">
        <div style="border-radius:30px;overflow:hidden;background:var(--bg-app);border:1px solid var(--border-subtle)">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:11px 16px 4px;font:var(--fw-semibold) 11px/1 var(--font-sans);color:var(--text-strong)"><span>9:41</span>${statusSvg()}</div>
          <div style="padding:10px 16px 0;font:var(--fw-semibold) 16px/1 var(--font-sans);color:var(--text-strong)">Factures</div>
          <div style="margin:10px 16px 0;height:30px;border-radius:9px;background:#fff;border:1px solid var(--border);display:flex;align-items:center;padding:0 10px;gap:7px;font:var(--fw-regular) 10.5px/1 var(--font-sans);color:var(--text-subtle)"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>Rechercher</div>
          <div style="margin:11px 12px 0;display:flex;flex-direction:column;gap:7px">
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;padding:10px 11px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="display:flex;flex-direction:column;gap:3px"><span style="font:var(--fw-medium) 11px/1 var(--font-sans);color:var(--text-strong)">Studio Marin</span><span style="font-family:var(--font-mono);font-size:9px;color:var(--text-muted)">FAC-2024-048 · 1 250 €</span></div>${badge("success", "Payé")}</div>
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;padding:10px 11px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="display:flex;flex-direction:column;gap:3px"><span style="font:var(--fw-medium) 11px/1 var(--font-sans);color:var(--text-strong)">Atelier Nord</span><span style="font-family:var(--font-mono);font-size:9px;color:var(--text-muted)">FAC-2024-047 · 2 800 €</span></div>${badge("warning", "En attente")}</div>
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;padding:10px 11px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="display:flex;flex-direction:column;gap:3px"><span style="font:var(--fw-medium) 11px/1 var(--font-sans);color:var(--text-strong)">Café Lumen</span><span style="font-family:var(--font-mono);font-size:9px;color:var(--text-muted)">FAC-2024-046 · 980 €</span></div>${badge("danger", "En retard")}</div>
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;padding:10px 11px;background:#fff;border:1px solid var(--border);border-radius:12px"><div style="display:flex;flex-direction:column;gap:3px"><span style="font:var(--fw-medium) 11px/1 var(--font-sans);color:var(--text-strong)">Brun &amp; Filles</span><span style="font-family:var(--font-mono);font-size:9px;color:var(--text-muted)">FAC-2024-045 · 3 900 €</span></div>${badge("success", "Payé")}</div>
          </div>
          <div style="height:16px"></div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ACTIVITY DASHBOARD -->
<section id="activite" style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div style="max-width:680px">
    <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brand-fg)">Suivi de l'activité</div>
    <h2 style="margin:14px 0 0;font:var(--fw-semibold) clamp(26px,3.4vw,38px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Voyez immédiatement ce qui est signé, payé ou en retard.</h2>
    <p style="margin:18px 0 0;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted);text-wrap:pretty">Un tableau clair de vos devis et factures, regroupés par statut, avec les prochaines échéances et les documents qui demandent une action.</p>
  </div>

  <div style="margin-top:40px;background:#fff;border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-lg);overflow:hidden">
    <div style="padding:22px;background:var(--bg-app);border-bottom:1px solid var(--border);display:grid;grid-template-columns:repeat(4,1fr);gap:16px">
      ${stat("Encaissé ce mois", "28 940 €", "+12%", "vs mois dernier")}
      ${stat("À encaisser", "4 580 €", null, "6 factures")}
      ${stat("Devis en attente", "6", null, "2 340 €")}
      ${stat("Clients actifs", "42", "+8", "ce mois")}
    </div>
    <div data-2col style="display:grid;grid-template-columns:1.5fr 1fr">
      <div style="padding:20px 22px;border-right:1px solid var(--border)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px"><span style="font:var(--fw-semibold) 15px/1 var(--font-sans);color:var(--text-strong)">Documents récents</span><span style="font:var(--fw-medium) 12px/1 var(--font-sans);color:var(--text-link)">Tout voir</span></div>
        <div style="display:flex;flex-direction:column">
          <div style="display:grid;grid-template-columns:1.4fr 1fr auto auto;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--divider)"><span style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-body)">INV-2025-0143</span><span style="font:var(--fw-medium) 13px/1 var(--font-sans);color:var(--text-strong)">Studio Marin</span><span style="font-family:var(--font-mono);font-size:13px;color:var(--text-strong);text-align:right">2 400,00 €</span>${badge("success", "Payé")}</div>
          <div style="display:grid;grid-template-columns:1.4fr 1fr auto auto;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--divider)"><span style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-body)">Q-2025-014</span><span style="font:var(--fw-medium) 13px/1 var(--font-sans);color:var(--text-strong)">Atelier Nord</span><span style="font-family:var(--font-mono);font-size:13px;color:var(--text-strong);text-align:right">6 048,00 €</span>${badge("warning", "En attente")}</div>
          <div style="display:grid;grid-template-columns:1.4fr 1fr auto auto;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--divider)"><span style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-body)">INV-2025-0140</span><span style="font:var(--fw-medium) 13px/1 var(--font-sans);color:var(--text-strong)">Café Lumen</span><span style="font-family:var(--font-mono);font-size:13px;color:var(--text-strong);text-align:right">1 280,00 €</span>${badge("danger", "En retard")}</div>
          <div style="display:grid;grid-template-columns:1.4fr 1fr auto auto;align-items:center;gap:12px;padding:11px 0"><span style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-body)">INV-2025-0145</span><span style="font:var(--fw-medium) 13px/1 var(--font-sans);color:var(--text-strong)">Brun &amp; Filles</span><span style="font-family:var(--font-mono);font-size:13px;color:var(--text-strong);text-align:right">3 900,00 €</span>${badge("success", "Payé")}</div>
        </div>
      </div>
      <div style="padding:20px 22px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px"><span style="font:var(--fw-semibold) 15px/1 var(--font-sans);color:var(--text-strong)">Revenus</span><span style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted)">6 derniers mois</span></div>
        <svg viewBox="0 0 280 150" style="width:100%;height:auto" preserveAspectRatio="none">
          <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity="0.22"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
          <line x1="0" y1="38" x2="280" y2="38" stroke="var(--chart-grid)" stroke-width="1"/>
          <line x1="0" y1="76" x2="280" y2="76" stroke="var(--chart-grid)" stroke-width="1"/>
          <line x1="0" y1="114" x2="280" y2="114" stroke="var(--chart-grid)" stroke-width="1"/>
          <path d="M0 110 L56 92 L112 98 L168 60 L224 64 L280 28 L280 150 L0 150 Z" fill="url(#rev)"/>
          <path d="M0 110 L56 92 L112 98 L168 60 L224 64 L280 28" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="280" cy="28" r="3.5" fill="var(--brand)" stroke="#fff" stroke-width="2"/>
        </svg>
        <div style="margin-top:12px;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:10px;background:var(--ai-grad-soft)">
          ${orb(18, "idle")}
          <span style="font:var(--fw-medium) 12.5px/1.4 var(--font-sans);color:var(--ai-fg)">+12 % ce mois. 3 factures à relancer.</span>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- TEMPS RÉEL -->
<section style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div data-2col style="display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center">
    <div style="position:relative;display:flex;flex-direction:column;gap:16px;max-width:460px;margin:0 auto;padding:14px 6px">
      <div aria-hidden="true" style="position:absolute;inset:-6% -2%;background:radial-gradient(42% 44% at 28% 22%, rgba(46,107,255,.10),transparent 70%),radial-gradient(46% 46% at 76% 80%, rgba(14,156,138,.12),transparent 72%);filter:blur(6px);pointer-events:none"></div>

      <div style="position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:15px;padding:16px 18px;background:#fff;border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-md);transform:translateX(-8px)">
        <span style="position:relative;width:46px;height:46px;border-radius:13px;background:var(--info-subtle);color:var(--info-fg);display:inline-flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z"/></svg><span style="position:absolute;right:-5px;bottom:-5px;width:21px;height:21px;border-radius:50%;background:var(--ota-electric);color:#fff;border:2px solid #fff;display:inline-flex;align-items:center;justify-content:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg></span></span>
        <div style="display:flex;flex-direction:column;gap:3px;min-width:0">
          <span style="font:var(--fw-semibold) 15px/1.2 var(--font-sans);color:var(--text-strong)">Facture envoyée</span>
          <span style="font-family:var(--font-mono);font-size:13px;font-weight:500;color:var(--text-muted)">FAC-2024-0478</span>
          <span style="font:var(--fw-regular) 12px/1.2 var(--font-sans);color:var(--text-subtle)">Aujourd'hui · 10:24</span>
        </div>
        <span style="width:34px;height:34px;border-radius:50%;background:var(--surface);border:1px solid var(--border);color:var(--info-fg);display:inline-flex;align-items:center;justify-content:center"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
      </div>

      <div style="position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:15px;padding:16px 18px;background:#fff;border:1px solid var(--brand-border);border-radius:16px;box-shadow:var(--shadow-lg);transform:translateX(12px)">
        <span style="position:relative;width:46px;height:46px;border-radius:13px;background:var(--brand-subtle);color:var(--brand);display:inline-flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg><span style="position:absolute;right:-5px;bottom:-5px;width:21px;height:21px;border-radius:50%;background:var(--success-fg);color:#fff;border:2px solid #fff;display:inline-flex;align-items:center;justify-content:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span></span>
        <div style="display:flex;flex-direction:column;gap:3px;min-width:0">
          <span style="font:var(--fw-semibold) 15px/1.2 var(--font-sans);color:var(--text-strong)">Paiement reçu</span>
          <span style="font-family:var(--font-mono);font-size:18px;font-weight:600;color:var(--brand);white-space:nowrap">2 450,00 €</span>
          <span style="font:var(--fw-regular) 12px/1.2 var(--font-sans);color:var(--text-subtle)">Aujourd'hui · 11:07</span>
        </div>
        <span style="width:34px;height:34px;border-radius:50%;background:var(--brand-subtle);border:1px solid var(--brand-border);color:var(--brand);display:inline-flex;align-items:center;justify-content:center"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
      </div>

      <div style="position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:15px;padding:16px 18px;background:#fff;border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-md);transform:translateX(-3px)">
        <span style="position:relative;width:46px;height:46px;border-radius:13px;background:var(--warning-subtle);color:var(--warning-fg);display:inline-flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg><span style="position:absolute;right:-5px;bottom:-5px;width:21px;height:21px;border-radius:50%;background:var(--warning-fg);color:#fff;border:2px solid #fff;display:inline-flex;align-items:center;justify-content:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></span></span>
        <div style="display:flex;flex-direction:column;gap:3px;min-width:0">
          <span style="font:var(--fw-semibold) 15px/1.2 var(--font-sans);color:var(--text-strong)">Rappel programmé</span>
          <span style="font:var(--fw-semibold) 13.5px/1.3 var(--font-sans);color:var(--warning-fg)">Dans 3 jours</span>
          <span style="font:var(--fw-regular) 12px/1.2 var(--font-sans);color:var(--text-subtle)">13 mai 2024 · 09:00</span>
        </div>
        <span style="width:34px;height:34px;border-radius:50%;background:var(--surface);border:1px solid var(--border);color:var(--warning-fg);display:inline-flex;align-items:center;justify-content:center"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></span>
      </div>
    </div>
    <div>
      <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brand-fg)">En temps réel</div>
      <h2 style="margin:14px 0 0;font:var(--fw-semibold) clamp(26px,3.4vw,38px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Rien ne vous échappe.</h2>
      <p style="margin:18px 0 0;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted);text-wrap:pretty">Facture envoyée, paiement reçu, échéance qui approche : OtaBill vous prévient au bon moment — sans vous noyer sous les notifications.</p>
      <div style="margin:24px 0 0;display:flex;flex-direction:column;gap:13px">
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Confirmations d'envoi et de lecture</div>
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Alertes de paiement instantanées</div>
        <div style="display:flex;align-items:center;gap:11px;font:var(--fw-medium) 14.5px/1.4 var(--font-sans);color:var(--text-body)">${check()}Rappels d'échéance programmés</div>
      </div>
    </div>
  </div>
</section>

<!-- OTARIE IA -->
<section id="otarie" style="margin:118px 0 0;padding:0 24px">
  <div style="max-width:1180px;margin:0 auto;border-radius:24px;background:linear-gradient(155deg,#0E1F3D 0%,#122A50 55%,#0A1730 100%);box-shadow:var(--shadow-xl);overflow:hidden;position:relative">
    <div aria-hidden="true" style="position:absolute;top:-80px;right:-40px;width:380px;height:380px;background:radial-gradient(circle, rgba(255,122,92,.20) 0%, rgba(255,84,112,0) 68%);pointer-events:none"></div>
    <div data-2col style="position:relative;display:grid;grid-template-columns:1.1fr .9fr;gap:40px;padding:56px 52px;align-items:center">
      <div>
        <div style="display:inline-flex;align-items:center;gap:9px;white-space:nowrap;font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.12em;text-transform:uppercase;color:var(--ota-sky)">
          ${orb(18, "thinking")}
          Otarie IA
        </div>
        <h2 style="margin:16px 0 0;font:var(--fw-semibold) clamp(26px,3.2vw,34px)/1.15 var(--font-sans);letter-spacing:-0.02em;color:#fff;text-wrap:balance">Otarie vous aide à avancer, pas à ajouter du bruit.</h2>
        <p style="margin:16px 0 0;max-width:460px;font:var(--fw-regular) 16px/1.6 var(--font-sans);color:rgba(232,238,247,.72)">Un copilote intégré à OtaBill. Il prépare des brouillons que vous gardez la main pour relire, modifier et valider.</p>
        <div style="margin:26px 0 0;display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;align-items:center;gap:11px;font:var(--fw-regular) 14.5px/1.4 var(--font-sans);color:rgba(244,247,252,.92)">${check("var(--ota-sky)", "2.2")}Améliorer la formulation d'un devis</div>
          <div style="display:flex;align-items:center;gap:11px;font:var(--fw-regular) 14.5px/1.4 var(--font-sans);color:rgba(244,247,252,.92)">${check("var(--ota-sky)", "2.2")}Rédiger un e-mail d'envoi ou de relance</div>
          <div style="display:flex;align-items:center;gap:11px;font:var(--fw-regular) 14.5px/1.4 var(--font-sans);color:rgba(244,247,252,.92)">${check("var(--ota-sky)", "2.2")}Résumer votre activité et signaler les documents à traiter</div>
        </div>
      </div>
      <div style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:18px;backdrop-filter:blur(4px)">
        <div style="display:flex;align-items:center;gap:9px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,.1)">
          ${orb(22, "generating")}
          <span style="font:var(--fw-semibold) 13px/1 var(--font-sans);color:#fff">Otarie</span>
          <span style="margin-left:auto;font:var(--fw-regular) 11px/1 var(--font-sans);color:rgba(232,238,247,.5)">prépare un brouillon…</span>
        </div>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">
          <div style="align-self:flex-end;max-width:80%;padding:9px 13px;border-radius:14px 14px 4px 14px;background:var(--ota-electric);color:#fff;font:var(--fw-regular) 13px/1.45 var(--font-sans)">Rédige une relance pour la facture INV-2025-0140.</div>
          <div style="align-self:flex-start;max-width:88%;padding:11px 13px;border-radius:14px 14px 14px 4px;background:rgba(255,255,255,.1);color:rgba(244,247,252,.95);font:var(--fw-regular) 13px/1.5 var(--font-sans)">Bonjour, un petit rappel concernant la facture <span style="font-family:var(--font-mono)">INV-2025-0140</span> (1 280,00 €), arrivée à échéance le 5 mars. <span style="opacity:.6">▍</span></div>
        </div>
        <div style="margin-top:14px;display:flex;align-items:center;gap:8px">
          <div style="flex:1;height:38px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);display:flex;align-items:center;padding:0 12px;font:var(--fw-regular) 12.5px/1 var(--font-sans);color:rgba(232,238,247,.5)">Demander à Otarie…</div>
          <span style="width:38px;height:38px;border-radius:10px;background:var(--ai-grad);display:inline-flex;align-items:center;justify-content:center;color:#fff"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg></span>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- FINAL CTA -->
<section id="join" style="max-width:1180px;margin:0 auto;padding:118px 24px 0">
  <div style="position:relative;overflow:hidden;border-radius:24px;border:1px solid var(--border);background:#fff;box-shadow:var(--shadow-lg);padding:64px 40px;text-align:center">
    <div aria-hidden="true" style="position:absolute;inset:0;background:radial-gradient(60% 120% at 50% 0%, rgba(14,156,138,.10) 0%, rgba(14,156,138,0) 60%);pointer-events:none"></div>
    <div style="position:relative">
      <img src="${A}/otarie-mark.svg" alt="" style="width:54px;height:54px;border-radius:14px;box-shadow:var(--shadow-md);margin:0 auto">
      <h2 style="margin:22px auto 0;max-width:640px;font:var(--fw-semibold) clamp(28px,3.6vw,40px)/1.1 var(--font-sans);letter-spacing:-0.025em;color:var(--text-strong);text-wrap:balance">Votre activité mérite mieux qu'un tableur bricolé.</h2>
      <p style="margin:18px auto 0;max-width:520px;font:var(--fw-regular) 17px/1.55 var(--font-sans);color:var(--text-muted)">Centralisez vos devis, vos factures et vos paiements dans un outil conçu pour vous faire gagner du temps.</p>
      <div style="margin:30px 0 0;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap">
        <a class="otb-btn otb-btn--primary otb-btn--lg" href="#join" data-nav="register">Rejoindre les premiers utilisateurs</a>
        <a class="otb-btn otb-btn--ghost otb-btn--lg" href="#cycle">Voir comment ça fonctionne</a>
      </div>
      <div style="margin:18px 0 0;font:var(--fw-regular) 13px/1 var(--font-sans);color:var(--text-subtle)">Aucune carte bancaire · Configuration en quelques minutes</div>
    </div>
  </div>
</section>

<!-- FOOTER -->
<footer style="margin-top:96px;border-top:1px solid var(--border);background:#fff">
  <div style="max-width:1180px;margin:0 auto;padding:48px 24px;display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:32px">
    <div>
      <img src="${A}/otarie-lockup.svg" alt="OtaBill" style="height:30px">
      <p style="margin:16px 0 0;max-width:280px;font:var(--fw-regular) 14px/1.55 var(--font-sans);color:var(--text-muted)">La facturation et le suivi de votre activité, réunis dans un outil clair, avec Otarie IA comme copilote.</p>
    </div>
    <div>
      <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.1em;text-transform:uppercase;color:var(--text-subtle)">Produit</div>
      <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;font:var(--fw-regular) 14px/1 var(--font-sans);color:var(--text-muted)"><a href="#features">Fonctionnalités</a><a href="#">Tarifs</a><a href="#otarie">Otarie IA</a><a href="#">Aperçu PDF</a></div>
    </div>
    <div>
      <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.1em;text-transform:uppercase;color:var(--text-subtle)">Ressources</div>
      <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;font:var(--fw-regular) 14px/1 var(--font-sans);color:var(--text-muted)"><a href="#">Aide</a><a href="#">Contact</a><a href="#" data-nav="login">Connexion</a></div>
    </div>
    <div>
      <div style="font:var(--fw-semibold) 11px/1 var(--font-sans);letter-spacing:.1em;text-transform:uppercase;color:var(--text-subtle)">Légal</div>
      <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;font:var(--fw-regular) 14px/1 var(--font-sans);color:var(--text-muted)"><a href="#">Mentions légales</a><a href="#">Confidentialité</a><a href="#">Conditions générales</a></div>
    </div>
  </div>
  <div style="border-top:1px solid var(--border)"><div style="max-width:1180px;margin:0 auto;padding:18px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font:var(--fw-regular) 12.5px/1 var(--font-sans);color:var(--text-subtle)"><span>OtaBill — La gestion qui laisse respirer.</span><span>© 2026 OtaBill · Fait en Suisse · Conçu par <a href="https://hiboot.ch" target="_blank" rel="noopener" title="Hiboot, studio digital en Suisse romande" style="color:var(--text-muted);text-decoration:underline;text-underline-offset:2px">Hiboot</a></span></div></div>
</footer>
`;
}

export function LandingPage({ onGoLogin, onGoRegister }) {
  const rootRef = useRef(null);
  const restRef = useRef(restHtml());
  const dashRef = useRef(dashboardHtml());

  // Navigation : "Connexion" → login, CTA "Rejoindre" → register, ancres → scroll.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onClick = (e) => {
      const link = e.target.closest("[data-nav]");
      if (link && link.getAttribute("data-nav")) {
        const dest = link.getAttribute("data-nav");
        if (dest === "login" || dest === "register") {
          e.preventDefault();
          if (dest === "login") onGoLogin?.();
          else onGoRegister?.();
          return;
        }
      }
      const anchor = e.target.closest('a[href^="#"]');
      if (anchor) {
        const id = anchor.getAttribute("href").slice(1);
        if (!id) return;
        const target = root.querySelector(`#${CSS.escape(id)}`);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [onGoLogin, onGoRegister]);

  // Barre de navigation : repli en "pill" flottante au scroll.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const bar = root.querySelector("[data-nav-bar]");
    if (!bar) return;
    const updateNav = () => {
      if (window.scrollY > 14) {
        bar.style.marginTop = "12px"; bar.style.height = "54px";
        bar.style.background = "rgba(255,255,255,.82)";
        bar.style.backdropFilter = "saturate(160%) blur(12px)";
        bar.style.webkitBackdropFilter = "saturate(160%) blur(12px)";
        bar.style.boxShadow = "0 12px 34px -16px rgba(20,30,55,.30)";
        bar.style.borderColor = "var(--border)"; bar.style.borderRadius = "16px";
      } else {
        bar.style.marginTop = "0px"; bar.style.height = "64px";
        bar.style.background = "transparent";
        bar.style.backdropFilter = "none"; bar.style.webkitBackdropFilter = "none";
        bar.style.boxShadow = "none"; bar.style.borderColor = "transparent"; bar.style.borderRadius = "0px";
      }
    };
    updateNav();
    addEventListener("scroll", updateNav, { passive: true });
    return () => removeEventListener("scroll", updateNav);
  }, []);

  // Légère parallaxe souris sur les couches de fond (ciel + montagnes).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (matchMedia("(max-width:860px)").matches) return;
    const layers = Array.from(root.querySelectorAll("[data-px-bg]"));
    if (!layers.length) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const onMove = (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
    const loop = () => {
      cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
      for (const el of layers) {
        const d = parseFloat(el.dataset.depth || 0);
        el.style.transform = `translate3d(${(cx * d * 40).toFixed(1)}px,${(cy * d * 30).toFixed(1)}px,0)`;
      }
      raf = requestAnimationFrame(loop);
    };
    addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => { removeEventListener("mousemove", onMove); cancelAnimationFrame(raf); };
  }, []);

  const navLink = {
    position: "relative", padding: "9px 14px", borderRadius: "10px",
    font: "var(--fw-medium) 14px/1 var(--font-sans)", color: "var(--text-muted)", background: "transparent",
  };

  return (
    <div ref={rootRef} className="otb-landing" data-ota-root="" style={{ minHeight: "100vh" }}>
      {/* Bandeau d'annonce */}
      <a href="#join" data-nav="register" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", height: "40px", background: "var(--ota-navy-800)", color: "#fff", font: "var(--fw-medium) 13px/1 var(--font-sans)", letterSpacing: "-0.005em" }}>
        <span style={{ display: "inline-flex", width: "7px", height: "7px", borderRadius: "50%", background: "var(--ota-sky)", boxShadow: "0 0 0 4px rgba(57,169,255,.18)" }} />
        <span style={{ opacity: 0.9 }}>OtaBill ouvre bientôt ses portes.</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#fff", fontWeight: 600 }}>
          Rejoindre les premiers utilisateurs
          <ArrowRight size={14} />
        </span>
      </a>

      {/* Navigation */}
      <header data-nav="" style={{ position: "sticky", top: 0, zIndex: 40, padding: "0 16px" }}>
        <div data-nav-bar="" style={{ maxWidth: "1180px", margin: "0 auto", padding: "0 12px 0 16px", height: "64px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "24px", border: "1px solid transparent", borderRadius: 0, background: "transparent", transition: "background .4s cubic-bezier(.22,1,.36,1),box-shadow .4s cubic-bezier(.22,1,.36,1),border-color .4s,height .4s cubic-bezier(.22,1,.36,1),border-radius .4s,margin-top .4s cubic-bezier(.22,1,.36,1)" }}>
          <a href="#" style={{ display: "flex", alignItems: "center", flexShrink: 0 }}><img src={`${A}/otarie-lockup.svg`} alt="OtaBill" style={{ height: "28px", display: "block" }} /></a>
          <nav data-nav-links="" style={{ display: "flex", alignItems: "center", gap: "2px" }}>
            <a href="#features" style={navLink}>Fonctionnalités</a>
            <a href="#cycle" style={navLink}>Comment ça marche</a>
            <a href="#otarie" style={navLink}>Otarie IA</a>
            <a href="#activite" style={navLink}>Tableau de bord</a>
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <a href="#" data-nav="login" style={{ padding: "9px 12px", borderRadius: "10px", font: "var(--fw-medium) 14px/1 var(--font-sans)", color: "var(--text-body)" }}>Connexion</a>
            <a className="otb-btn otb-btn--primary otb-btn--sm" href="#join" data-nav="register">Rejoindre</a>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section data-hero="" style={{ position: "relative", overflow: "hidden", isolation: "isolate", zIndex: 0, background: "linear-gradient(180deg,#E7F0F0 0%,#EEF3F2 32%,var(--bg-app) 72%)" }}>
        {/* Halos premium */}
        <div aria-hidden="true" data-px-bg="" data-depth="0.3" style={{ position: "absolute", inset: "-4% -2% 18% -2%", zIndex: 1, background: `url('${A}/hero/sky.webp') center top/cover no-repeat`, opacity: 0.9, WebkitMaskImage: "linear-gradient(180deg,#000 0%,#000 52%,transparent 92%)", maskImage: "linear-gradient(180deg,#000 0%,#000 52%,transparent 92%)", pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, zIndex: 1, opacity: 0.7, pointerEvents: "none", background: "radial-gradient(38rem 26rem at 18% 8%, hsla(170,84%,34%,.14), transparent 70%), radial-gradient(34rem 24rem at 82% 4%, hsla(199,89%,48%,.12), transparent 72%)" }} />
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, zIndex: 1, background: "linear-gradient(180deg,rgba(247,249,251,0) 30%,rgba(247,249,251,.35) 70%,var(--bg-app) 100%)", pointerEvents: "none" }} />

        <div data-hero-inner="" style={{ position: "relative", zIndex: 5, maxWidth: "1180px", margin: "0 auto", padding: "60px 24px 72px" }}>
          <AnimatedGroup variants={heroVariants} className="otb-hero-copy" >
            <div style={{ display: "flex", justifyContent: "center" }}>
              <a href="#otarie" className="otb-pill">
                <span>Nouveau · Assistant Otarie IA intégré</span>
                <span className="otb-pill__sep" />
                <span className="otb-pill__ico">
                  <span className="otb-pill__row">
                    <span className="otb-pill__cell"><ArrowRight size={13} /></span>
                    <span className="otb-pill__cell"><ArrowRight size={13} /></span>
                  </span>
                </span>
              </a>
            </div>
            <h1 style={{ margin: "26px auto 0", maxWidth: "18ch", font: "var(--fw-semibold) clamp(40px,5.6vw,68px)/1.0 var(--font-sans)", letterSpacing: "-0.04em", color: "var(--text-strong)", textAlign: "center", textWrap: "balance" }}>
              Vos devis, vos factures, votre activité. <span style={{ color: "var(--brand)" }}>Au même endroit.</span>
            </h1>
            <p style={{ margin: "22px auto 0", maxWidth: "480px", font: "var(--fw-regular) clamp(16px,1.6vw,18px)/1.55 var(--font-sans)", color: "var(--text-muted)", textAlign: "center", textWrap: "pretty" }}>
              Créez vos documents, suivez vos paiements et gardez une vue claire sur votre activité — sans tableurs dispersés ni logiciel compliqué.
            </p>
            <div style={{ margin: "30px 0 0", display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
              <a className="otb-btn otb-btn--primary otb-btn--lg" href="#join" data-nav="register">Rejoindre les premiers utilisateurs</a>
              <a className="otb-btn otb-btn--ghost otb-btn--lg" href="#cycle">Voir comment ça fonctionne</a>
            </div>
            <div style={{ margin: "28px auto 0", display: "flex", justifyContent: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "stretch", borderTop: "1px solid var(--border)" }}>
                <div style={{ padding: "16px 22px 0", borderRight: "1px solid var(--border)" }}>
                  <div style={{ font: "var(--fw-semibold) 13px/1 var(--font-sans)", color: "var(--text-body)" }}>Aucune carte</div>
                  <div style={{ marginTop: "5px", font: "var(--fw-regular) 12px/1.3 var(--font-sans)", color: "var(--text-muted)" }}>requise pour tester</div>
                </div>
                <div style={{ padding: "16px 22px 0" }}>
                  <div style={{ font: "var(--fw-semibold) 13px/1 var(--font-sans)", color: "var(--text-body)" }}>Prêt en 2 min</div>
                  <div style={{ marginTop: "5px", font: "var(--fw-regular) 12px/1.3 var(--font-sans)", color: "var(--text-muted)" }}>sans configuration</div>
                </div>
              </div>
            </div>
          </AnimatedGroup>

          {/* Cadre application (entrée décalée) */}
          <AnimatedGroup variants={sceneVariants}>
            <div style={{ position: "relative", width: "min(760px,100%)", margin: "56px auto 0" }}>
              <div style={{ position: "relative", borderRadius: "18px", padding: "6px", background: "linear-gradient(180deg, rgba(255,255,255,.7), rgba(255,255,255,.15))", border: "1px solid var(--border)", boxShadow: "var(--shadow-xl)" }}>
                <div style={{ position: "relative" }} dangerouslySetInnerHTML={{ __html: dashRef.current }} />
              </div>
            </div>
          </AnimatedGroup>
        </div>

        {/* Silhouettes de montagnes + fondu */}
        <img data-px-bg="" data-depth="0.6" aria-hidden="true" src={`${A}/hero/mountains-front-left.webp`} alt="" style={{ position: "absolute", left: "-3%", bottom: "-1%", width: "38%", maxWidth: "540px", zIndex: 2, pointerEvents: "none" }} />
        <img data-px-bg="" data-depth="0.7" aria-hidden="true" src={`${A}/hero/mountains-front-right.webp`} alt="" style={{ position: "absolute", right: "-3%", bottom: "-1%", width: "38%", maxWidth: "540px", zIndex: 2, pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "120px", zIndex: 3, background: "linear-gradient(180deg,transparent,var(--bg-app))", pointerEvents: "none" }} />
      </section>

      {/* Sections suivantes (fidèles à la maquette) */}
      <div dangerouslySetInnerHTML={{ __html: restRef.current }} />
    </div>
  );
}
