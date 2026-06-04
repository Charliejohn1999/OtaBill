import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  LayoutDashboard, Users, LayoutTemplate, FileText, ReceiptText, Sparkles,
  Search, Bell, Moon, Sun, Plus, ChevronRight, ChevronLeft, MoreHorizontal,
  TrendingUp, AlertCircle, Download, Send, Check, X, Pencil, Trash2,
  Building2, Mail, Phone, MapPin, ArrowRight, FileDown, CheckCircle2,
  Clock, CircleDot, Settings, ChevronDown, Wand2, ShieldCheck, CornerDownLeft,
  Filter, Eye, Copy, CircleCheck, Lock, LogOut, Loader2
} from "lucide-react";
import {
  BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, CartesianGrid, Cell
} from "recharts";

/* ============================== THEME TOKENS ============================== */
const LIGHT = {
  "--bg": "#FAFAF8", "--surface": "#FFFFFF", "--surface2": "#F6F6F4",
  "--border": "#E8E6E1", "--border2": "#EFEEEA", "--text": "#1B1A18",
  "--muted": "#6E6A63", "--faint": "#A6A199", "--accent": "#5B57E0",
  "--accent-hover": "#4B47CC", "--accent-soft": "#ECECFB", "--accent-text": "#3D39B8",
  "--green": "#1A9E5F", "--green-soft": "#E7F6EE", "--amber": "#B5780A",
  "--amber-soft": "#FAF0DA", "--red": "#D63B3B", "--red-soft": "#FBE9E9",
  "--shadow": "0 1px 2px rgba(20,18,15,.05), 0 6px 16px rgba(20,18,15,.05)",
  "--shadow-lg": "0 8px 40px rgba(20,18,15,.10)",
};
const DARK = {
  "--bg": "#0B0B0D", "--surface": "#141416", "--surface2": "#1A1A1D",
  "--border": "#27272B", "--border2": "#202023", "--text": "#ECECEE",
  "--muted": "#9897A0", "--faint": "#65656D", "--accent": "#827EF2",
  "--accent-hover": "#9591F5", "--accent-soft": "#211F3A", "--accent-text": "#B6B3F8",
  "--green": "#3DD68C", "--green-soft": "#0F271B", "--amber": "#E4A53C",
  "--amber-soft": "#2A2012", "--red": "#F06A6A", "--red-soft": "#2C1617",
  "--shadow": "0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.35)",
  "--shadow-lg": "0 12px 48px rgba(0,0,0,.55)",
};

/* ============================== MOCK DATA ============================== */
const CLIENTS = [
  { id: "c1", name: "CPTS Montreuil", type: "Santé", contact: "Dr. Hélène Vasseur", email: "contact@cpts-montreuil.fr", phone: "01 48 70 12 90", city: "Montreuil", color: "#0F529F", devis: 6, factures: 4, ca: 11400 },
  { id: "c2", name: "Cabinet Dentaire Lemoine", type: "Santé", contact: "Marc Lemoine", email: "m.lemoine@dentaire-paris.fr", phone: "01 42 11 88 04", city: "Paris 11e", color: "#1A9E5F", devis: 3, factures: 3, ca: 4800 },
  { id: "c3", name: "Atelier Céramique Lila", type: "Artisanat", contact: "Lila Bonnet", email: "hello@atelier-lila.fr", phone: "06 71 22 09 18", city: "Nantes", color: "#C2790B", devis: 2, factures: 1, ca: 1900 },
  { id: "c4", name: "Studio Yoga Mandala", type: "Bien-être", contact: "Camille Roy", email: "camille@yoga-mandala.fr", phone: "06 09 55 14 73", city: "Bordeaux", color: "#9B5BE0", devis: 4, factures: 3, ca: 5600 },
  { id: "c5", name: "Garage Pellerin", type: "Automobile", contact: "Théo Pellerin", email: "contact@garage-pellerin.fr", phone: "03 20 41 76 22", city: "Lille", color: "#D63B3B", devis: 1, factures: 1, ca: 1200 },
  { id: "c6", name: "Boulangerie Mauvieux", type: "Commerce", contact: "Sophie Mauvieux", email: "s.mauvieux@gmail.com", phone: "04 78 03 51 60", city: "Lyon", color: "#5B57E0", devis: 2, factures: 0, ca: 0 },
];

const TEMPLATES = [
  {
    id: "t1", name: "Site vitrine", icon: "🌐", tag: "Création",
    desc: "Site 5 pages responsive, design sur-mesure, formulaire de contact et mise en ligne.",
    lines: [
      { label: "Maquette UI/UX (page d'accueil)", unit: "forfait", qty: 1, price: 350 },
      { label: "Intégration responsive — 5 pages", unit: "page", qty: 5, price: 100 },
      { label: "Formulaire de contact + anti-spam", unit: "forfait", qty: 1, price: 150 },
      { label: "Mise en ligne & configuration DNS", unit: "forfait", qty: 1, price: 120 },
    ],
    payment: "30% à la commande, solde à la livraison.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t2", name: "Refonte WordPress", icon: "🔄", tag: "Création",
    desc: "Audit, refonte design Elementor, migration de contenu et optimisation des performances.",
    lines: [
      { label: "Audit & nouvelle arborescence", unit: "forfait", qty: 1, price: 300 },
      { label: "Template Elementor sur-mesure", unit: "template", qty: 1, price: 150 },
      { label: "Refonte des pages", unit: "page", qty: 6, price: 100 },
      { label: "Migration du contenu existant", unit: "forfait", qty: 1, price: 250 },
    ],
    options: [
      { label: "Espace adhérent sécurisé + gestion des accès", price: 900 },
      { label: "Bannière / pop-up promotionnelle", price: 400 },
      { label: "Newsletter Brevo (config + template)", price: 600 },
    ],
    payment: "Paiement à réception par virement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t3", name: "Maintenance", icon: "🛠️", tag: "Récurrent",
    desc: "Forfait mensuel : mises à jour, sauvegardes, supervision sécurité et support prioritaire.",
    lines: [
      { label: "Mises à jour cœur + extensions", unit: "mois", qty: 1, price: 90 },
      { label: "Sauvegardes quotidiennes hors-site", unit: "mois", qty: 1, price: 40 },
      { label: "Supervision sécurité & uptime", unit: "mois", qty: 1, price: 50 },
    ],
    payment: "Prélèvement mensuel, sans engagement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t4", name: "SEO", icon: "📈", tag: "Récurrent",
    desc: "Audit SEO complet, optimisation on-page et suivi mensuel des positions.",
    lines: [
      { label: "Audit SEO technique & sémantique", unit: "forfait", qty: 1, price: 450 },
      { label: "Optimisation on-page", unit: "page", qty: 5, price: 80 },
      { label: "Rapport de positionnement mensuel", unit: "mois", qty: 1, price: 150 },
    ],
    payment: "Audit à la commande, suivi facturé mensuellement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t5", name: "Espace pro CPTS", icon: "🔐", tag: "Personnalisé",
    desc: "Modèle créé sur-mesure : espace professionnel de santé avec agenda et documents partagés.",
    lines: [
      { label: "Espace pro + gestion des accès", unit: "forfait", qty: 1, price: 900 },
      { label: "Template agenda (MEC)", unit: "forfait", qty: 1, price: 300 },
      { label: "Boutons / CTA personnalisés", unit: "forfait", qty: 1, price: 400 },
    ],
    payment: "Paiement à réception par virement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
    custom: true,
  },
];

