import React, { useEffect } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  CreditCard,
  Eye,
  FileText,
  LayoutDashboard,
  ReceiptText,
  RefreshCw,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge, Button, OtarieOrb, StatCard } from "../design-system";
import { BrandLockup } from "../components/BrandMark";
import "./LandingPage.css";

import heroSky from "../../OtaBill Design System/Refonte landing page/assets/hero/sky.webp";
import heroDashboard from "../../OtaBill Design System/Refonte landing page/assets/hero/otabill-dashboard.webp";
import mountainLeft from "../../OtaBill Design System/Refonte landing page/assets/hero/mountains-front-left.webp";
import mountainRight from "../../OtaBill Design System/Refonte landing page/assets/hero/mountains-front-right.webp";
import phones from "../../OtaBill Design System/Refonte landing page/assets/phones.png";

const features = [
  { icon: FileText, title: "Devis professionnels", text: "Des devis nets, prêts à envoyer et à transformer en factures." },
  { icon: ReceiptText, title: "Factures personnalisées", text: "Votre logo, vos couleurs, vos mentions et vos paramètres." },
  { icon: CreditCard, title: "Suivi des paiements", text: "Échéances, encaissements et retards visibles en un coup d'œil." },
  { icon: Users, title: "Gestion des clients", text: "Coordonnées, documents et historique réunis au même endroit." },
  { icon: Bell, title: "Relances rapides", text: "Repérez les documents à suivre et relancez sans perdre le fil." },
  { icon: Sparkles, title: "Assistant Ota", text: "Structurez vos brouillons et rédigez des lignes plus vite." },
  { icon: Eye, title: "Aperçu PDF en direct", text: "Visualisez le rendu avant de sauvegarder ou d'envoyer." },
  { icon: LayoutDashboard, title: "Tableau de bord", text: "Comprenez ce qui est signé, payé ou en attente." },
];

const cycle = [
  { icon: FileText, title: "Créez votre devis", text: "Lignes, montants, conditions et aperçu dans le même éditeur." },
  { icon: Send, title: "Envoyez-le", text: "Un document propre, prêt à partager avec votre client." },
  { icon: Check, title: "Suivez la réponse", text: "Gardez une vue claire sur les statuts et les actions à faire." },
  { icon: RefreshCw, title: "Transformez en facture", text: "Passez du devis accepté à la facture sans tout retaper." },
  { icon: CreditCard, title: "Suivez le paiement", text: "Encaissements, retards et relances restent visibles." },
];

const documents = [
  ["INV-2026-0143", "Studio Marin", "2 400,00 €", "Payé", "success"],
  ["DEV-2026-0014", "Atelier Nord", "6 048,00 €", "En attente", "warning"],
  ["INV-2026-0140", "Café Lumen", "1 280,00 €", "En retard", "danger"],
  ["INV-2026-0145", "Brun & Filles", "3 900,00 €", "Payé", "success"],
];

