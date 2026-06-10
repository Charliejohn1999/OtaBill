import React, { useState } from "react";
import { Mail, Lock, Eye, AlertCircle, CheckCircle2, Loader2, Moon, Sun } from "lucide-react";
import { api, setToken } from "../utils/api";
import { BrandLockup } from "../components/BrandMark";

export function LoginPage({ onLogin, onGoRegister, dark, setDark, notice }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token, user } = await api.auth.login(email, password);
      setToken(token);
      onLogin(user);
    } catch (err) {
      setError(err.message || "Email ou mot de passe incorrect.");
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
      setInfo("Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.");
    } catch (err) {
      setError(err.message || "Demande impossible pour le moment.");
    } finally {
      setLoading(false);
    }
  };

  const isForgot = mode === "forgot";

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
            <div className="text-sm mt-3" style={{ color: "var(--text-subtle)" }}>
              {isForgot ? "Réinitialisez votre mot de passe" : "Connectez-vous à votre espace"}
            </div>
          </div>
          {notice && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] mb-4"
              style={{ background: "var(--accent-soft)", color: "var(--accent-fg)" }}>
              <Mail size={15} /> {notice}
            </div>
          )}
          <div className="rounded-2xl p-6" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", boxShadow: "var(--glass-shadow)", animation: "slideUp .4s ease" }}>
            <form onSubmit={isForgot ? handleForgot : handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>Email</span>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
                  <Mail size={15} style={{ color: "var(--text-subtle)" }} />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com"
                    className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} required />
                </div>
              </label>
              {!isForgot && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>Mot de passe</span>
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
                    <Lock size={15} style={{ color: "var(--text-subtle)" }} />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                      className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}>
                      <Eye size={15} style={{ color: "var(--text-subtle)" }} />
                    </button>
                  </div>
                </label>
              )}
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}>
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              {isForgot && info && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--success-subtle)", color: "var(--success-fg)" }}>
                  <CheckCircle2 size={15} /> {info}
                </div>
              )}
              <button type="submit" disabled={loading || (isForgot && Boolean(info))}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)", opacity: loading ? 0.7 : 1 }}>
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> {isForgot ? "Envoi…" : "Connexion…"}</>
                  : (isForgot ? "Envoyer le lien" : "Se connecter")}
              </button>
              {!isForgot && (
                <button type="button" onClick={() => { setMode("forgot"); setError(""); setInfo(""); }}
                  className="text-[13px] self-center" style={{ color: "var(--text-muted)" }}>
                  Mot de passe oublié ?
                </button>
              )}
            </form>
          </div>
          <div className="text-center mt-4">
            {isForgot ? (
              <button onClick={() => { setMode("login"); setError(""); setInfo(""); }} className="text-sm" style={{ color: "var(--accent-fg)" }}>
                Retour à la connexion
              </button>
            ) : (
              <button onClick={onGoRegister} className="text-sm" style={{ color: "var(--accent-fg)" }}>
                Pas encore de compte ? S'inscrire
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
