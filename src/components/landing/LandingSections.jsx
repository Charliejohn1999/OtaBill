import React from "react";
import { BRAND_ASSETS, BrandInlineLockup } from "@/components/BrandMark";

/**
 * LandingSections — tout ce qui suit le héros de la landing.
 *
 * Même grammaire visuelle que le héros : cadres arrondis à fond de points,
 * cartes blanches en relief, titres en deux tons, rouge suisse pour l'action et
 * encre marine pour le texte. Les mini-interfaces sont en HTML/CSS (aucune
 * image) et ne montrent que ce que le produit fait réellement : QR-facture,
 * TVA suisse, conversion devis → facture, relances, Otarie IA qui propose.
 */


const Icon = ({ d, size = 20, sw = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
const I = {
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4A6 6 0 1 1 10.3 18"/><path d="M7 6h1v4"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};

const Eyebrow = ({ children }) => <div className="otb-eyebrow"><span />{children}</div>;
const Title = ({ strong, soft }) => <h2 className="otb-h2">{strong} <span>{soft}</span></h2>;

// QR déterministe (25 × 25) : trois repères, modules pseudo-aléatoires, croix suisse au centre.
const QR_N = 25;
const qrCells = (() => {
  const h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const finder = (i, j) => {
    for (const [a, b] of [[0, 0], [QR_N - 7, 0], [0, QR_N - 7]]) {
      const x = i - a, y = j - b;
      if (x >= 0 && x < 7 && y >= 0 && y < 7) return Math.max(Math.abs(x - 3), Math.abs(y - 3)) !== 2;
    }
    return null;
  };
  const out = [];
  for (let j = 0; j < QR_N; j++) for (let i = 0; i < QR_N; i++) {
    if (Math.abs(i - 12) <= 3 && Math.abs(j - 12) <= 3) { out.push(0); continue; }
    const f = finder(i, j);
    out.push(f === null ? (h(i * 31 + j * 7) > 0.5 ? 1 : 0) : f ? 1 : 0);
  }
  return out;
})();

function QrCode() {
  return (
    <div className="otb-qr" aria-hidden="true">
      {qrCells.map((on, k) => <i key={k} className={on ? "on" : ""} />)}
      <span className="otb-qr__cross"><b /></span>
    </div>
  );
}

const FAQ = [
  ["OtaBill génère-t-il la QR-facture suisse ?", "Oui. Chaque facture en CHF reçoit sa section de paiement avec QR-code, au format SIX. Avec un QR-IBAN, la référence QR à 27 chiffres est calculée automatiquement."],
  ["Je ne suis pas assujetti à la TVA, est-ce que ça marche ?", "Oui. Choisissez votre régime une fois : OtaBill applique les taux suisses en vigueur ou ajoute la mention de non-assujettissement (art. 10 LTVA) sur vos documents."],
  ["Puis-je facturer en euros ou en dollars ?", "Chaque devis et chaque facture a sa propre devise : CHF, EUR, USD ou GBP. Une facture issue d'un devis reprend sa devise."],
  ["Otarie IA peut-elle envoyer des documents à ma place ?", "Non. Otarie lit vos données et prépare des propositions : un brouillon de devis, une relance, une facture à partir d'un devis accepté. Rien n'est créé ni envoyé sans votre confirmation."],
  ["Une facture émise peut-elle être modifiée ?", "Non, et c'est voulu. L'émission fige le numéro, le contenu et le PDF. Pour corriger, vous émettez un avoir, comme l'exige une comptabilité propre."],
  ["Comment rejoindre OtaBill ?", "Les accès ouvrent progressivement. Laissez votre adresse depuis la page d'inscription et nous vous écrivons dès qu'une place se libère."],
];

export function LandingSections() {
  return (
    <>
      {/* Bandeau : fait pour la Suisse */}
      <section className="otb-swiss" aria-label="Pensé pour la Suisse">
        {[
          [I.qr, "QR-facture intégrée", "Section de paiement SIX"],
          [I.percent, "TVA suisse", "Taux en vigueur ou franchise"],
          [I.coins, "Multidevise", "CHF, EUR, USD, GBP"],
          [I.hash, "Numérotation continue", "D- et F-, sans trou"],
        ].map(([d, t, s]) => (
          <div key={t} className="otb-swiss__item">
            <span className="otb-swiss__ico"><Icon d={d} /></span>
            <div><b>{t}</b><small>{s}</small></div>
          </div>
        ))}
      </section>

      {/* Fonctionnalités : bento */}
      <section id="features" className="otb-sec">
        <div className="otb-sec__head">
          <Eyebrow>Fonctionnalités</Eyebrow>
          <Title strong="Tout le cycle de vente," soft="dans un seul outil." />
          <p className="otb-lead">Devis, factures, paiements et relances partagent les mêmes données. Vous saisissez une fois, OtaBill s'occupe du reste.</p>
        </div>

        <div className="otb-bento">
          {/* Devis */}
          <article className="otb-bcard otb-bcard--wide">
            <div className="otb-bcard__text">
              <h3>Des devis nets en deux minutes</h3>
              <p>Lignes, unités, remises et TVA calculées pendant que vous tapez. OtaBill retient vos prestations pour les proposer la fois suivante.</p>
            </div>
            <div className="otb-mock otb-quote" aria-hidden="true">
              <div className="otb-quote__head">
                <div><small>Devis</small><b>D-2026-014</b></div>
                <span className="otb-status otb-status--neutral">Brouillon</span>
              </div>
              <div className="otb-quote__client">Atelier Lumen · Rue du Flon 8, 1003 Lausanne</div>
              <div className="otb-quote__table">
                <div className="otb-quote__row otb-quote__row--h"><span>Prestation</span><span>Qté</span><span>Prix</span><span>Total</span></div>
                <div className="otb-quote__row"><span>Identité visuelle</span><span>1 forfait</span><span>2 400.00</span><span>2 400.00</span></div>
                <div className="otb-quote__row"><span>Site vitrine, 5 pages</span><span>1 forfait</span><span>1 850.00</span><span>1 850.00</span></div>
                <div className="otb-quote__row otb-quote__row--typing"><span>Séance photo<i /></span><span>4 h</span><span>110.00</span><span>440.00</span></div>
              </div>
              <div className="otb-quote__totals">
                <div><span>Sous-total</span><span>4 690.00</span></div>
                <div><span>TVA 8,1 %</span><span>379.90</span></div>
                <div className="otb-quote__total"><span>Total CHF</span><span>5 069.90</span></div>
              </div>
            </div>
          </article>

          {/* QR-facture */}
          <article className="otb-bcard">
            <div className="otb-bcard__text">
              <h3>QR-facture prête à payer</h3>
              <p>Votre client scanne, sa banque remplit tout. Le paiement arrive avec la bonne référence.</p>
            </div>
            <div className="otb-mock otb-slip" aria-hidden="true">
              <div className="otb-slip__perf" />
              <div className="otb-slip__body">
                <QrCode />
                <div className="otb-slip__info">
                  <small>Compte</small><b>CH44 3199 9123 0008 8901 2</b>
                  <small>Référence</small><b>21 00000 00003 13947 14300 09017</b>
                  <small>Montant</small><b className="otb-slip__amt">CHF 5 069.90</b>
                </div>
              </div>
            </div>
          </article>

          {/* Conversion */}
          <article className="otb-bcard">
            <div className="otb-bcard__text">
              <h3>Le devis accepté devient facture</h3>
              <p>Un clic, sans rien retaper. Client, lignes et devise suivent.</p>
            </div>
            <div className="otb-mock otb-convert" aria-hidden="true">
              <div className="otb-convert__doc">
                <small>Devis D-2026-014</small><b>CHF 5 069.90</b>
                <span className="otb-status otb-status--ok">Accepté</span>
              </div>
              <span className="otb-convert__arrow"><Icon d={I.arrow} size={18} sw={2.2} /></span>
              <div className="otb-convert__doc otb-convert__doc--new">
                <small>Facture F-2026-031</small><b>CHF 5 069.90</b>
                <span className="otb-status otb-status--neutral">Brouillon</span>
              </div>
            </div>
          </article>

          {/* Relances */}
          <article className="otb-bcard otb-bcard--wide">
            <div className="otb-bcard__text">
              <h3>Les relances partent au bon moment</h3>
              <p>À l'échéance, OtaBill prépare un rappel courtois, puis un second si besoin. Dès que le paiement est saisi, tout s'arrête.</p>
            </div>
            <div className="otb-mock otb-timeline" aria-hidden="true">
              {[
                ["done", "Facture envoyée", "F-2026-031 · Studio Nord", "2 nov."],
                ["done", "Échéance atteinte", "Net 30 · CHF 3 520.00", "30 nov."],
                ["done", "Premier rappel envoyé", "Ton courtois, PDF joint", "3 déc."],
                ["paid", "Paiement reçu", "Relances arrêtées", "5 déc."],
              ].map(([state, t, s, date]) => (
                <div key={t} className={`otb-timeline__step is-${state}`}>
                  <span className="otb-timeline__dot">{state === "paid" ? <Icon d={I.check} size={12} sw={3} /> : null}</span>
                  <div><b>{t}</b><small>{s}</small></div>
                  <time>{date}</time>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* Parcours */}
      <section id="cycle" className="otb-sec">
        <div className="otb-sec__head otb-sec__head--center">
          <Eyebrow>Comment ça marche</Eyebrow>
          <Title strong="Du premier devis" soft="au dernier franc encaissé." />
        </div>
        <ol className="otb-flow">
          {[
            ["Créez", "Un devis en quelques lignes, ou demandé à Otarie.", "Brouillon", "neutral"],
            ["Envoyez", "Un e-mail propre avec le PDF figé en pièce jointe.", "Envoyé", "info"],
            ["Convertissez", "Le devis accepté devient une facture en un clic.", "Accepté", "ok"],
            ["Encaissez", "QR-facture, suivi des échéances et relances.", "Payée", "brand"],
          ].map(([t, s, pill, tone], i) => (
            <li key={t} className="otb-flow__step">
              <span className="otb-flow__num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{t}</h3>
              <p>{s}</p>
              <span className={`otb-status otb-status--${tone}`}>{pill}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Tableau de bord */}
      <section id="activite" className="otb-sec">
        <div className="otb-sec__head otb-sec__head--split">
          <div>
            <Eyebrow>Tableau de bord</Eyebrow>
            <Title strong="Ce qui est payé, ce qui attend," soft="ce qui est en retard." />
          </div>
          <p className="otb-lead">Une seule vue pour savoir où vous en êtes et quoi faire ensuite. Chiffres en temps réel, par devise.</p>
        </div>
        <div className="otb-frame otb-dash" aria-hidden="true">
          <div className="otb-dash__kpis">
            {[
              ["Encaissé ce mois", "CHF 28 940", "+12 % vs octobre", "up"],
              ["À encaisser", "CHF 4 580", "6 factures ouvertes", ""],
              ["Devis en attente", "6", "CHF 12 340 au total", ""],
              ["En retard", "2", "Relances prêtes", "warn"],
            ].map(([l, v, s, tone]) => (
              <div key={l} className="otb-kpi">
                <small>{l}</small><b>{v}</b><span className={tone ? `is-${tone}` : ""}>{s}</span>
              </div>
            ))}
          </div>
          <div className="otb-dash__grid">
            <div className="otb-card otb-docs">
              <div className="otb-card__head"><b>Documents récents</b><span>Tout voir</span></div>
              {[
                ["F-2026-031", "Studio Nord", "CHF 3 520.00", "Payée", "ok"],
                ["D-2026-014", "Atelier Lumen", "CHF 5 069.90", "Accepté", "ok"],
                ["F-2026-029", "Café du Marché", "CHF 1 280.00", "En retard", "warn"],
                ["F-2026-030", "Brun & Fils SA", "EUR 2 900.00", "Envoyée", "info"],
              ].map(([n, c, a, s, tone]) => (
                <div key={n} className="otb-docs__row">
                  <span className="otb-docs__num">{n}</span><span>{c}</span><span className="otb-docs__amt">{a}</span>
                  <span className={`otb-status otb-status--${tone}`}>{s}</span>
                </div>
              ))}
            </div>
            <div className="otb-card otb-chart">
              <div className="otb-card__head"><b>Encaissements</b><span>6 derniers mois</span></div>
              <div className="otb-chart__bars">
                {[["juin", 46], ["juil.", 58], ["août", 41], ["sept.", 67], ["oct.", 74], ["nov.", 88]].map(([m, v], i) => (
                  <div key={m} className="otb-chart__col">
                    <i style={{ height: `${v}%` }} className={i === 5 ? "is-now" : ""} />
                    <small>{m}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Otarie IA */}
      <section id="otarie" className="otb-sec">
        <div className="otb-ai">
          <div className="otb-ai__text">
            <div className="otb-ai__badge"><img src={BRAND_ASSETS.mark} alt="" width="22" height="22" />Otarie IA</div>
            <h2 className="otb-h2 otb-h2--inv">Un copilote qui propose. <span>Vous décidez.</span></h2>
            <p>Otarie lit vos devis, factures et clients pour répondre à vos questions et préparer le travail. Chaque proposition attend votre confirmation.</p>
            <ul>
              <li><Icon d={I.check} size={16} sw={2.4} />Préparer un devis à partir d'une demande client</li>
              <li><Icon d={I.check} size={16} sw={2.4} />Proposer une relance pour une facture impayée</li>
              <li><Icon d={I.check} size={16} sw={2.4} />Transformer un devis accepté en facture</li>
            </ul>
            <div className="otb-ai__note"><Icon d={I.shield} size={16} />Lecture limitée à votre compte. Aucun envoi, aucune suppression, aucun paiement.</div>
          </div>
          <div className="otb-chat" aria-hidden="true">
            <div className="otb-chat__bar"><img src={BRAND_ASSETS.mark} alt="" width="26" height="26" /><b>Otarie</b><span>en ligne</span></div>
            <div className="otb-chat__msg otb-chat__msg--me">Qui ne m'a pas encore payé ce mois-ci ?</div>
            <div className="otb-chat__msg">Deux factures sont en retard : <b>F-2026-029</b> (Café du Marché, CHF 1 280.00) et <b>F-2026-027</b> (Studio Hélice, CHF 640.00). Je prépare une relance pour la première ?</div>
            <div className="otb-chat__proposal">
              <div className="otb-chat__ptitle"><Icon d={I.bell} size={16} />Proposition de relance</div>
              <p>Bonjour, sauf erreur de notre part, la facture F-2026-029 du 28 octobre reste ouverte. Vous trouverez le PDF et la QR-facture en pièce jointe…</p>
              <div className="otb-chat__actions"><span className="otb-chat__ok">Confirmer</span><span>Modifier</span></div>
            </div>
            <div className="otb-chat__input"><span>Demander à Otarie…</span><i><Icon d={I.send} size={15} sw={2} /></i></div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="otb-sec otb-faq">
        <div className="otb-sec__head">
          <Eyebrow>Questions fréquentes</Eyebrow>
          <Title strong="Les réponses" soft="avant de commencer." />
        </div>
        <div className="otb-faq__list">
          {FAQ.map(([q, a]) => (
            <details key={q} className="otb-faq__item">
              <summary>{q}<span className="otb-faq__plus"><Icon d={I.plus} size={16} sw={2} /></span></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Appel final */}
      <section id="join" className="otb-sec">
        <div className="otb-frame otb-final">
          <span className="otb-hero-icon otb-final__icon"><img src={BRAND_ASSETS.symbol} alt="" width="64" height="64" /></span>
          <h2 className="otb-h2 otb-h2--xl">Moins d'administratif. <span>Plus de temps pour vos clients.</span></h2>
          <p className="otb-lead">Rejoignez les premiers indépendants romands qui facturent avec OtaBill.</p>
          <div className="otb-final__ctas">
            <a className="otb-btn otb-btn--primary otb-hero-cta" href="#join" data-nav="register">Commencer gratuitement</a>
            <a className="otb-final__ghost" href="#" data-nav="login">J'ai déjà un compte</a>
          </div>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="otb-foot">
        <div className="otb-foot__top">
          <div className="otb-foot__brand">
            <BrandInlineLockup symbol={38} text={22} gap={9} />
            <p>Devis, factures et relances pour les indépendants de Suisse romande, avec Otarie IA comme copilote.</p>
          </div>
          <nav className="otb-foot__cols" aria-label="Pied de page">
            <div><b>Produit</b><a href="#features">Fonctionnalités</a><a href="#cycle">Comment ça marche</a><a href="#otarie">Otarie IA</a><a href="#faq">Questions fréquentes</a></div>
            <div><b>Compte</b><a href="#" data-nav="login">Se connecter</a><a href="#join" data-nav="register">Créer un compte</a><a href="#">Aide</a><a href="#">Contact</a></div>
            <div><b>Légal</b><a href="#">Mentions légales</a><a href="#">Confidentialité</a><a href="#">Conditions générales</a></div>
          </nav>
        </div>
        <div className="otb-foot__bottom">
          <span>© 2026 OtaBill</span>
          <span>
            Fait en Suisse
            <svg className="otb-foot__flag" viewBox="0 0 32 32" width="14" height="14" role="img" aria-label="Suisse"><rect width="32" height="32" rx="5" fill="#DA291C" /><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff" /></svg>
            · Conçu par <a href="https://hiboot.ch" target="_blank" rel="noopener" title="Hiboot, studio digital en Suisse romande">Hiboot</a>
          </span>
        </div>
      </footer>
    </>
  );
}
