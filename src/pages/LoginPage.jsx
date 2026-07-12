import React, { useEffect, useState } from "react";
import { Mail, Lock, Eye, AlertCircle, Loader2, Moon, Sun } from "lucide-react";
import { api } from "../utils/api";
import { BrandLockup } from "../components/BrandMark";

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
  const title = mode === "forgot"
    ? "Recevez un lien de réinitialisation"
    : mode === "reset"
      ? "Choisissez un nouveau mot de passe"
      : "Connectez-vous à votre espace";

  return (
    <div data-theme={dark ? "dark" : "light"} style={{ background: "var(--bg-app)", fontFamily: "var(--font)", minHeight: "100vh" }}>
      <style>{`
        @keyframes slideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
      `}</style>
      <div className="aurora" />
      <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ animation: "fadeIn .4s ease", position: "relative", zIndex: 1 }}>
        <button onClick={() => setDark(!dark)} className="absolute top-5 right-5 grid place-items-center w-9 h-9 rounded-xl"
          style={{ color: "var(--text-muted)", background: "var(--chip-bg)", border: "1px solid var(--chip-border)" }}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center mb-8" style={{ animation: "slideUp .3s ease" }}>
            <BrandLockup dark={dark} height={54} />
            <div className="text-sm mt-3" style={{ color: "var(--text-subtle)" }}>{title}</div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", boxShadow: "var(--glass-shadow)", animation: "slideUp .4s ease" }}>
            {mode === "login" && (
              <>
                <button
                  type="button"
                  onClick={() => { window.location.href = api.auth.googleUrl(); }}
                  className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98] mb-4"
                  style={{ background: "var(--chip-bg)", color: "var(--text-strong)", border: "1px solid var(--card-border)" }}
                >
                  <span className="grid place-items-center w-5 h-5 rounded-full bg-white text-[13px] font-bold" style={{ color: "#4285F4" }}>G</span>
                  Continuer avec Google
                </button>
                <div className="flex items-center gap-3 mb-4 text-[12px]" style={{ color: "var(--text-subtle)" }}>
                  <span className="h-px flex-1" style={{ background: "var(--hairline)" }} />
                  ou
                  <span className="h-px flex-1" style={{ background: "var(--hairline)" }} />
                </div>
              </>
            )}
            <form onSubmit={formSubmit} className="flex flex-col gap-4">
              {mode !== "reset" && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>Email</span>
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
                    <Mail size={15} style={{ color: "var(--text-subtle)" }} />
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com"
                      className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} required />
                  </div>
                </label>
              )}
              {mode !== "forgot" && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>
                    {mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}
                  </span>
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
                    <Lock size={15} style={{ color: "var(--text-subtle)" }} />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                      placeholder={mode === "reset" ? "8 caractères minimum" : "••••••••"} minLength={mode === "reset" ? 8 : undefined}
                      className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}>
                      <Eye size={15} style={{ color: "var(--text-subtle)" }} />
                    </button>
                  </div>
                </label>
              )}
              {mode === "login" && (
                <div className="text-right -mt-2">
                  <button type="button" onClick={() => switchMode("forgot")} className="text-[13px]" style={{ color: "var(--accent-fg)" }}>
                    Mot de passe oublié ?
                  </button>
                </div>
              )}
              {(error || googleError) && (
                <div role="alert" className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}>
                  <AlertCircle size={15} /> {error || googleError}
                </div>
              )}
              {unverifiedEmail && (
                <button type="button" disabled={loading} onClick={resendVerification} className="text-[13px] text-left" style={{ color: "var(--accent-fg)" }}>
                  Renvoyer l'email de confirmation
                </button>
              )}
              {notice && (
                <div role="status" className="px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)", color: "var(--text-strong)" }}>
                  {notice}
                </div>
              )}
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)", opacity: loading ? 0.7 : 1 }}>
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> Un instant…</>
                  : mode === "forgot" ? "Envoyer le lien" : mode === "reset" ? "Mettre à jour le mot de passe" : "Se connecter"}
              </button>
            </form>
          </div>
          <div className="text-center mt-4">
            {mode === "login" ? (
              <button onClick={onGoRegister} className="text-sm" style={{ color: "var(--accent-fg)" }}>
                Pas encore de compte ? S'inscrire
              </button>
            ) : (
              <button onClick={() => switchMode("login")} className="text-sm" style={{ color: "var(--accent-fg)" }}>
                ← Retour à la connexion
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
