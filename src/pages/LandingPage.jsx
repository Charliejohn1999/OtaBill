import React, { useEffect, useRef } from "react";
import { BRAND_ASSETS, BrandInlineLockup } from "@/components/BrandMark";
import { AnimatedGroup } from "@/components/ui/animated-group";
import { LandingSections } from "@/components/landing/LandingSections";
import { HeroBackdrop } from "@/components/landing/HeroBackdrop";
import "../styles/landing.css";

/**
 * LandingPage — page marketing publique d'OtaBill.
 *
 * Navigation flottante, héros sur mosaïque animée (HeroBackdrop), entrée
 * animée via AnimatedGroup, puis les sections de LandingSections. Styles et
 * jetons (rouge suisse) scopés sous .otb-landing dans styles/landing.css.
 */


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

  return (
    <div ref={rootRef} className="otb-landing" data-ota-root="" style={{ minHeight: "100vh" }}>
      {/* Navigation : barre flottante translucide */}
      <header data-nav="" className="otb-nav">
        <div data-nav-bar="" className="otb-nav__bar">
          <a href="#" className="otb-nav__logo" aria-label="OtaBill"><BrandInlineLockup /></a>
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
        <div className="otb-hero-frame otb-hero-frame--cases">
          <HeroBackdrop />
          {/* Contenu central */}
          <AnimatedGroup variants={heroVariants} className="otb-hero-copy">
            <div style={{ display: "flex", justifyContent: "center" }}>
              <span className="otb-hero-icon"><img src={BRAND_ASSETS.symbol} alt="" width="72" height="72" /></span>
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
