import React, { useEffect, useRef, useState } from "react";
import { AnimatedGroup } from "@/components/ui/animated-group";
import { LandingSections } from "@/components/landing/LandingSections";
import { HeroBackdrop, backdropFromUrl } from "@/components/landing/HeroBackdrop";
import "../styles/landing.css";

/**
 * LandingPage — page marketing publique d'OtaBill.
 *
 * Navigation flottante, héros à cadre pointillé et cartes flottantes (entrée
 * animée via AnimatedGroup), puis les sections de LandingSections. Styles et
 * jetons (rouge suisse) scopés sous .otb-landing dans styles/landing.css.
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
export function LandingPage({ onGoLogin, onGoRegister }) {
  const rootRef = useRef(null);
  const [fond] = useState(backdropFromUrl);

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

  return (
    <div ref={rootRef} className="otb-landing" data-ota-root="" style={{ minHeight: "100vh" }}>
      {/* Navigation : barre flottante translucide */}
      <header data-nav="" className="otb-nav">
        <div data-nav-bar="" className="otb-nav__bar">
          <a href="#" className="otb-nav__logo"><img src={`${A}/otarie-lockup.svg`} alt="OtaBill" /></a>
          <nav data-nav-links="" className="otb-nav__links">
            <a href="#features">Fonctionnalités</a>
            <a href="#cycle">Comment ça marche</a>
            <a href="#otarie">Otarie IA</a>
            <a href="#activite">Tableau de bord</a>
          </nav>
          <a href="#" data-nav="login" className="otb-nav__cta">Se connecter</a>
        </div>
      </header>

      {/* HERO */}
      <section data-hero="" className="otb-hero">
        <div className={`otb-hero-frame otb-hero-frame--${fond}`}>
          <HeroBackdrop variant={fond} />
          {/* Cartes flottantes */}
          <div className="otb-float otb-float--tl" data-px-bg="" data-depth="0.5" aria-hidden="true">
            <div className="otb-fcard otb-fcard--quote">
              <div className="otb-fcard__eyebrow">Devis D-2026-014</div>
              <div className="otb-fcard__title">Atelier Lumen, Lausanne</div>
              <div className="otb-fcard__amount">CHF 4 860.00</div>
              <div className="otb-fcard__row"><span className="otb-badge otb-badge--success otb-badge--sm">Accepté</span><span className="otb-fcard__muted">il y a 2 min</span></div>
            </div>
            <span className="otb-chip otb-chip--check"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></span>
          </div>

          <div className="otb-float otb-float--tr" data-px-bg="" data-depth="0.4" aria-hidden="true">
            <span className="otb-chip otb-chip--timer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2" /><path d="M10 2h4" /></svg></span>
            <div className="otb-folder">
              <div className="otb-folder__label">Échéances</div>
              <div className="otb-fcard otb-fcard--inner">
                <div className="otb-fcard__title">Facture F-2026-031</div>
                <div className="otb-fcard__muted">Studio Nord · relance prête</div>
                <div className="otb-fcard__muted otb-fcard__tiny">Échéance</div>
                <span className="otb-time">30 nov. · dans 3 jours</span>
              </div>
            </div>
          </div>

          <div className="otb-float otb-float--bl" data-px-bg="" data-depth="0.6" aria-hidden="true">
            <div className="otb-folder">
              <div className="otb-folder__label">Paiements du mois</div>
              <div className="otb-fcard otb-fcard--inner">
                <div className="otb-prow"><span className="otb-num otb-num--ok">12</span><span className="otb-prow__name">Encaissé</span><span className="otb-prow__val">CHF 12 480</span></div>
                <div className="otb-bar"><i style={{ width: "78%" }} /></div>
              </div>
              <div className="otb-fcard otb-fcard--inner">
                <div className="otb-prow"><span className="otb-num otb-num--wait">3</span><span className="otb-prow__name">En attente</span><span className="otb-prow__val">CHF 3 520</span></div>
                <div className="otb-bar otb-bar--wait"><i style={{ width: "22%" }} /></div>
              </div>
            </div>
          </div>

          <div className="otb-float otb-float--br" data-px-bg="" data-depth="0.45" aria-hidden="true">
            <div className="otb-folder">
              <div className="otb-folder__label">Envoi et encaissement</div>
              <div className="otb-tiles">
                <span className="otb-tile" style={{ color: "var(--coral-500)" }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg></span>
                <span className="otb-tile" style={{ color: "var(--ota-navy-900)" }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></svg></span>
                <span className="otb-tile" style={{ color: "var(--brand)" }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 22h18" /><path d="M6 18v-7M10 18v-7M14 18v-7M18 18v-7" /><path d="m12 2 8 5H4z" /></svg></span>
              </div>
            </div>
          </div>

          {/* Contenu central */}
          <AnimatedGroup variants={heroVariants} className="otb-hero-copy">
            <div style={{ display: "flex", justifyContent: "center" }}>
              <span className="otb-hero-icon"><img src={`${A}/otarie-symbol.svg`} alt="" width="72" height="72" /></span>
            </div>
            <h1 className="otb-hero-title">
              Devis, factures, relances.
              <span>Tout avance tout seul.</span>
            </h1>
            <p className="otb-hero-sub">
              OtaBill prépare vos documents, suit vos paiements et relance au bon moment. Conçu pour les indépendants de <span style={{ whiteSpace: "nowrap" }}>Suisse romande<span className="otb-flag" role="img" aria-label="Suisse"><svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><rect width="32" height="32" rx="5" fill="#DA291C" /><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff" /></svg></span></span>
            </p>
            <div style={{ margin: "34px 0 0", display: "flex", justifyContent: "center" }}>
              <a className="otb-btn otb-btn--primary otb-hero-cta" href="#join" data-nav="register">Commencer gratuitement</a>
            </div>
            <div className="otb-hero-trust">Aucune carte bancaire · QR-facture suisse incluse</div>
          </AnimatedGroup>
        </div>
      </section>


      <LandingSections />
    </div>
  );
}
