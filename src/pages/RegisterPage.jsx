import React, { useState } from "react";
import { ReceiptText, Mail, Lock, Eye, AlertCircle, Loader2, Moon, Sun, User, Building2 } from "lucide-react";
import { LIGHT, DARK } from "../data/theme";
import { api, setToken } from "../utils/api";

export function RegisterPage({ onRegister, onGoLogin, dark, setDark }) {
  const [form, setForm] = useState({ email: "", password: "", name: "", initials: "", company: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const t = dark ? DARK : LIGHT;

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
      const { token, user } = await api.auth.register(payload);
      setToken(token);
      onRegister(user);
    } catch (err) {
      setError(err.message || "Erreur lors de l'inscription.");
    } finally {
      setLoading(false);
    }
  };

  const field = (label, icon, type, key, placeholder, required = true) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{label}</span>
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        {React.createElement(icon, { size: 15, style: { color: "var(--faint)" } })}
        <input
          type={key === "password" ? (showPassword ? "text" : "password") : type}
          value={form[key]}
          onChange={set(key)}
          placeholder={placeholder}
          className="bg-transparent outline-none text-sm flex-1 w-full"
          style={{ color: "var(--text)" }}
          required={required}
        />
        {key === "password" && (
          <button type="button" onClick={() => setShowPassword(!showPassword)}>
            <Eye size={15} style={{ color: "var(--faint)" }} />
          </button>
        )}
      </div>
    </label>
  );

  return (
    <div style={{ ...t, background: "var(--bg)", fontFamily: "var(--body)", minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@500;600;700&family=Hanken+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');
        :root{--display:'Schibsted Grotesk',-apple-system,sans-serif;--body:'Hanken Grotesk',-apple-system,sans-serif;}
        button{transition:opacity .15s, background .15s, transform .1s}
        @keyframes slideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
      `}</style>
      <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ animation: "fadeIn .4s ease" }}>
        <button onClick={() => setDark(!dark)} className="absolute top-5 right-5 grid place-items-center w-9 h-9 rounded-xl"
          style={{ color: "var(--muted)", background: "var(--surface)", border: "1px solid var(--border)" }}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center mb-8" style={{ animation: "slideUp .3s ease" }}>
            <div className="grid place-items-center w-14 h-14 rounded-2xl mb-4" style={{ background: "var(--accent)", boxShadow: "var(--shadow)" }}>
              <ReceiptText size={26} color="#fff" />
            </div>
            <div className="text-2xl font-bold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>
              Otarie<span style={{ color: "var(--accent)" }}>Bill</span>
            </div>
            <div className="text-sm mt-1" style={{ color: "var(--faint)" }}>Créez votre compte</div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)", animation: "slideUp .4s ease" }}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {field("Nom complet", User, "text", "name", "Jean Dupont")}
              {field("Initiales", User, "text", "initials", "JD")}
              {field("Email", Mail, "email", "email", "votre@email.com")}
              {field("Mot de passe", Lock, "password", "password", "••••••••")}
              {field("Entreprise", Building2, "text", "company", "Ma Société (optionnel)", false)}
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all active:scale-[.98]"
                style={{ background: "var(--accent)", color: "#fff", opacity: loading ? 0.7 : 1 }}>
                {loading ? <><Loader2 size={16} className="animate-spin" /> Inscription…</> : "Créer mon compte"}
              </button>
            </form>
          </div>
          <div className="text-center mt-4">
            <button onClick={onGoLogin} className="text-sm" style={{ color: "var(--accent)" }}>
              Déjà un compte ? Se connecter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