const lineTotal = (l) => l.qty * l.price;
const tplTotal = (t) => t.lines.reduce((s, l) => s + lineTotal(l), 0);

const DEVIS = [
  { id: "D-2026-0014", client: "CPTS Montreuil", tpl: "Refonte WordPress", amount: 2750, status: "accepté", date: "28 mai 2026" },
  { id: "D-2026-0013", client: "Studio Yoga Mandala", tpl: "Site vitrine", amount: 1120, status: "envoyé", date: "24 mai 2026" },
  { id: "D-2026-0012", client: "Cabinet Dentaire Lemoine", tpl: "SEO", amount: 1000, status: "envoyé", date: "21 mai 2026" },
  { id: "D-2026-0011", client: "Boulangerie Mauvieux", tpl: "Site vitrine", amount: 1120, status: "brouillon", date: "19 mai 2026" },
  { id: "D-2026-0010", client: "Atelier Céramique Lila", tpl: "Maintenance", amount: 180, status: "refusé", date: "12 mai 2026" },
  { id: "D-2026-0009", client: "CPTS Montreuil", tpl: "Espace pro CPTS", amount: 1600, status: "accepté", date: "06 mai 2026" },
];

const FACTURES = [
  { id: "F-2026-0011", client: "CPTS Montreuil", from: "D-2026-0014", amount: 2750, status: "impayé", date: "29 mai 2026", due: "À réception" },
  { id: "F-2026-0010", client: "Studio Yoga Mandala", from: "D-2026-0008", amount: 1450, status: "payé", date: "20 mai 2026", due: "Réglée" },
  { id: "F-2026-0009", client: "CPTS Montreuil", from: "D-2026-0009", amount: 1600, status: "impayé", date: "08 mai 2026", due: "En retard" },
  { id: "F-2026-0008", client: "Cabinet Dentaire Lemoine", from: "—", amount: 800, status: "payé", date: "02 mai 2026", due: "Réglée" },
  { id: "F-2026-0007", client: "Garage Pellerin", from: "D-2026-0005", amount: 1200, status: "impayé", date: "28 avr. 2026", due: "À réception" },
];

const CHART = [
  { m: "Déc", v: 3200 }, { m: "Jan", v: 4100 }, { m: "Fév", v: 2800 },
  { m: "Mar", v: 5600 }, { m: "Avr", v: 4900 }, { m: "Mai", v: 7300 },
];

const EUR = (n) => n.toLocaleString("fr-FR") + " €";

/* ============================== MOCK AUTH ============================== */
const MOCK_USERS = [
  { email: "charles@otarie.studio", password: "otabill2026", name: "Charles Sarfati", initials: "CS", company: "Otarie Studio · EI" },
  { email: "demo@otabill.com", password: "demo", name: "Utilisateur Demo", initials: "UD", company: "Demo Corp" },
];

function LoginPage({ onLogin, dark, setDark }) {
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

/* ============================== PRIMITIVES ============================== */
function Badge({ kind, children }) {
  const map = {
    brouillon: ["--muted", "--surface2"], envoyé: ["--accent-text", "--accent-soft"],
    accepté: ["--green", "--green-soft"], refusé: ["--red", "--red-soft"],
    payé: ["--green", "--green-soft"], impayé: ["--amber", "--amber-soft"],
    retard: ["--red", "--red-soft"],
  };
  const [c, bg] = map[kind] || ["--muted", "--surface2"];
  const dot = { brouillon: CircleDot, envoyé: Send, accepté: Check, refusé: X, payé: CircleCheck, impayé: Clock, retard: AlertCircle }[kind] || CircleDot;
  const Ico = dot;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize"
      style={{ color: `var(${c})`, background: `var(${bg})` }}>
      <Ico size={12} /> {children}
    </span>
  );
}

function Btn({ children, variant = "primary", size = "md", icon: Ico, onClick, style }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all active:scale-[.98] select-none cursor-pointer whitespace-nowrap";
  const sizes = { sm: "text-sm px-3 py-1.5", md: "text-sm px-3.5 py-2.5", lg: "text-[15px] px-5 py-3" };
  const variants = {
    primary: { background: "var(--accent)", color: "#fff", boxShadow: "var(--shadow)" },
    soft: { background: "var(--accent-soft)", color: "var(--accent-text)" },
    ghost: { background: "transparent", color: "var(--muted)", border: "1px solid var(--border)" },
    danger: { background: "var(--red-soft)", color: "var(--red)" },
  };
  return (
    <button onClick={onClick} className={`${base} ${sizes[size]}`} style={{ ...variants[variant], ...style }}>
      {Ico && <Ico size={size === "sm" ? 14 : 16} />}{children}
    </button>
  );
}

function Card({ children, className = "", pad = true, style }) {
  return (
    <div className={`rounded-2xl ${pad ? "p-5" : ""} ${className}`}
      style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)", ...style }}>
      {children}
    </div>
  );
}

function IconBtn({ icon: Ico, onClick, active }) {
  return (
    <button onClick={onClick}
      className="grid place-items-center w-9 h-9 rounded-xl transition-colors"
      style={{ color: active ? "var(--accent-text)" : "var(--muted)", background: active ? "var(--accent-soft)" : "transparent", border: "1px solid var(--border)" }}>
      <Ico size={17} />
    </button>
  );
}

/* ============================== SIDEBAR ============================== */
const NAV = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "templates", label: "Modèles", icon: LayoutTemplate },
  { id: "devis", label: "Devis", icon: FileText },
  { id: "factures", label: "Factures", icon: ReceiptText },
  { id: "assistant", label: "Assistant IA", icon: Sparkles, badge: "IA" },
];

