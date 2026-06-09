import React, { useState, useEffect, useCallback } from "react";
import { LIGHT, DARK } from "./data/theme";
import { api, setToken, getToken, onAuthError } from "./utils/api";
import { cacheDocumentSettings, getCachedDocumentSettings } from "./utils/documentSettings";
import { Sidebar, NAV } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { AppToast } from "./components/AppToast";
import { AppLoader } from "./components/AppLoader";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { Dashboard } from "./pages/Dashboard";
import { Clients, ClientDetail } from "./pages/Clients";
import { DocList } from "./pages/DocList";
import { DevisEditor } from "./pages/DevisEditor";
import { FactureEditor } from "./pages/FactureEditor";
import { Assistant } from "./pages/Assistant";
import { Settings } from "./pages/Settings";
import { Apparence } from "./pages/Apparence";

const TITLES = {
  dashboard: ["Tableau de bord", "Vue d'ensemble de votre activité"],
  clients: ["Clients", "Gérez vos clients et leur historique"],
  client: ["Fiche client", null],
  devis: ["Devis", "Brouillons, envoyés, acceptés et refusés"],
  "devis-new": ["Nouveau devis", "Client, lignes de prestation et conditions"],
  "devis-edit": ["Modifier le devis", null],
  factures: ["Factures", "Suivi des paiements"],
  "facture-new": ["Nouvelle facture", "Manuelle ou conversion d'un devis accepté"],
  "facture-edit": ["Modifier la facture", null],
  apparence: ["Apparence", "Personnalisez l'apparence de vos documents PDF"],
  settings: ["Paramètres", "Profil, paiement et section PDF & Documents"],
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
  const themeMode = dark ? "dark" : "light";

  const [clients, setClients] = useState([]);
  const [devis, setDevis] = useState([]);
  const [factures, setFactures] = useState([]);
  const [documentSettings, setDocumentSettings] = useState(() => getCachedDocumentSettings());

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
      const [c, d, f, ds] = await Promise.all([
        api.clients.list(),
        api.devis.list(),
        api.factures.list(),
        api.settings.documents.get(),
      ]);
      setClients(c);
      setDevis(d);
      setFactures(f);
      setDocumentSettings(cacheDocumentSettings(ds));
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
  const toast = (m) => { setToastMsg(m); };
  const [title, sub] = TITLES[route.view] || ["", ""];

  const addClient = async (c) => {
    try {
      const created = await api.clients.create(c);
      setClients(prev => [created, ...prev]);
      return created;
    } catch (err) { toast("Erreur : " + err.message); return c; }
  };
  const createClientFromAssistant = async (c) => {
    const created = await api.clients.create(c);
    setClients(prev => [created, ...prev]);
    return created;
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

  const saveDevis = async (d) => {
    try {
      if (d.id) {
        const updated = await api.devis.update(d);
        setDevis(prev => prev.map(x => x.id === updated.id ? updated : x));
        return updated;
      }

      const created = await api.devis.create(d);
      setDevis(prev => [created, ...prev]);
      return created;
    } catch (err) {
      throw err;
    }
  };
  const deleteDevis = async (id) => {
    try {
      await api.devis.remove(id);
      setDevis(prev => prev.filter(x => x.id !== id));
    } catch (err) {
      throw err;
    }
  };
  const updateDevisStatus = async (id, newStatus) => {
    const result = await api.devis.bulkStatus([id], newStatus);
    if (result.updated?.length) {
      setDevis(prev => prev.map(x => x.id === result.updated[0].id ? result.updated[0] : x));
    }
    return result;
  };
  const bulkDeleteDevis = async (ids) => {
    const result = await api.devis.bulkDelete(ids);
    if (result.deleted > 0) {
      const idSet = new Set(ids);
      setDevis(prev => prev.filter(x => !idSet.has(x.id)));
    }
    return result;
  };
  const bulkDeleteFactures = async (ids) => {
    const result = await api.factures.bulkDelete(ids);
    if (result.deleted > 0) {
      const idSet = new Set(ids);
      setFactures(prev => prev.filter(x => !idSet.has(x.id)));
    }
    return result;
  };

  const saveFacture = async (f) => {
    try {
      if (f.id) {
        const updated = await api.factures.update(f);
        setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
        return updated;
      } else {
        const created = await api.factures.create(f);
        setFactures(prev => [created, ...prev]);
        return created;
      }
    } catch (err) { toast("Erreur : " + err.message); }
  };
  const updateFactureStatus = async (id, data) => {
    try {
      const updated = await api.factures.updateStatus(id, data);
      setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
      return updated;
    } catch (err) {
      toast("Erreur : " + (err.message || "Mise à jour du statut impossible"));
      throw err;
    }
  };
  const updateDocumentSettings = async (data) => {
    const updated = await api.settings.documents.update(data);
    setDocumentSettings(cacheDocumentSettings(updated));
    return updated;
  };
  const markAiDraftUsed = async (draftId, devisId = null) => {
    if (!draftId) return null;
    return api.ai.markDraftUsed(draftId, devisId);
  };
  const deleteFacture = async (id) => {
    try {
      await api.factures.remove(id);
      setFactures(prev => prev.filter(x => x.id !== id));
    } catch (err) {
      throw err;
    }
  };

  const bulkDevisUpdate = (updatedList) => {
    setDevis(prev => {
      const map = new Map(updatedList.map(d => [d.id, d]));
      return prev.map(d => map.get(d.id) || d);
    });
  };

  const bulkFactureUpdate = (updatedList) => {
    setFactures(prev => {
      const map = new Map(updatedList.map(f => [f.id, f]));
      return prev.map(f => map.get(f.id) || f);
    });
  };

  const bulkConvertResult = (results) => {
    const newFactures = results.filter(r => r.success && r.facture).map(r => r.facture);
    if (newFactures.length) {
      setFactures(prev => [...newFactures.map(f => ({
        id: f.id, number: f.number, clientId: f.clientId,
        fromDevis: f.devisId || null, fromDevisNumber: f.devis?.number || "",
        amount: f.amount, status: f.status, date: f.date || "",
        due: f.due || "", dueDate: f.dueDate || "", paidAt: f.paidAt || "",
        paymentMethod: f.paymentMethod || "", payment: f.payment || "",
        legal: f.legal || "", pdfSettings: f.pdfSettings || null,
        lines: (f.lines || []).map(l => ({ label: l.label, description: l.description || "", qty: Number(l.quantity), price: Number(l.unitPrice) })),
      })), ...prev]);
      loadAll();
    }
  };

  if (loading) {
    return (
      <div data-theme={themeMode} style={{ ...t, background: "var(--bg)", fontFamily: "var(--body)", minHeight: "100vh" }}>
        <AppLoader />
      </div>
    );
  }

  const page = () => {
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} t={t} clients={clients} devis={devis} factures={factures} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} onAdd={addClient} onDelete={deleteClient} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} onUpdate={updateClient} onDelete={deleteClient} toast={toast} />;
      case "devis": return <DocList kind="devis" go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "devis-new": return <DevisEditor go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} onAiDraftUsed={markAiDraftUsed} />;
      case "devis-edit": return <DevisEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} />;
      case "factures": return <DocList kind="factures" go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "facture-new": return <FactureEditor go={go} toast={toast} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} />;
      case "facture-edit": return <FactureEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} />;
      case "apparence": return <Apparence user={user} documentSettings={documentSettings} onDocumentSettingsUpdate={updateDocumentSettings} toast={toast} />;
      case "settings": return <Settings user={user} onUserUpdate={(u) => { setUser(u); localStorage.setItem("otabill_user", JSON.stringify(u)); }} toast={toast} go={go} />;
      case "assistant": return <Assistant go={go} onCreateClient={createClientFromAssistant} toast={toast} />;
      default: return <Dashboard go={go} t={t} clients={clients} devis={devis} factures={factures} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
    }
  };

  return (
    <div data-theme={themeMode} style={{ ...t, background: "var(--bg)", fontFamily: "var(--body)", minHeight: "100vh" }}>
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
          <Topbar title={title} sub={sub} dark={dark} setDark={setDark} go={go} />
          <main className="flex-1 overflow-y-auto" style={{ animation: "slideUp .25s ease" }}>
            {page()}
          </main>
        </div>
      </div>

      <div className="otb-ds-scope md:hidden fixed bottom-0 inset-x-0 z-30 flex justify-around py-2" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        {NAV.slice(0, 4).map(n => {
          const on = route.view.startsWith(n.id) || (n.id === "clients" && route.view === "client");
          return (
            <button key={n.id} onClick={() => go(n.id)} className="grid place-items-center gap-0.5 px-2 py-1">
              <n.icon size={20} style={{ color: on ? "var(--brand)" : "var(--text-subtle)" }} />
              <span className="text-[9px]" style={{ color: on ? "var(--brand)" : "var(--text-subtle)" }}>{n.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </div>

      <AppToast
        message={toastMsg}
        tone={toastMsg?.startsWith("Erreur") ? "danger" : "success"}
        onDismiss={() => setToastMsg(null)}
      />
    </div>
  );
}
