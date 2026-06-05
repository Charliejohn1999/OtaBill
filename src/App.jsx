import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle2 } from "lucide-react";
import { LIGHT, DARK } from "./data/theme";
import { api, setToken, getToken, onAuthError } from "./utils/api";
import { Sidebar, NAV } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { Dashboard } from "./pages/Dashboard";
import { Clients, ClientDetail } from "./pages/Clients";
import { Templates, TemplateDetail } from "./pages/Templates";
import { DocList } from "./pages/DocList";
import { DevisEditor } from "./pages/DevisEditor";
import { FactureEditor } from "./pages/FactureEditor";
import { Assistant } from "./pages/Assistant";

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
  "facture-new": ["Nouvelle facture", "Manuelle ou conversion d'un devis accepté"],
  "facture-edit": ["Modifier la facture", null],
  assistant: ["Assistant IA", "Préremplissage intelligent de vos devis"],
};

export default function App() {
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState(null);
  const [route, setRoute] = useState({ view: "dashboard", id: null, prefill: null });
  const [toastMsg, setToastMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authView, setAuthView] = useState("login");
  const t = dark ? DARK : LIGHT;

  const [clients, setClients] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [devis, setDevis] = useState([]);
  const [factures, setFactures] = useState([]);

  const doLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("otabill_user");
    setRoute({ view: "dashboard", id: null, prefill: null });
  }, []);

  useEffect(() => {
    onAuthError(doLogout);
  }, [doLogout]);

  const loadAll = useCallback(async () => {
    try {
      const [c, tpl, d, f] = await Promise.all([
        api.clients.list(),
        api.templates.list(),
        api.devis.list(),
        api.factures.list(),
      ]);
      setClients(c);
      setTemplates(tpl);
      setDevis(d);
      setFactures(f);
    } catch (err) {
      console.error("Failed to load data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (token) {
      api.auth.me().then((u) => {
        setUser(u);
        localStorage.setItem("otabill_user", JSON.stringify(u));
        loadAll();
      }).catch(() => {
        setToken(null);
        localStorage.removeItem("otabill_user");
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [loadAll]);

  const login = (u) => { setUser(u); localStorage.setItem("otabill_user", JSON.stringify(u)); loadAll(); };
  const logout = doLogout;

  if (!user) {
    if (authView === "register") {
      return <RegisterPage onRegister={login} onGoLogin={() => setAuthView("login")} dark={dark} setDark={setDark} />;
    }
    return <LoginPage onLogin={login} onGoRegister={() => setAuthView("register")} dark={dark} setDark={setDark} />;
  }

  const go = (view, id = null, prefill = null) => { setRoute({ view, id, prefill }); window.scrollTo(0, 0); };
  const toast = (m) => { setToastMsg(m); setTimeout(() => setToastMsg(null), 2600); };
  const [title, sub] = TITLES[route.view] || ["", ""];

  const addClient = async (c) => {
    try {
      const created = await api.clients.create(c);
      setClients(prev => [created, ...prev]);
      return created;
    } catch (err) { toast("Erreur : " + err.message); return c; }
  };
  const updateClient = async (c) => {
    try {
      const updated = await api.clients.update(c);
      setClients(prev => prev.map(x => x.id === updated.id ? updated : x));
      return updated;
    } catch (err) { toast("Erreur : " + err.message); return c; }
  };
  const deleteClient = async (id) => {
    try {
      await api.clients.remove(id);
      setClients(prev => prev.filter(x => x.id !== id));
    } catch (err) { toast("Erreur : " + err.message); }
  };

  const addTemplate = async (tpl) => {
    try {
      const created = await api.templates.create(tpl);
      setTemplates(prev => [created, ...prev]);
      return created;
    } catch (err) { toast("Erreur : " + err.message); return tpl; }
  };
  const updateTemplate = async (tpl) => {
    try {
      const updated = await api.templates.update(tpl);
      setTemplates(prev => prev.map(x => x.id === updated.id ? updated : x));
      return updated;
    } catch (err) { toast("Erreur : " + err.message); return tpl; }
  };
  const deleteTemplate = async (id) => {
    try {
      await api.templates.remove(id);
      setTemplates(prev => prev.filter(x => x.id !== id));
    } catch (err) { toast("Erreur : " + err.message); }
  };

  const saveDevis = async (d) => {
    try {
      const isNew = !devis.find(x => x.id === d.id);
      if (isNew) {
        const created = await api.devis.create(d);
        setDevis(prev => [created, ...prev]);
      } else {
        const existing = devis.find(x => x.id === d.id);
        const updated = await api.devis.update({ ...d, _dbId: existing._dbId });
        setDevis(prev => prev.map(x => x.id === updated.id ? updated : x));
      }
    } catch (err) { toast("Erreur : " + err.message); }
  };
  const deleteDevis = async (id) => {
    try {
      const d = devis.find(x => x.id === id);
      if (d) await api.devis.remove(d._dbId);
      setDevis(prev => prev.filter(x => x.id !== id));
    } catch (err) { toast("Erreur : " + err.message); }
  };

  const saveFacture = async (f) => {
    try {
      const isNew = !factures.find(x => x.id === f.id);
      if (isNew) {
        const devisObj = f.fromDevis ? devis.find(d => d.id === f.fromDevis) : null;
        const created = await api.factures.create(f, devisObj?._dbId || null);
        setFactures(prev => [created, ...prev]);
      } else {
        const existing = factures.find(x => x.id === f.id);
        const updated = await api.factures.update({ ...f, _dbId: existing._dbId, _devisDbId: existing._devisDbId });
        setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
      }
    } catch (err) { toast("Erreur : " + err.message); }
  };
  const deleteFacture = async (id) => {
    try {
      const f = factures.find(x => x.id === id);
      if (f) await api.factures.remove(f._dbId);
      setFactures(prev => prev.filter(x => x.id !== id));
    } catch (err) { toast("Erreur : " + err.message); }
  };

  if (loading) {
    return (
      <div style={{ ...t, background: "var(--bg)", fontFamily: "var(--body)", minHeight: "100vh" }}
        className="flex items-center justify-center">
        <div className="text-sm" style={{ color: "var(--muted)" }}>Chargement...</div>
      </div>
    );
  }

  const page = () => {
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} t={t} clients={clients} devis={devis} factures={factures} templates={templates} />;
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} onAdd={addClient} onDelete={deleteClient} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} templates={templates} onUpdate={updateClient} onDelete={deleteClient} toast={toast} />;
      case "templates": return <Templates go={go} templates={templates} onAdd={addTemplate} onDelete={deleteTemplate} toast={toast} />;
      case "template": return <TemplateDetail id={route.id} go={go} templates={templates} onUpdate={updateTemplate} onDelete={deleteTemplate} toast={toast} />;
      case "devis": return <DocList kind="devis" go={go} devis={devis} factures={factures} clients={clients} templates={templates} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} toast={toast} />;
      case "devis-new": return <DevisEditor go={go} toast={toast} prefill={route.prefill} clients={clients} templates={templates} devis={devis} onSave={saveDevis} onDelete={deleteDevis} />;
      case "devis-edit": return <DevisEditor go={go} toast={toast} id={route.id} clients={clients} templates={templates} devis={devis} onSave={saveDevis} onDelete={deleteDevis} />;
      case "factures": return <DocList kind="factures" go={go} devis={devis} factures={factures} clients={clients} templates={templates} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} toast={toast} />;
      case "facture-new": return <FactureEditor go={go} toast={toast} clients={clients} devis={devis} factures={factures} templates={templates} onSave={saveFacture} onDelete={deleteFacture} />;
      case "facture-edit": return <FactureEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} factures={factures} templates={templates} onSave={saveFacture} onDelete={deleteFacture} />;
      case "assistant": return <Assistant go={go} templates={templates} />;
      default: return <Dashboard go={go} t={t} clients={clients} devis={devis} factures={factures} templates={templates} />;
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
        <Sidebar view={route.view} go={go} user={user} onLogout={logout} />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Topbar title={title} sub={sub} dark={dark} setDark={setDark} />
          <main className="flex-1 overflow-y-auto" style={{ animation: "slideUp .25s ease" }}>
            {page()}
          </main>
        </div>
      </div>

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