export function LandingPage({ onGoLogin, onGoRegister }) {
  useEffect(() => {
    document.title = "OtaBill - Devis, factures et IA";
  }, []);

  return (
    <div data-theme="light" className="otb-ds-scope otb-landing">
      <a className="otb-landing__announce" href="#join">
        <span className="otb-landing__announce-dot" />
        <span>OtaBill ouvre bientôt ses portes.</span>
        <strong>Rejoindre les premiers utilisateurs <ArrowRight size={14} /></strong>
      </a>

      <header className="otb-landing__header">
        <div className="otb-landing__nav">
          <a href="#top" aria-label="OtaBill">
            <BrandLockup height={30} />
          </a>
          <nav aria-label="Navigation principale">
            <a href="#features">Fonctionnalités</a>
            <a href="#cycle">Comment ça marche</a>
            <a href="#otarie">Otarie IA</a>
            <a href="#activite">Tableau de bord</a>
          </nav>
          <div className="otb-landing__nav-actions">
            <button type="button" className="otb-landing__login" onClick={onGoLogin}>Connexion</button>
            <Button size="sm" onClick={onGoRegister}>Rejoindre</Button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="otb-landing__hero">
          <img className="otb-landing__hero-sky" src={heroSky} alt="" aria-hidden="true" />
          <div className="otb-landing__hero-overlay" aria-hidden="true" />
          <div className="otb-landing__hero-inner">
            <div className="otb-landing__hero-copy">
              <span className="otb-landing__eyebrow"><span />Devis · Factures · Paiements</span>
              <h1>Vos devis, vos factures et votre activité. <strong>Enfin au même endroit.</strong></h1>
              <p>
                Créez vos documents, suivez vos paiements et gardez une vue claire sur votre activité,
                sans tableurs dispersés ni logiciel compliqué.
              </p>
              <div className="otb-landing__hero-actions">
                <Button size="lg" onClick={onGoRegister} iconRight={<ArrowRight size={17} />}>Rejoindre les premiers utilisateurs</Button>
                <Button as="a" href="#cycle" variant="secondary" size="lg">Voir comment ça fonctionne</Button>
              </div>
              <div className="otb-landing__checks">
                <span><Check size={16} />Aucune carte bancaire</span>
                <span><Check size={16} />Prêt en quelques minutes</span>
              </div>
            </div>

            <div className="otb-landing__hero-scene" aria-label="Aperçu du tableau de bord OtaBill">
              <div className="otb-landing__dashboard-frame">
                <img src={heroDashboard} alt="Tableau de bord OtaBill avec revenus, factures payées et documents en attente" />
              </div>
              <div className="otb-landing__float-card otb-landing__float-card--revenue">
                <span>Chiffre d'affaires</span>
                <strong>28 940 €</strong>
                <svg viewBox="0 0 150 34" aria-hidden="true">
                  <path d="M0 26 L30 20 L60 23 L90 12 L120 15 L150 4 L150 34 L0 34 Z" />
                  <path d="M0 26 L30 20 L60 23 L90 12 L120 15 L150 4" />
                </svg>
              </div>
              <div className="otb-landing__float-card otb-landing__float-card--paid">
                <CreditCard size={18} />
                <div><span>Paiement reçu</span><strong>2 450,00 €</strong></div>
              </div>
              <div className="otb-landing__float-card otb-landing__float-card--sent">
                <Send size={17} />
                <div><span>Devis envoyé</span><strong>DEV-2026-014</strong></div>
              </div>
              <div className="otb-landing__float-card otb-landing__float-card--ai">
                <OtarieOrb size={22} state="generating" />
                <div><span>Relance prête</span><strong>Ota a préparé un rappel</strong></div>
              </div>
            </div>
          </div>
          <img className="otb-landing__mountain otb-landing__mountain--left" src={mountainLeft} alt="" aria-hidden="true" />
          <img className="otb-landing__mountain otb-landing__mountain--right" src={mountainRight} alt="" aria-hidden="true" />
        </section>

        <section id="features" className="otb-landing__section">
          <div className="otb-landing__section-head">
            <span>Tout au même endroit</span>
            <h2>Une entreprise bien gérée ne devrait pas dépendre de cinq outils et trois feuilles Excel.</h2>
            <p>OtaBill réunit création de documents, suivi commercial et gestion des paiements dans une seule interface.</p>
          </div>
          <div className="otb-landing__feature-grid">
            {features.map(({ icon: Icon, title, text }) => (
              <article className="otb-landing__feature" key={title}>
                <span><Icon size={21} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="cycle" className="otb-landing__section">
          <div className="otb-landing__section-head">
            <span>Le cycle complet</span>
            <h2>Du premier devis au dernier paiement, rien ne se perd.</h2>
            <p>Chaque document avance d'une étape à l'autre sans ressaisie. Vous voyez toujours où en est chaque client.</p>
          </div>
          <div className="otb-landing__cycle-grid">
            {cycle.map(({ icon: Icon, title, text }, index) => (
              <article className="otb-landing__cycle-card" key={title}>
                <div><span><Icon size={18} /></span><strong>{String(index + 1).padStart(2, "0")}</strong></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="otb-landing__section otb-landing__split">
          <div>
            <span className="otb-landing__kicker">Sur mobile</span>
            <h2>Votre activité dans votre poche.</h2>
            <p>Créez une facture, encaissez un paiement, relancez un client. Tout reste synchronisé, où que vous soyez.</p>
            <ul>
              <li><Check size={17} />Facturez et envoyez en déplacement</li>
              <li><Check size={17} />Notifications de paiement en temps réel</li>
              <li><Check size={17} />Relances et rappels en un geste</li>
            </ul>
            <Button as="a" href="#join" variant="secondary" size="lg">Découvrir l'application</Button>
          </div>
          <img src={phones} alt="Interface mobile OtaBill avec tableau de bord et liste de factures" />
        </section>

        <section id="activite" className="otb-landing__section">
          <div className="otb-landing__section-head">
            <span>Suivi de l'activité</span>
            <h2>Voyez immédiatement ce qui est signé, payé ou en retard.</h2>
            <p>Un tableau clair de vos devis et factures, avec les prochaines échéances et les documents qui demandent une action.</p>
          </div>
          <div className="otb-landing__activity">
            <div className="otb-landing__stats">
              <StatCard label="Encaissé ce mois" value="28 940 €" delta="+12%" sub="vs mois dernier" />
              <StatCard label="À encaisser" value="4 580 €" sub="6 factures" />
              <StatCard label="Devis en attente" value="6" sub="2 340 €" />
              <StatCard label="Clients actifs" value="42" delta="+8" sub="ce mois" />
            </div>
            <div className="otb-landing__activity-body">
              <div className="otb-landing__documents">
                <div className="otb-landing__panel-title"><strong>Documents récents</strong><span>Tout voir</span></div>
                {documents.map(([number, client, amount, status, variant]) => (
                  <div className="otb-landing__doc-row" key={number}>
                    <span>{number}</span>
                    <strong>{client}</strong>
                    <em>{amount}</em>
                    <Badge variant={variant} size="sm">{status}</Badge>
                  </div>
                ))}
              </div>
              <div className="otb-landing__chart">
                <div className="otb-landing__panel-title"><strong>Revenus</strong><span>6 derniers mois</span></div>
                <svg viewBox="0 0 280 150" preserveAspectRatio="none" aria-label="Courbe de revenus">
                  <path className="fill" d="M0 110 L56 92 L112 98 L168 60 L224 64 L280 28 L280 150 L0 150 Z" />
                  <path className="line" d="M0 110 L56 92 L112 98 L168 60 L224 64 L280 28" />
                  <circle cx="280" cy="28" r="4" />
                </svg>
                <div className="otb-landing__ai-note"><OtarieOrb size={18} state="idle" />+12 % ce mois. 3 factures à relancer.</div>
              </div>
            </div>
          </div>
        </section>

        <section id="otarie" className="otb-landing__section otb-landing__otarie">
          <div>
            <span className="otb-landing__kicker">Otarie IA</span>
            <h2>Un copilote discret pour aller plus vite.</h2>
            <p>Ota vous aide à structurer un brief, rédiger des lignes de prestations et garder des documents plus professionnels.</p>
          </div>
          <div className="otb-landing__prompt-card">
            <div><OtarieOrb size={28} state="generating" /><strong>Ask Ota</strong></div>
            <p>CRM avec migration des données et formation utilisateur 1200 €</p>
            <article>
              <span>Implémentation CRM et migration des données</span>
              <small>Configuration du CRM, migration des données existantes et accompagnement à la prise en main.</small>
            </article>
          </div>
        </section>

        <section id="join" className="otb-landing__cta">
          <div>
            <BrandLockup height={34} />
            <h2>Commencez avec une base propre pour vos devis et factures.</h2>
            <p>Rejoignez les premiers utilisateurs et faites entrer votre facturation dans un espace plus clair.</p>
          </div>
          <div>
            <Button size="lg" onClick={onGoRegister} iconRight={<ArrowRight size={17} />}>Créer mon compte</Button>
            <Button size="lg" variant="secondary" onClick={onGoLogin}>J'ai déjà un compte</Button>
          </div>
        </section>
      </main>
    </div>
  );
}
