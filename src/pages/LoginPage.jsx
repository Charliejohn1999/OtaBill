import React, { useEffect, useState } from "react";
import { Mail, Lock, Eye, EyeOff, AlertCircle, Loader2, Moon, Sun, FileCheck2, QrCode, Sparkles, Percent, Coins, Hash, BellRing } from "lucide-react";
import { api } from "../utils/api";
import { BRAND_ASSETS, BrandWordmark } from "../components/BrandMark";
import "../styles/login.css";

export function LoginPage({ onLogin, onGoRegister, dark, setDark }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // "login" | "forgot" | "reset" — le mode reset s'active quand l'utilisateur
  // arrive depuis le lien envoyé par email (?reset_token=…).
  const [resetToken] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("reset_token") || "";
  });
  const [mode, setMode] = useState(resetToken ? "reset" : "login");

  // Lien de vérification d'email (?verify_token=…) : on confirme l'adresse en
  // arrivant sur la page, puis on nettoie l'URL.
  useEffect(() => {
    const verifyToken = new URLSearchParams(window.location.search).get("verify_token");
    if (!verifyToken) return;
    window.history.replaceState({}, "", window.location.pathname);
    api.auth.verifyEmail(verifyToken)
      .then(() => setNotice("Adresse email confirmée. Tu peux te connecter."))
      .catch((err) => setError(err.message || "Lien de vérification invalide ou expiré."));
  }, []);
  const [googleError] = useState(() => {
    if (typeof window === "undefined") return "";
    const code = new URLSearchParams(window.location.search).get("auth_error");
    if (code === "registration_closed") return "Les inscriptions sont actuellement fermées.";
    return code ? "Connexion Google impossible. Réessaie ou utilise ton email." : "";
  });

  const switchMode = (next) => {
    setMode(next);
    setError("");
    setNotice("");
    setUnverifiedEmail("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setUnverifiedEmail("");
    setLoading(true);
    try {
      const { user } = await api.auth.login(email, password);
      onLogin(user);
    } catch (err) {
      setError(err.message || "Email ou mot de passe incorrect.");
      if (err.code === "EMAIL_NOT_VERIFIED") setUnverifiedEmail(email.trim());
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setLoading(true);
    setError("");
    try {
      await api.auth.resendVerification(unverifiedEmail);
      setNotice("Si ce compte attend une confirmation, un nouveau lien vient d'être envoyé. Vérifie aussi les spams.");
      setUnverifiedEmail("");
    } catch (err) {
      setError(err.message || "Impossible de renvoyer le lien pour le moment.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.auth.forgotPassword(email);
      setNotice("Si un compte existe pour cette adresse, un lien de réinitialisation vient de partir. Pense à vérifier tes spams.");
    } catch (err) {
      setError(err.message || "Impossible d'envoyer le lien pour le moment.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setLoading(true);
    try {
      await api.auth.resetPassword(resetToken, password);
      // Nettoie le jeton de l'URL pour qu'un rechargement ne retombe pas sur
      // le formulaire de réinitialisation avec un jeton déjà consommé.
      window.history.replaceState({}, "", window.location.pathname);
      setPassword("");
      switchMode("login");
      setNotice("Mot de passe mis à jour. Tu peux te connecter.");
    } catch (err) {
      setError(err.message || "Lien invalide ou expiré. Redemande un lien.");
    } finally {
      setLoading(false);
    }
  };

  const formSubmit = mode === "forgot" ? handleForgot : mode === "reset" ? handleReset : handleSubmit;
  const heading = mode === "forgot"
    ? "Mot de passe oublié"
    : mode === "reset"
      ? "Nouveau mot de passe"
      : "Bon retour !";
  const sub = mode === "forgot"
    ? "Recevez un lien de réinitialisation par email."
    : mode === "reset"
      ? "Choisissez un nouveau mot de passe."
      : "Connectez-vous à votre espace.";

  return (
    <div className="otb-auth" data-theme={dark ? "dark" : "light"}>
      {/* ============================ Panneau de marque ============================ */}
      <aside className="otb-auth__brand" aria-label="À propos d'OtaBill">
        <div className="otb-auth__tiles" aria-hidden="true" />

        <div className="otb-auth__inset otb-auth__top">
          <a className="otb-auth__logo" href="/" aria-label="OtaBill, accueil" data-enter="" style={{ "--d": "0ms" }}>
            <span className="otb-auth__logo-mark"><img src={BRAND_ASSETS.symbol} alt="" /></span>
            <BrandWordmark height={22} />
          </a>
        </div>

        <div className="otb-auth__mid">
          <div className="otb-auth__inset otb-auth__hero">
            <h2 className="otb-auth__title" data-enter="" style={{ "--d": "140ms" }}>
              Facturez sereinement. <span>Encaissez sans courir.</span>
            </h2>
            <p className="otb-auth__copy" data-enter="" style={{ "--d": "380ms" }}>
              Devis, factures et relances au même endroit. Otarie IA prépare le travail, vous gardez la main.
            </p>
          </div>

          <div className="otb-auth__reel" aria-label="Ce que fait OtaBill">
            <div className="otb-auth__track">
              {[...FEATURES, ...FEATURES].map((f, i) => (
                <figure key={i} className="otb-auth__card" aria-hidden={i >= FEATURES.length || undefined}
                  data-enter="lift" style={{ "--d": `${560 + Math.min(i, 3) * 90}ms` }}>
                  <p>{f.text}</p>
                  <figcaption className="otb-auth__card-foot">
                    <span><b>{f.title}</b><small>{f.meta}</small></span>
                    <span className={`otb-auth__card-ico otb-auth__card-ico--${f.tone}`}><f.Icon /></span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          <div className="otb-auth__inset otb-auth__trust">
            <div className="otb-auth__rule" style={{ "--d": "900ms" }}>
              <span data-enter="fade" style={{ "--d": "960ms" }}>Pensé pour la Suisse</span>
            </div>
            <div className="otb-auth__marks">
              {SWISS.map(([Icon, label], i) => (
                <span key={label} className="otb-auth__mark" data-enter="fade" style={{ "--d": `${1040 + i * 60}ms` }}>
                  <Icon aria-hidden="true" />{label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="otb-auth__inset otb-auth__bottom">
          <p className="otb-auth__legal" data-enter="fade" style={{ "--d": "1200ms" }}>
            © 2026 OtaBill · Fait en Suisse <SwissFlag />
          </p>
        </div>
      </aside>

      {/* ============================ Connexion ============================ */}
      <main className="otb-auth__main">
        <button type="button" className="otb-auth__theme" onClick={() => setDark(!dark)}
          aria-label={dark ? "Passer en thème clair" : "Passer en thème sombre"}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="otb-auth__center">
          <section className="otb-auth__panel" aria-labelledby="otb-auth-title">
            <h1 className="otb-auth__h1" id="otb-auth-title" data-enter="" style={{ "--d": "260ms" }}>{heading}</h1>
            <p className="otb-auth__sub" data-enter="" style={{ "--d": "360ms" }}>{sub}</p>

            {mode === "login" && (
              <>
                <button type="button" className="otb-auth__google" data-enter="" style={{ "--d": "440ms" }}
                  onClick={() => { window.location.href = api.auth.googleUrl(); }}>
                  <span className="otb-auth__google-g" aria-hidden="true"><GoogleG /></span>
                  <span>Continuer avec Google</span>
                </button>
                <div className="otb-auth__or" role="separator" style={{ "--d": "500ms" }}>
                  <span data-enter="fade" style={{ "--d": "540ms" }}>Ou avec votre email</span>
                </div>
              </>
            )}

            <form className="otb-auth__form" onSubmit={formSubmit}>
              {mode !== "reset" && (
                <div className="otb-auth__field" data-enter="" style={{ "--d": "580ms" }}>
                  <label className="otb-auth__label" htmlFor="otb-auth-email">Email</label>
                  <div className="otb-auth__control">
                    <Mail className="otb-auth__control-ico" aria-hidden="true" />
                    <input className="otb-auth__input" id="otb-auth-email" type="email" autoComplete="email"
                      value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com" required />
                  </div>
                </div>
              )}
              {mode !== "forgot" && (
                <div className="otb-auth__field" data-enter="" style={{ "--d": "650ms" }}>
                  <label className="otb-auth__label" htmlFor="otb-auth-password">
                    {mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}
                  </label>
                  <div className="otb-auth__control">
                    <Lock className="otb-auth__control-ico" aria-hidden="true" />
                    <input className="otb-auth__input" id="otb-auth-password" type={showPassword ? "text" : "password"}
                      autoComplete={mode === "reset" ? "new-password" : "current-password"}
                      value={password} onChange={e => setPassword(e.target.value)}
                      placeholder={mode === "reset" ? "8 caractères minimum" : "Votre mot de passe"}
                      minLength={mode === "reset" ? 8 : undefined} required />
                    <button type="button" className="otb-auth__reveal" onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      aria-pressed={showPassword} aria-controls="otb-auth-password">
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {mode === "login" && (
                <div className="otb-auth__row" data-enter="" style={{ "--d": "720ms" }}>
                  <button type="button" className="otb-auth__link" onClick={() => switchMode("forgot")}>
                    Mot de passe oublié ?
                  </button>
                </div>
              )}

              {(error || googleError) && (
                <div role="alert" className="otb-auth__msg otb-auth__msg--error">
                  <AlertCircle size={15} /> <span>{error || googleError}</span>
                </div>
              )}
              {unverifiedEmail && (
                <button type="button" disabled={loading} onClick={resendVerification} className="otb-auth__link otb-auth__resend">
                  Renvoyer l'email de confirmation
                </button>
              )}
              {notice && (
                <div role="status" className="otb-auth__msg otb-auth__msg--notice">{notice}</div>
              )}

              <button type="submit" disabled={loading} className="otb-auth__cta" data-enter="" style={{ "--d": "800ms" }}>
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> Un instant…</>
                  : mode === "forgot" ? "Envoyer le lien" : mode === "reset" ? "Mettre à jour le mot de passe" : "Se connecter"}
              </button>
            </form>

            <p className="otb-auth__switch" data-enter="fade" style={{ "--d": "980ms" }}>
              {mode === "login" ? (
                <>Pas encore de compte ? <button type="button" onClick={onGoRegister}>Créer un compte</button></>
              ) : (
                <button type="button" onClick={() => switchMode("login")}>Retour à la connexion</button>
              )}
            </p>
          </section>
        </div>

        <nav className="otb-auth__foot" aria-label="Liens">
          <a href="/" data-enter="fade" style={{ "--d": "1100ms" }}>Accueil</a>
          <span data-enter="fade" style={{ "--d": "1140ms" }}>
            Conçu par <a href="https://hiboot.ch" target="_blank" rel="noopener">Hiboot</a>
          </span>
        </nav>
      </main>
    </div>
  );
}

// Ce que le produit fait réellement : pas de faux clients ni de faux témoignages.
const FEATURES = [
  { Icon: FileCheck2, tone: "red", title: "Devis vers facture", meta: "En un clic",
    text: "Le devis accepté devient facture sans ressaisie. Client, lignes, conditions et devise sont repris." },
  { Icon: QrCode, tone: "dark", title: "QR-facture", meta: "Format SIX",
    text: "Chaque facture en CHF reçoit sa section de paiement. Avec un QR-IBAN, la référence est calculée pour vous." },
  { Icon: Sparkles, tone: "ball", title: "Otarie IA", meta: "Votre copilote",
    text: "Otarie prépare brouillons de devis et relances. Rien n'est créé ni envoyé sans votre accord." },
  { Icon: BellRing, tone: "red", title: "Relances", meta: "Suivi des échéances",
    text: "Les factures en retard remontent d'elles-mêmes, avec un email de relance déjà rédigé." },
];

const SWISS = [
  [QrCode, "QR-facture"],
  [Percent, "TVA suisse"],
  [Coins, "CHF, EUR, USD, GBP"],
  [Hash, "Numérotation continue"],
];

function SwissFlag() {
  return (
    <svg viewBox="0 0 32 32" width="14" height="14" role="img" aria-label="Suisse">
      <rect width="32" height="32" rx="5" fill="#DA291C" />
      <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff" />
    </svg>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