function Sidebar({ view, go, dark, user, onLogout }) {
  const root = view.split("-")[0] === "devis" ? "devis" : view.split("-")[0] === "facture" ? "factures" : view;
  const norm = { client: "clients", clients: "clients", template: "templates", templates: "templates", facture: "factures", factures: "factures", devis: "devis", dashboard: "dashboard", assistant: "assistant" };
  const active = norm[view.split("-")[0]] || norm[view] || root;
  return (
    <aside className="hidden md:flex flex-col w-[244px] shrink-0 h-full px-3 py-4"
      style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }}>
      <div className="flex items-center gap-2.5 px-2.5 pb-5">
        <div className="grid place-items-center w-9 h-9 rounded-xl" style={{ background: "var(--accent)" }}>
          <ReceiptText size={18} color="#fff" />
        </div>
        <div className="leading-tight">
          <div style={{ fontFamily: "var(--display)", fontWeight: 700, color: "var(--text)" }}>Otarie<span style={{ color: "var(--accent)" }}>Bill</span></div>
          <div className="text-[11px]" style={{ color: "var(--faint)" }}>Devis & factures IA</div>
        </div>
      </div>
      <nav className="flex flex-col gap-1 flex-1">
        {NAV.map((n) => {
          const on = active === n.id;
          return (
            <button key={n.id} onClick={() => go(n.id)}
              className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-colors"
              style={{ color: on ? "var(--accent-text)" : "var(--muted)", background: on ? "var(--accent-soft)" : "transparent" }}>
              <n.icon size={18} />
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "var(--accent)", color: "#fff" }}>{n.badge}</span>}
            </button>
          );
        })}
      </nav>
      <div className="px-2.5 py-3 rounded-xl flex items-center gap-2.5" style={{ background: "var(--surface2)" }}>
        <div className="grid place-items-center w-8 h-8 rounded-full text-xs font-bold" style={{ background: "var(--accent)", color: "#fff" }}>{user?.initials || "CS"}</div>
        <div className="leading-tight flex-1 min-w-0">
          <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{user?.name || "Charles Sarfati"}</div>
          <div className="text-[11px] truncate" style={{ color: "var(--faint)" }}>{user?.company || "Otarie Studio · EI"}</div>
        </div>
        <button onClick={onLogout} title="Déconnexion">
          <LogOut size={15} style={{ color: "var(--faint)" }} />
        </button>
      </div>
    </aside>
  );
}

/* ============================== TOPBAR ============================== */
function Topbar({ title, sub, dark, setDark, go }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 px-5 md:px-8 h-16 shrink-0"
      style={{ background: "color-mix(in srgb, var(--bg) 80%, transparent)", borderBottom: "1px solid var(--border)", backdropFilter: "blur(10px)" }}>
      <div className="flex-1 min-w-0">
        <h1 className="text-[17px] font-semibold truncate" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{title}</h1>
        {sub && <div className="text-xs truncate" style={{ color: "var(--faint)" }}>{sub}</div>}
      </div>
      <div className="hidden sm:flex items-center gap-2 px-3 h-9 rounded-xl w-56" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <Search size={15} style={{ color: "var(--faint)" }} />
        <input placeholder="Rechercher…" className="bg-transparent outline-none text-sm flex-1 w-full" style={{ color: "var(--text)" }} />
        <kbd className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--surface2)", color: "var(--faint)" }}>⌘K</kbd>
      </div>
      <IconBtn icon={Bell} />
      <IconBtn icon={dark ? Sun : Moon} onClick={() => setDark(!dark)} />
    </header>
  );
}

/* ============================== DASHBOARD ============================== */
function Stat({ label, value, icon: Ico, trend, tint, sub }) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div className="grid place-items-center w-10 h-10 rounded-xl" style={{ background: `var(${tint}-soft)`, color: `var(${tint})` }}>
          <Ico size={19} />
        </div>
        {trend && <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--green)" }}><TrendingUp size={13} />{trend}</span>}
      </div>
      <div className="mt-4 text-2xl font-semibold tracking-tight" style={{ fontFamily: "var(--display)", color: "var(--text)", fontFeatureSettings: '"tnum"' }}>{value}</div>
      <div className="text-[13px] mt-0.5" style={{ color: "var(--muted)" }}>{label}</div>
      {sub && <div className="text-xs mt-1" style={{ color: "var(--faint)" }}>{sub}</div>}
    </Card>
  );
}

