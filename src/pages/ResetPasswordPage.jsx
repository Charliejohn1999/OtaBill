import React, { useState } from "react";
import { Lock, Eye, AlertCircle, CheckCircle2, Loader2, Moon, Sun } from "lucide-react";
import { api } from "../utils/api";
import { BrandLockup } from "../components/BrandMark";

export function ResetPasswordPage({ token, onDone, dark, setDark }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("Le mot de passe doit contenir au moins 8 caractères."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    setLoading(true);
    try {
      await api.auth.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.message || "Lien de réinitialisation invalide ou expiré.");
    } finally {
      setLoading(false);
    }
  };

  const field = (label, value, onChange, placeholder) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>{label}</span>
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
        <Lock size={15} style={{ color: "var(--text-subtle)" }} />
        <input type={showPassword ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text-strong)" }} required />
        <button type="button" onClick={() => setShowPassword(!showPassword)}>
          <Eye size={15} style={{ color: "var(--text-subtle)" }} />
        </button>
      </div>
    </label>
  );

  return (
    <div data-theme={dark ? "dark" : "light"} style={{ background: "var(--bg-app)", fontFamily: "var(--font)", minHeight: "100vh" }}>
      <div className="aurora" />
      <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ position: "relative", zIndex: 1 }}>
        <button onClick={() => setDark(!dark)} className="absolute top-5 right-5 grid place-items-center w-9 h-9 rounded-xl"
          style={{ color: "var(--text-muted)", background: "var(--chip-bg)", border: "1px solid var(--chip-border)" }}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center mb-8">
            <BrandLockup dark={dark} height={54} />
            <div className="text-sm mt-3" style={{ color: "var(--text-subtle)" }}>Choisissez un nouveau mot de passe</div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", boxShadow: "var(--glass-shadow)" }}>
            {done ? (
              <div className="flex flex-col items-center gap-3 text-center py-2">
                <CheckCircle2 size={28} style={{ color: "var(--success)" }} />
                <div className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>Mot de passe mis à jour</div>
                <div className="text-[13px]" style={{ color: "var(--text-muted)" }}>Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</div>
                <button onClick={onDone}
                  className="mt-2 flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                  style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)" }}>
                  Se connecter
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {field("Nouveau mot de passe", password, setPassword, "••••••••")}
                {field("Confirmez le mot de passe", confirm, setConfirm, "••••••••")}
                {error && (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}>
                    <AlertCircle size={15} /> {error}
                  </div>
                )}
                <button type="submit" disabled={loading}
                  className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                  style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)", opacity: loading ? 0.7 : 1 }}>
                  {loading ? <><Loader2 size={16} className="animate-spin" /> Mise à jour…</> : "Mettre à jour le mot de passe"}
                </button>
              </form>
            )}
          </div>
          {!done && (
            <div className="text-center mt-4">
              <button onClick={onDone} className="text-sm" style={{ color: "var(--accent-fg)" }}>
                Retour à la connexion
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
