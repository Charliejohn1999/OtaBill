import React, { useState } from "react";
import { ReceiptText, Mail, Lock, Eye, User, Building2, AlertCircle, Loader2, Moon, Sun } from "lucide-react";
import { LIGHT, DARK } from "../data/theme";
import { api, setToken } from "../utils/api";

export function LoginPage({ onLogin, dark, setDark }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const t = dark ? DARK : LIGHT;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        const { token, user } = await api.auth.login(email, password);
        setToken(token);
        onLogin(user);
      } else {
        if (password.length < 6) {
          setError("Le mot de passe doit contenir au moins 6 caractères.");
          setLoading(false);
          return;
        }
        const nameParts = name.trim().split(/\s+/);
        const initials = nameParts.length >= 2
          ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
          : name.trim().slice(0, 2).toUpperCase();
        const { token, user } = await api.auth.register({
          email, password, name: name.trim(), initials,
          ...(company.trim() ? { company: company.trim() } : {}),
        });
        setToken(token);
        onLogin(user);
      }
    } catch (err) {
      setError(err.message || (mode === "login" ? "Email ou mot de passe incorrect." : "Erreur lors de l'inscription."));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setError("");
  };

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
            <div className="text-sm mt-1" style={{ color: "var(--faint)" }}>
              {mode === "login" ? "Connectez-vous à votre espace" : "Créez votre compte"}
            </div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)", animation: "slideUp .4s ease" }}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "register" && (
                <>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Nom complet</span>
                    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                      <User size={15} style={{ color: "var(--faint)" }} />
                      <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Jean Dupont"
                        className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} required />
                    </div>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Entreprise <span style={{ color: "var(--faint)" }}>(optionnel)</span></span>
                    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                      <Building2 size={15} style={{ color: "var(--faint)" }} />
                      <input type="text" value={company} onChange={e => setCompany(e.target.value)} placeholder="Ma Société"
                        className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
                    </div>
                  </label>
                </>
              )}
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Email</span>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <Mail size={15} style={{ color: "var(--faint)" }} />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com"
                    className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} required />
                </div>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Mot de passe</span>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <Lock size={15} style={{ color: "var(--faint)" }} />
                  <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "Min. 6 caractères" : "••••••••"}
                    className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}>
                    <Eye size={15} style={{ color: "var(--faint)" }} />
                  </button>
                </div>
              </label>
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px]" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all active:scale-[.98]"
                style={{ background: "var(--accent)", color: "#fff", opacity: loading ? 0.7 : 1 }}>
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> {mode === "login" ? "Connexion…" : "Inscription…"}</>
                  : mode === "login" ? "Se connecter" : "Créer mon compte"}
              </button>
            </form>
            <div className="mt-4 text-center">
              <button type="button" onClick={switchMode} className="text-[13px]" style={{ color: "var(--accent)" }}>
                {mode === "login" ? "Pas encore de compte ? S'inscrire" : "Déjà un compte ? Se connecter"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
