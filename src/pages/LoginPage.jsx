import React, { useState } from "react";
import { ReceiptText, Mail, Lock, Eye, AlertCircle, Loader2, Moon, Sun } from "lucide-react";
import { LIGHT, DARK } from "../data/theme";

const MOCK_USERS = [
  { email: "charles@otarie.studio", password: "otabill2026", name: "Charles Sarfati", initials: "CS", company: "Otarie Studio · EI" },
  { email: "demo@otabill.com", password: "demo", name: "Utilisateur Demo", initials: "UD", company: "Demo Corp" },
];

export function LoginPage({ onLogin, dark, setDark }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const t = dark ? DARK : LIGHT;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setTimeout(() => {
      const user = MOCK_USERS.find(u => u.email === email && u.password === password);
      if (user) {
        onLogin(user);
      } else {
        setError("Email ou mot de passe incorrect.");
        setLoading(false);
      }
    }, 600);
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
            <div className="text-sm mt-1" style={{ color: "var(--faint)" }}>Connectez-vous à votre espace</div>
          </div>
          <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)", animation: "slideUp .4s ease" }}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Email</span>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <Mail size={15} style={{ color: "var(--faint)" }} />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="charles@otarie.studio"
                    className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} required />
                </div>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Mot de passe</span>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <Lock size={15} style={{ color: "var(--faint)" }} />
                  <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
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
                {loading ? <><Loader2 size={16} className="animate-spin" /> Connexion…</> : "Se connecter"}
              </button>
            </form>
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
              <span className="text-[11px]" style={{ color: "var(--faint)" }}>ou</span>
              <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
            </div>
            <button onClick={() => { setEmail("demo@otabill.com"); setPassword("demo"); }}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ background: "var(--surface2)", color: "var(--muted)", border: "1px solid var(--border)" }}>
              Utiliser le compte démo
            </button>
          </div>
          <div className="text-center mt-5 text-[12px]" style={{ color: "var(--faint)" }}>
            <span style={{ color: "var(--muted)" }}>Comptes disponibles :</span><br />
            charles@otarie.studio / otabill2026<br />
            demo@otabill.com / demo
          </div>
        </div>
      </div>
    </div>
  );
}
