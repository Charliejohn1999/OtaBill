import React, { useState } from "react";
import { Mail, Lock, Eye, AlertCircle, Loader2, Moon, Sun, User, Building2 } from "lucide-react";
import { api } from "../utils/api";
import { BrandLockup } from "../components/BrandMark";

export function RegisterPage({ onRegister, onGoLogin, dark, setDark }) {
  const [form, setForm] = useState({ email: "", password: "", name: "", initials: "", company: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (!form.initials || form.initials.length > 4) {
      setError("Les initiales doivent contenir entre 1 et 4 caractères.");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        email: form.email,
        password: form.password,
        name: form.name,
        initials: form.initials.toUpperCase(),
      };
      if (form.company.trim()) payload.company = form.company.trim();
      const { user } = await api.auth.register(payload);
      onRegister(user);
    } catch (err) {
      setError(err.message || "Erreur lors de l'inscription.");
    } finally {
      setLoading(false);
    }
  };

  const field = (label, icon, type, key, placeholder, required = true) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>{label}</span>
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--chip-bg)", border: "1px solid var(--card-border)" }}>
        {React.createElement(icon, { size: 15, style: { color: "var(--text-subtle)" } })}
        <input
          type={key === "password" ? (showPassword ? "text" : "password") : type}
          value={form[key]}
          onChange={set(key)}
          placeholder={placeholder}
          className="bg-transparent outline-none text-sm flex-1 w-full"
          style={{ color: "var(--text-strong)" }}
          required={required}
        />
        {key === "password" && (
          <button type="button" onClick={() => setShowPassword(!showPassword)}>
            <Eye size={15} style={{ color: "var(--text-subtle)" }} />
          </button>
        )}
      </div>
    </label>
  );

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
            <div className="text-sm mt-3" style={{ color: "var(--text-subtle)" }}>Créez votre compte</div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", boxShadow: "var(--glass-shadow)", animation: "slideUp .4s ease" }}>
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
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {field("Nom complet", User, "text", "name", "Jean Dupont")}
              {field("Initiales", User, "text", "initials", "JD")}
              {field("Email", Mail, "email", "email", "votre@email.com")}
              {field("Mot de passe", Lock, "password", "password", "••••••••")}
              {field("Entreprise", Building2, "text", "company", "Ma Société (optionnel)", false)}
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}>
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)", opacity: loading ? 0.7 : 1 }}>
                {loading ? <><Loader2 size={16} className="animate-spin" /> Inscription…</> : "Créer mon compte"}
              </button>
            </form>
          </div>
          <div className="text-center mt-4">
            <button onClick={onGoLogin} className="text-sm" style={{ color: "var(--accent-fg)" }}>
              Déjà un compte ? Se connecter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