function Dashboard({ go, t }) {
  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <div className="text-sm" style={{ color: "var(--faint)" }}>Bonjour Charles 👋</div>
          <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Voici l'activité de mai 2026</div>
        </div>
        <div className="flex gap-2">
          <Btn variant="ghost" icon={FileText} onClick={() => go("devis-new")}>Nouveau devis</Btn>
          <Btn icon={Sparkles} onClick={() => go("assistant")}>Demander à l'IA</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Devis émis" value="24" icon={FileText} tint="--accent" trend="+12%" sub="6 ce mois-ci" />
        <Stat label="Factures émises" value="18" icon={ReceiptText} tint="--green" trend="+8%" sub="2 ce mois-ci" />
        <Stat label="Chiffre d'affaires" value="38 600 €" icon={TrendingUp} tint="--accent" trend="+24%" sub="depuis janvier" />
        <Stat label="Factures impayées" value="3" icon={AlertCircle} tint="--amber" sub="5 550 € en attente" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-1">
            <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Chiffre d'affaires mensuel</div>
            <span className="text-xs" style={{ color: "var(--faint)" }}>6 derniers mois</span>
          </div>
          <div className="text-2xl font-semibold mb-3" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>27 900 €</div>
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CHART} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={t["--border"]} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fill: t["--faint"], fontSize: 12 }} />
                <Tooltip cursor={{ fill: t["--surface2"] }} contentStyle={{ background: t["--surface"], border: `1px solid ${t["--border"]}`, borderRadius: 12, fontSize: 12, color: t["--text"] }} formatter={(v) => [EUR(v), "CA"]} />
                <Bar dataKey="v" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  {CHART.map((e, i) => <Cell key={i} fill={i === CHART.length - 1 ? t["--accent"] : t["--accent-soft"]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <div className="font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Derniers documents</div>
            <button onClick={() => go("devis")} className="text-xs font-medium" style={{ color: "var(--accent-text)" }}>Tout voir</button>
          </div>
          <div className="flex flex-col">
            {[...DEVIS.slice(0, 3).map(d => ({ ...d, kind: "Devis" })), ...FACTURES.slice(0, 2).map(f => ({ ...f, kind: "Facture" }))].map((d, i) => (
              <button key={i} onClick={() => go(d.kind === "Devis" ? "devis-edit" : "facture-new", d.id)}
                className="flex items-center gap-3 py-2.5 text-left"
                style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                <div className="grid place-items-center w-8 h-8 rounded-lg shrink-0" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                  {d.kind === "Devis" ? <FileText size={15} /> : <ReceiptText size={15} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium truncate" style={{ color: "var(--text)" }}>{d.client}</div>
                  <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{d.id}</div>
                </div>
                <Badge kind={d.status}>{d.status}</Badge>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ============================== CLIENTS ============================== */
function Clients({ go }) {
  const [modal, setModal] = useState(false);
  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{CLIENTS.length} clients · {CLIENTS.reduce((s, c) => s + c.devis, 0)} devis liés</div>
        <div className="flex gap-2">
          <Btn variant="ghost" icon={Filter} size="sm">Filtrer</Btn>
          <Btn icon={Plus} onClick={() => setModal(true)}>Nouveau client</Btn>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CLIENTS.map((c) => (
          <Card key={c.id} className="group">
            <div className="flex items-start gap-3">
              <div className="grid place-items-center w-11 h-11 rounded-xl font-bold text-white shrink-0" style={{ background: c.color }}>
                {c.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ color: "var(--text)" }}>{c.name}</div>
                <div className="text-xs" style={{ color: "var(--faint)" }}>{c.type} · {c.city}</div>
              </div>
              <MoreHorizontal size={18} style={{ color: "var(--faint)" }} />
            </div>
            <div className="mt-4 flex flex-col gap-1.5 text-[13px]" style={{ color: "var(--muted)" }}>
              <span className="flex items-center gap-2 truncate"><Mail size={13} style={{ color: "var(--faint)" }} />{c.email}</span>
              <span className="flex items-center gap-2"><Phone size={13} style={{ color: "var(--faint)" }} />{c.phone}</span>
            </div>
            <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
              <div className="flex gap-4 text-xs">
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{c.devis}</b> devis</span>
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{c.factures}</b> factures</span>
                <span style={{ color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>{EUR(c.ca)}</b></span>
              </div>
              <button onClick={() => go("client", c.id)} className="text-xs font-medium inline-flex items-center gap-0.5" style={{ color: "var(--accent-text)" }}>
                Détails <ChevronRight size={13} />
              </button>
            </div>
          </Card>
        ))}
      </div>

      {modal && <ClientModal onClose={() => setModal(false)} />}
    </div>
  );
}

function ClientModal({ onClose }) {
  const F = ({ label, ph }) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{label}</span>
      <input placeholder={ph} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
    </label>
  );
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-lg rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Nouveau client</div>
          <button onClick={onClose}><X size={20} style={{ color: "var(--faint)" }} /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><F label="Nom de l'entreprise" ph="Ex. CPTS Montreuil" /></div>
          <F label="Contact" ph="Nom du contact" />
          <F label="Téléphone" ph="01 23 45 67 89" />
          <div className="col-span-2"><F label="Email" ph="contact@exemple.fr" /></div>
          <F label="Ville" ph="Montreuil" />
          <F label="Type" ph="Santé" />
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={onClose}>Enregistrer le client</Btn>
        </div>
      </div>
    </div>
  );
}

function ClientDetail({ id, go }) {
  const c = CLIENTS.find(x => x.id === id) || CLIENTS[0];
  const cd = DEVIS.filter(d => d.client === c.name);
  const cf = FACTURES.filter(f => f.client === c.name);
  return (
    <div className="p-5 md:p-8 max-w-[1000px] mx-auto w-full">
      <button onClick={() => go("clients")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Clients</button>
      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid place-items-center w-14 h-14 rounded-2xl font-bold text-white text-lg" style={{ background: c.color }}>
            {c.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{c.name}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] mt-1" style={{ color: "var(--muted)" }}>
              <span className="flex items-center gap-1.5"><Building2 size={13} />{c.type}</span>
              <span className="flex items-center gap-1.5"><MapPin size={13} />{c.city}</span>
              <span className="flex items-center gap-1.5"><Mail size={13} />{c.email}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" icon={Pencil} size="sm">Modifier</Btn>
            <Btn variant="danger" icon={Trash2} size="sm">Supprimer</Btn>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-5 pt-5" style={{ borderTop: "1px solid var(--border2)" }}>
          {[["Devis", c.devis], ["Factures", c.factures], ["CA total", EUR(c.ca)]].map(([k, v]) => (
            <div key={k}>
              <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{v}</div>
              <div className="text-xs" style={{ color: "var(--faint)" }}>{k}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card pad={false}>
          <div className="px-5 py-3.5 font-semibold flex items-center gap-2" style={{ borderBottom: "1px solid var(--border2)", color: "var(--text)" }}><FileText size={16} /> Historique des devis</div>
          {cd.length ? cd.map((d, i) => (
            <button key={d.id} onClick={() => go("devis-edit", d.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{d.tpl}</div>
                <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{d.id} · {d.date}</div>
              </div>
              <span className="text-sm font-mono font-medium" style={{ color: "var(--text)" }}>{EUR(d.amount)}</span>
              <Badge kind={d.status}>{d.status}</Badge>
            </button>
          )) : <div className="px-5 py-6 text-sm text-center" style={{ color: "var(--faint)" }}>Aucun devis</div>}
        </Card>
        <Card pad={false}>
          <div className="px-5 py-3.5 font-semibold flex items-center gap-2" style={{ borderBottom: "1px solid var(--border2)", color: "var(--text)" }}><ReceiptText size={16} /> Historique des factures</div>
          {cf.length ? cf.map((f, i) => (
            <button key={f.id} onClick={() => go("facture-new", f.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Facture</div>
                <div className="text-[11px] font-mono" style={{ color: "var(--faint)" }}>{f.id} · {f.date}</div>
              </div>
              <span className="text-sm font-mono font-medium" style={{ color: "var(--text)" }}>{EUR(f.amount)}</span>
              <Badge kind={f.status}>{f.status}</Badge>
            </button>
          )) : <div className="px-5 py-6 text-sm text-center" style={{ color: "var(--faint)" }}>Aucune facture</div>}
        </Card>
      </div>
    </div>
  );
}

/* ============================== TEMPLATES ============================== */
function Templates({ go }) {
  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-sm" style={{ color: "var(--muted)" }}>Les montants des devis proviennent toujours de ces modèles enregistrés.</div>
        <Btn icon={Plus}>Créer un modèle</Btn>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TEMPLATES.map((t) => (
          <Card key={t.id} className="flex flex-col">
            <div className="flex items-start justify-between">
              <div className="grid place-items-center w-11 h-11 rounded-xl text-xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
              <span className="text-[10px] font-semibold px-2 py-1 rounded-md" style={{ background: t.custom ? "var(--accent-soft)" : "var(--surface2)", color: t.custom ? "var(--accent-text)" : "var(--faint)" }}>{t.tag}</span>
            </div>
            <div className="font-semibold mt-3" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{t.name}</div>
            <div className="text-[13px] mt-1 flex-1" style={{ color: "var(--muted)" }}>{t.desc}</div>
            <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
              <div>
                <div className="text-[11px]" style={{ color: "var(--faint)" }}>À partir de</div>
                <div className="font-mono font-semibold" style={{ color: "var(--text)" }}>{EUR(tplTotal(t))}</div>
              </div>
              <button onClick={() => go("template", t.id)} className="text-xs font-medium inline-flex items-center gap-0.5" style={{ color: "var(--accent-text)" }}>Voir le détail <ChevronRight size={13} /></button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function TemplateDetail({ id, go }) {
  const t = TEMPLATES.find(x => x.id === id) || TEMPLATES[0];
  return (
    <div className="p-5 md:p-8 max-w-[820px] mx-auto w-full">
      <button onClick={() => go("templates")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Modèles</button>
      <Card>
        <div className="flex items-start gap-4">
          <div className="grid place-items-center w-14 h-14 rounded-2xl text-2xl" style={{ background: "var(--surface2)" }}>{t.icon}</div>
          <div className="flex-1">
            <div className="text-xl font-semibold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{t.name}</div>
            <div className="text-[13px] mt-1" style={{ color: "var(--muted)" }}>{t.desc}</div>
          </div>
          <Btn variant="ghost" icon={Pencil} size="sm">Modifier</Btn>
        </div>

        <div className="mt-6">
          <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Lignes de prestation · prix fixes</div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {t.lines.map((l, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 text-sm" style={{ borderTop: i ? "1px solid var(--border2)" : "none", background: i % 2 ? "var(--surface2)" : "transparent" }}>
                <span className="flex-1" style={{ color: "var(--text)" }}>{l.label}</span>
                <span className="font-mono w-28 text-right" style={{ color: "var(--faint)" }}>{l.qty} × {EUR(l.price)}</span>
                <span className="font-mono font-medium w-20 text-right" style={{ color: "var(--text)" }}>{EUR(lineTotal(l))}</span>
              </div>
            ))}
            <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--accent-soft)" }}>
              <span className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>Total HT</span>
              <span className="font-mono font-semibold" style={{ color: "var(--accent-text)" }}>{EUR(tplTotal(t))}</span>
            </div>
          </div>
        </div>

        {t.options && (
          <div className="mt-5">
            <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Options prédéfinies</div>
            <div className="flex flex-col gap-2">
              {t.options.map((o, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-2.5 rounded-xl text-sm" style={{ background: "var(--surface2)" }}>
                  <span style={{ color: "var(--text)" }}>{o.label}</span>
                  <span className="font-mono font-medium" style={{ color: "var(--text)" }}>+ {EUR(o.price)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 mt-5">
          <div className="p-4 rounded-xl" style={{ background: "var(--surface2)" }}>
            <div className="text-xs font-semibold mb-1" style={{ color: "var(--faint)" }}>Conditions de paiement</div>
            <div className="text-[13px]" style={{ color: "var(--text)" }}>{t.payment}</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: "var(--surface2)" }}>
            <div className="text-xs font-semibold mb-1" style={{ color: "var(--faint)" }}>Mentions légales</div>
            <div className="text-[13px]" style={{ color: "var(--text)" }}>{t.legal}</div>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <Btn icon={FileText} onClick={() => go("devis-new")}>Créer un devis depuis ce modèle</Btn>
        </div>
      </Card>
    </div>
  );
}

/* ============================== LIST (DEVIS / FACTURES) ============================== */
function DocList({ kind, go }) {
  const [tab, setTab] = useState("tous");
  const isDevis = kind === "devis";
  const data = isDevis ? DEVIS : FACTURES;
  const tabs = isDevis ? ["tous", "brouillon", "envoyé", "accepté", "refusé"] : ["tous", "payé", "impayé"];
  const rows = data.filter(d => tab === "tous" || d.status === tab);
  return (
    <div className="p-5 md:p-8 max-w-[1100px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          {tabs.map(tb => (
            <button key={tb} onClick={() => setTab(tb)} className="text-[13px] font-medium px-3 py-1.5 rounded-lg capitalize transition-colors"
              style={{ background: tab === tb ? "var(--surface)" : "transparent", color: tab === tb ? "var(--text)" : "var(--muted)", boxShadow: tab === tb ? "var(--shadow)" : "none" }}>{tb}</button>
          ))}
        </div>
        <Btn icon={Plus} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Nouveau devis" : "Nouvelle facture"}</Btn>
      </div>

      <Card pad={false}>
        <div className="hidden sm:grid items-center px-5 py-3 text-[11px] font-semibold uppercase tracking-wide"
          style={{ gridTemplateColumns: "1.2fr 1.4fr 1fr 0.8fr 0.9fr auto", color: "var(--faint)", borderBottom: "1px solid var(--border)" }}>
          <span>Numéro</span><span>Client</span><span>{isDevis ? "Modèle" : "Origine"}</span><span>Date</span><span className="text-right">Montant</span><span className="text-right pr-1">Statut</span>
        </div>
        {rows.map((d, i) => (
          <button key={d.id} onClick={() => go(isDevis ? "devis-edit" : "facture-new", d.id)}
            className="w-full grid items-center px-5 py-3.5 text-left text-sm hover:opacity-100 transition-opacity"
            style={{ gridTemplateColumns: "1.2fr 1.4fr 1fr 0.8fr 0.9fr auto", borderTop: i ? "1px solid var(--border2)" : "none" }}>
            <span className="font-mono text-[13px] font-medium" style={{ color: "var(--accent-text)" }}>{d.id}</span>
            <span className="truncate pr-2" style={{ color: "var(--text)" }}>{d.client}</span>
            <span className="truncate pr-2 text-[13px]" style={{ color: "var(--muted)" }}>{isDevis ? d.tpl : (d.from === "—" ? "Création manuelle" : d.from)}</span>
            <span className="text-[13px]" style={{ color: "var(--muted)" }}>{d.date}</span>
            <span className="font-mono font-medium text-right" style={{ color: "var(--text)" }}>{EUR(d.amount)}</span>
            <span className="flex justify-end"><Badge kind={d.status}>{d.status}</Badge></span>
          </button>
        ))}
      </Card>
    </div>
  );
}

/* ============================== DEVIS EDITOR ============================== */
function DevisEditor({ go, toast, prefill, id }) {
  const existing = id && DEVIS.find(d => d.id === id);
  const baseTpl = prefill?.tplId ? TEMPLATES.find(t => t.id === prefill.tplId)
    : existing ? TEMPLATES.find(t => t.name === existing.tpl) : TEMPLATES[1];
  const [tpl, setTpl] = useState(baseTpl || TEMPLATES[1]);
  const [client, setClient] = useState(prefill?.client || existing?.client || "CPTS Montreuil");
  const [opts, setOpts] = useState(() => {
    const init = {};
    (baseTpl?.options || []).forEach((o, i) => init[i] = !!(prefill?.options || []).includes(i));
    return init;
  });
  const [status, setStatus] = useState(existing?.status || "brouillon");

  const lines = tpl.lines;
  const base = tplTotal(tpl);
  const optTotal = (tpl.options || []).reduce((s, o, i) => s + (opts[i] ? o.price : 0), 0);
  const total = base + optTotal;

  const Field = ({ label, children }) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{label}</span>
      {children}
    </label>
  );
  const selStyle = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };

  return (
    <div className="p-5 md:p-8 max-w-[1180px] mx-auto w-full">
      <button onClick={() => go("devis")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Devis</button>
      <div className="grid lg:grid-cols-[1fr_400px] gap-5">
        {/* FORM */}
        <div className="flex flex-col gap-4">
          <Card>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>1 · Informations</div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Client">
                <select value={client} onChange={e => setClient(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                  {CLIENTS.map(c => <option key={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Modèle de prestation">
                <select value={tpl.id} onChange={e => { setTpl(TEMPLATES.find(x => x.id === e.target.value)); setOpts({}); }} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                  {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
            </div>
          </Card>

          <Card pad={false}>
            <div className="px-5 pt-4 pb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>2 · Lignes de prestation</div>
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md font-medium" style={{ background: "var(--green-soft)", color: "var(--green)" }}><Lock size={11} /> Prix verrouillés depuis le modèle</span>
            </div>
            <div className="px-5 pb-2">
              {lines.map((l, i) => (
                <div key={i} className="flex items-center gap-3 py-2.5 text-sm" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                  <span className="flex-1" style={{ color: "var(--text)" }}>{l.label}</span>
                  <span className="font-mono text-xs" style={{ color: "var(--faint)" }}>{l.qty} {l.unit}</span>
                  <span className="font-mono w-20 text-right" style={{ color: "var(--faint)" }}>{EUR(l.price)}</span>
                  <span className="font-mono font-medium w-20 text-right" style={{ color: "var(--text)" }}>{EUR(lineTotal(l))}</span>
                </div>
              ))}
            </div>
          </Card>

          {tpl.options && (
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>3 · Options prédéfinies</div>
              <div className="flex flex-col gap-2">
                {tpl.options.map((o, i) => (
                  <button key={i} onClick={() => setOpts(p => ({ ...p, [i]: !p[i] }))}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm text-left transition-all"
                    style={{ background: opts[i] ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${opts[i] ? "var(--accent)" : "var(--border)"}` }}>
                    <span className="grid place-items-center w-5 h-5 rounded-md shrink-0" style={{ background: opts[i] ? "var(--accent)" : "transparent", border: `1.5px solid ${opts[i] ? "var(--accent)" : "var(--faint)"}` }}>
                      {opts[i] && <Check size={13} color="#fff" />}
                    </span>
                    <span className="flex-1" style={{ color: "var(--text)" }}>{o.label}</span>
                    <span className="font-mono font-medium" style={{ color: opts[i] ? "var(--accent-text)" : "var(--muted)" }}>+ {EUR(o.price)}</span>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* PREVIEW */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 h-fit">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Récapitulatif</div>
              <select value={status} onChange={e => setStatus(e.target.value)} className="text-xs px-2 py-1 rounded-lg outline-none capitalize" style={selStyle}>
                {["brouillon", "envoyé", "accepté", "refusé"].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="text-[13px] flex flex-col gap-1.5" style={{ color: "var(--muted)" }}>
              <div className="flex justify-between"><span>Client</span><span style={{ color: "var(--text)" }}>{client}</span></div>
              <div className="flex justify-between"><span>Modèle</span><span style={{ color: "var(--text)" }}>{tpl.name}</span></div>
              <div className="flex justify-between"><span>Numéro</span><span className="font-mono" style={{ color: "var(--text)" }}>{id || "D-2026-0015"}</span></div>
            </div>
            <div className="my-4 flex flex-col gap-1.5 text-[13px]" style={{ borderTop: "1px solid var(--border2)", paddingTop: 14 }}>
              <div className="flex justify-between"><span style={{ color: "var(--muted)" }}>Prestations</span><span className="font-mono" style={{ color: "var(--text)" }}>{EUR(base)}</span></div>
              {optTotal > 0 && <div className="flex justify-between"><span style={{ color: "var(--muted)" }}>Options</span><span className="font-mono" style={{ color: "var(--text)" }}>+ {EUR(optTotal)}</span></div>}
            </div>
            <div className="flex justify-between items-baseline px-4 py-3 rounded-xl" style={{ background: "var(--accent)" }}>
              <span className="text-sm font-medium text-white/90">Total HT</span>
              <span className="font-mono text-xl font-semibold text-white">{EUR(total)}</span>
            </div>
            <div className="mt-2 text-[11px] flex items-center gap-1.5" style={{ color: "var(--faint)" }}><ShieldCheck size={13} /> Calculé à partir des prix du modèle.</div>
            <div className="flex flex-col gap-2 mt-4">
              <Btn icon={FileDown} onClick={() => toast("Devis " + (id || "D-2026-0015") + " — PDF généré ✓")}>Générer le PDF</Btn>
              <Btn variant="soft" icon={Send} onClick={() => toast("Devis envoyé à " + client)}>Enregistrer & envoyer</Btn>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ============================== FACTURE EDITOR ============================== */
function FactureEditor({ go, toast, id }) {
  const f = id && FACTURES.find(x => x.id === id);
  const [mode, setMode] = useState(f && f.from !== "—" ? "convert" : "manual");
  const acceptedDevis = DEVIS.filter(d => d.status === "accepté");
  const [src, setSrc] = useState(f?.from && f.from !== "—" ? f.from : acceptedDevis[0]?.id);
  const srcDevis = DEVIS.find(d => d.id === src) || acceptedDevis[0];
  const total = f?.amount || srcDevis?.amount || 0;
  const client = f?.client || srcDevis?.client || "CPTS Montreuil";
  const selStyle = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };

  return (
    <div className="p-5 md:p-8 max-w-[820px] mx-auto w-full">
      <button onClick={() => go("factures")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Factures</button>
      <Card>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{f ? f.id : "Nouvelle facture"}</div>
          {f && <Badge kind={f.status}>{f.status}</Badge>}
        </div>

        <div className="flex gap-2 mb-5">
          {[["convert", "Convertir un devis accepté"], ["manual", "Création manuelle"]].map(([m, label]) => (
            <button key={m} onClick={() => setMode(m)} className="flex-1 px-4 py-3 rounded-xl text-sm font-medium text-left transition-all"
              style={{ background: mode === m ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${mode === m ? "var(--accent)" : "var(--border)"}`, color: mode === m ? "var(--accent-text)" : "var(--muted)" }}>
              {label}
            </button>
          ))}
        </div>

        {mode === "convert" && (
          <label className="flex flex-col gap-1.5 mb-5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Devis source (statut accepté)</span>
            <select value={src} onChange={e => setSrc(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
              {acceptedDevis.map(d => <option key={d.id} value={d.id}>{d.id} — {d.client} · {EUR(d.amount)}</option>)}
            </select>
          </label>
        )}

        <div className="rounded-xl overflow-hidden mb-5" style={{ border: "1px solid var(--border)" }}>
          <div className="px-4 py-3 text-[13px] flex justify-between" style={{ background: "var(--surface2)" }}>
            <span style={{ color: "var(--muted)" }}>Client</span><span className="font-medium" style={{ color: "var(--text)" }}>{client}</span>
          </div>
          <div className="px-4 py-3 text-[13px] flex justify-between" style={{ borderTop: "1px solid var(--border2)" }}>
            <span style={{ color: "var(--muted)" }}>Date d'échéance</span><span style={{ color: "var(--text)" }}>À réception</span>
          </div>
          <div className="px-4 py-3 flex justify-between items-baseline" style={{ borderTop: "1px solid var(--border2)", background: "var(--accent-soft)" }}>
            <span className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>Total à régler</span>
            <span className="font-mono text-lg font-semibold" style={{ color: "var(--accent-text)" }}>{EUR(total)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Btn variant="ghost" icon={Eye}>Aperçu</Btn>
          <Btn variant="soft" icon={mode === "convert" ? Copy : Check}>{mode === "convert" ? "Convertir" : "Créer la facture"}</Btn>
          <Btn icon={FileDown} onClick={() => toast("Facture — PDF généré ✓")}>Générer le PDF</Btn>
        </div>
      </Card>
    </div>
  );
}

/* ============================== ASSISTANT IA ============================== */
const AI_RECAP = {
  client: "CPTS Montreuil",
  tplId: "t2", tplName: "Refonte WordPress",
  options: [0], // espace adhérent
};

function AssistantRecap({ go }) {
  const t = TEMPLATES.find(x => x.id === AI_RECAP.tplId);
  const optTotal = AI_RECAP.options.reduce((s, i) => s + t.options[i].price, 0);
  const total = tplTotal(t) + optTotal;
  return (
    <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--accent)", background: "var(--surface)" }}>
      <div className="px-4 py-2.5 flex items-center gap-2 text-[13px] font-medium" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
        <Wand2 size={15} /> Devis prérempli — récapitulatif avant validation
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-3 text-[13px] mb-3">
          <div><div className="text-[11px]" style={{ color: "var(--faint)" }}>Client identifié</div><div className="font-medium" style={{ color: "var(--text)" }}>{AI_RECAP.client}</div></div>
          <div><div className="text-[11px]" style={{ color: "var(--faint)" }}>Modèle adapté</div><div className="font-medium" style={{ color: "var(--text)" }}>{AI_RECAP.tplName}</div></div>
        </div>
        <div className="rounded-xl overflow-hidden mb-3" style={{ border: "1px solid var(--border)" }}>
          {t.lines.map((l, i) => (
            <div key={i} className="flex justify-between px-3 py-2 text-[13px]" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <span style={{ color: "var(--text)" }}>{l.label}</span>
              <span className="font-mono" style={{ color: "var(--muted)" }}>{EUR(lineTotal(l))}</span>
            </div>
          ))}
          {AI_RECAP.options.map(i => (
            <div key={i} className="flex justify-between px-3 py-2 text-[13px]" style={{ borderTop: "1px solid var(--border2)", background: "var(--accent-soft)" }}>
              <span style={{ color: "var(--accent-text)" }}>+ {t.options[i].label} <span className="text-[10px]">(option proposée)</span></span>
              <span className="font-mono" style={{ color: "var(--accent-text)" }}>{EUR(t.options[i].price)}</span>
            </div>
          ))}
          <div className="flex justify-between px-3 py-2.5" style={{ borderTop: "1px solid var(--border)", background: "var(--surface2)" }}>
            <span className="text-sm font-medium" style={{ color: "var(--text)" }}>Total HT</span>
            <span className="font-mono font-semibold" style={{ color: "var(--text)" }}>{EUR(total)}</span>
          </div>
        </div>
        <div className="flex items-start gap-2 p-2.5 rounded-xl mb-3 text-[12px]" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
          <ShieldCheck size={15} className="shrink-0 mt-0.5" />
          <span>Tous les montants proviennent de vos modèles enregistrés. <b>L'IA n'a calculé ni inventé aucun prix</b> et n'a ajouté aucune ligne sans proposition.</span>
        </div>
        <div className="flex gap-2">
          <Btn icon={ArrowRight} onClick={() => go("devis-new", null, AI_RECAP)}>Valider & ouvrir le devis</Btn>
          <Btn variant="ghost" icon={Pencil} onClick={() => go("devis-new", null, AI_RECAP)}>Modifier les options</Btn>
        </div>
      </div>
    </div>
  );
}

function Assistant({ go }) {
  const [msgs, setMsgs] = useState([
    { who: "ai", text: "Bonjour Charles 👋 Décrivez la prestation en langage naturel — j'identifie le client, le bon modèle et je préremplis le devis. Je ne touche jamais aux prix : ils viennent de vos modèles." },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const SUGGEST = [
    "Créer un devis pour la CPTS pour une refonte WordPress avec espace adhérent.",
    "Devis maintenance mensuelle pour le Cabinet Lemoine.",
    "Site vitrine 5 pages pour le Studio Yoga Mandala.",
  ];

  const send = (text) => {
    if (!text.trim()) return;
    setMsgs(m => [...m, { who: "me", text }]);
    setInput("");
    setTimeout(() => {
      const isRefonte = /refonte|cpts|adhérent/i.test(text);
      setMsgs(m => [...m, {
        who: "ai",
        text: isRefonte
          ? "J'ai analysé votre demande. Voici ce que je propose — à vérifier puis valider :"
          : "Bien reçu. J'ai préparé un brouillon basé sur le modèle correspondant. Validez le récapitulatif pour ouvrir le formulaire prérempli.",
        recap: true,
      }]);
    }, 550);
  };

  return (
    <div className="flex flex-col h-full max-w-[760px] mx-auto w-full">
      <div className="flex-1 overflow-y-auto px-5 md:px-2 py-6">
        {msgs.map((m, i) => (
          <div key={i} className={`flex gap-3 mb-5 ${m.who === "me" ? "flex-row-reverse" : ""}`}>
            {m.who === "ai" && <div className="grid place-items-center w-8 h-8 rounded-xl shrink-0" style={{ background: "var(--accent)" }}><Sparkles size={16} color="#fff" /></div>}
            <div className={`max-w-[78%] ${m.who === "me" ? "items-end" : ""}`}>
              <div className="px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed"
                style={m.who === "me"
                  ? { background: "var(--accent)", color: "#fff", borderBottomRightRadius: 4 }
                  : { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)", borderBottomLeftRadius: 4 }}>
                {m.text}
              </div>
              {m.recap && <AssistantRecap go={go} />}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="px-5 md:px-2 pb-5">
        <div className="flex flex-wrap gap-2 mb-3">
          {SUGGEST.map((s, i) => (
            <button key={i} onClick={() => send(s)} className="text-[12px] px-3 py-1.5 rounded-full text-left transition-colors"
              style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--muted)" }}>{s}</button>
          ))}
        </div>
        <div className="flex items-end gap-2 p-2 rounded-2xl" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)" }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} rows={1}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Décrivez le devis à créer…" className="flex-1 bg-transparent outline-none text-sm resize-none px-2 py-2" style={{ color: "var(--text)" }} />
          <button onClick={() => send(input)} className="grid place-items-center w-9 h-9 rounded-xl shrink-0" style={{ background: "var(--accent)" }}>
            <CornerDownLeft size={16} color="#fff" />
          </button>
        </div>
        <div className="text-center text-[11px] mt-2" style={{ color: "var(--faint)" }}>L'IA comprend la demande et préremplit — la validation reste 100 % manuelle.</div>
      </div>
    </div>
  );
}

/* ============================== APP SHELL ============================== */
const TITLES = {
  dashboard: ["Tableau de bord", "Vue d'ensemble de votre activité"],
  clients: ["Clients", "Gérez vos clients et leur historique"],
  client: ["Fiche client", null],
  templates: ["Modèles de prestation", "Vos modèles et prix de référence"],
  template: ["Détail du modèle", null],
  devis: ["Devis", "Brouillons, envoyés, acceptés et refusés"],
  "devis-new": ["Nouveau devis", "Sélection du client, du modèle et des options"],
  "devis-edit": ["Modifier le devis", null],
  factures: ["Factures", "Suivi des paiements"],
  "facture-new": ["Facture", "Manuelle ou conversion d'un devis accepté"],
  assistant: ["Assistant IA", "Préremplissage intelligent de vos devis"],
};

export default function App() {
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("otabill_user")); } catch { return null; }
  });
  const [route, setRoute] = useState({ view: "dashboard", id: null, prefill: null });
  const [toastMsg, setToastMsg] = useState(null);
  const t = dark ? DARK : LIGHT;

  const login = (u) => { setUser(u); localStorage.setItem("otabill_user", JSON.stringify(u)); };
  const logout = () => { setUser(null); localStorage.removeItem("otabill_user"); setRoute({ view: "dashboard", id: null, prefill: null }); };

  if (!user) return <LoginPage onLogin={login} dark={dark} setDark={setDark} />;

  const go = (view, id = null, prefill = null) => { setRoute({ view, id, prefill }); window.scrollTo(0, 0); };
  const toast = (m) => { setToastMsg(m); setTimeout(() => setToastMsg(null), 2600); };
  const [title, sub] = TITLES[route.view] || ["", ""];

  const page = () => {
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} t={t} />;
      case "clients": return <Clients go={go} />;
      case "client": return <ClientDetail id={route.id} go={go} />;
      case "templates": return <Templates go={go} />;
      case "template": return <TemplateDetail id={route.id} go={go} />;
      case "devis": return <DocList kind="devis" go={go} />;
      case "devis-new": return <DevisEditor go={go} toast={toast} prefill={route.prefill} />;
      case "devis-edit": return <DevisEditor go={go} toast={toast} id={route.id} />;
      case "factures": return <DocList kind="factures" go={go} />;
      case "facture-new": return <FactureEditor go={go} toast={toast} id={route.id} />;
      case "assistant": return <Assistant go={go} />;
      default: return <Dashboard go={go} t={t} />;
    }
  };

  return (
    <div style={{ ...t, background: "var(--bg)", fontFamily: "var(--body)", minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@500;600;700&family=Hanken+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');
        :root{--display:'Schibsted Grotesk',-apple-system,sans-serif;--body:'Hanken Grotesk',-apple-system,sans-serif;}
        .font-mono{font-family:'JetBrains Mono',monospace !important;}
        *::-webkit-scrollbar{width:10px;height:10px}
        *::-webkit-scrollbar-thumb{background:var(--border);border-radius:8px;border:3px solid var(--bg)}
        *::-webkit-scrollbar-track{background:transparent}
        select{appearance:none;background-image:none}
        button{transition:opacity .15s, background .15s, transform .1s}
        @keyframes slideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      `}</style>

      <div className="flex h-screen overflow-hidden">
        <Sidebar view={route.view} go={go} dark={dark} user={user} onLogout={logout} />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Topbar title={title} sub={sub} dark={dark} setDark={setDark} go={go} />
          <main className="flex-1 overflow-y-auto" style={{ animation: "slideUp .25s ease" }}>
            {page()}
          </main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 flex justify-around py-2" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        {NAV.slice(0, 5).map(n => {
          const on = route.view.startsWith(n.id) || (n.id === "clients" && route.view === "client") || (n.id === "templates" && route.view === "template");
          return (
            <button key={n.id} onClick={() => go(n.id)} className="grid place-items-center gap-0.5 px-2 py-1">
              <n.icon size={20} style={{ color: on ? "var(--accent)" : "var(--faint)" }} />
              <span className="text-[9px]" style={{ color: on ? "var(--accent)" : "var(--faint)" }}>{n.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </div>

      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium"
          style={{ background: "var(--text)", color: "var(--bg)", boxShadow: "var(--shadow-lg)", animation: "slideUp .2s ease" }}>
          <CheckCircle2 size={16} /> {toastMsg}
        </div>
      )}
    </div>
  );
}
