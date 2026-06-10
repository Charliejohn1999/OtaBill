import React, { useState, useEffect, useCallback } from "react";
import { api, setToken, getToken, onAuthError } from "./utils/api";
import { cacheDocumentSettings, getCachedDocumentSettings } from "./utils/documentSettings";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { MobileTabBar } from "./components/MobileTabBar";
import { AppToast } from "./components/AppToast";
import { AppLoader } from "./components/AppLoader";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { PublicDocPage } from "./pages/PublicDocPage";
import { Dashboard } from "./pages/Dashboard";
import { Clients, ClientDetail } from "./pages/Clients";
import { DocList } from "./pages/DocList";
import { DevisEditor } from "./pages/DevisEditor";
import { FactureEditor } from "./pages/FactureEditor";
import { Assistant } from "./pages/Assistant";
import { Settings } from "./pages/Settings";
import { Apparence } from "./pages/Apparence";
import { ConfirmModal } from "./modals/ConfirmModal";
import { isEditorDirty, clearEditorDirty } from "./hooks/useUnsavedGuard";

const TITLES = {
  dashboard: ["Tableau de bord", "Vue d'ensemble"],
  clients: ["Clients", "Espace"],
  client: ["Fiche client", "Clients"],
  devis: ["Devis", "Facturation"],
  "devis-new": ["Nouveau devis", "Facturation"],
  "devis-edit": ["Modifier le devis", "Facturation"],
  factures: ["Factures", "Facturation"],
  "facture-new": ["Nouvelle facture", "Facturation"],
  "facture-edit": ["Modifier la facture", "Facturation"],
  apparence: ["Apparence", "Espace"],
  settings: ["Reglages", "Espace"],
  assistant: ["Otarie IA", "Copilote"],
};

const EDITOR_VIEWS = ["devis-new", "devis-edit", "facture-new", "facture-edit"];

function readUrlIntents() {
  const params = new URLSearchParams(window.location.search);
  return {
    doc: params.get("doc"),
    reset: params.get("reset"),
    verify: params.get("verify"),
  };
}

function clearUrlParams() {
  window.history.replaceState({}, "", window.location.pathname);
}

export default function App() {
  const [dark, setDark] = useState(false);
  const [rail, setRail] = useState(false);
  const [user, setUser] = useState(null);
  const [route, setRoute] = useState({ view: "dashboard", id: null, prefill: null });
  const [toastMsg, setToastMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authView, setAuthView] = useState("login");
  const [pendingNav, setPendingNav] = useState(null);
  const [urlIntents] = useState(readUrlIntents);
  const [resetToken, setResetToken] = useState(urlIntents.reset);
  const [authNotice, setAuthNotice] = useState(null);
  const [verifyBannerHidden, setVerifyBannerHidden] = useState(false);

  const [clients, setClients] = useState([]);
  const [devis, setDevis] = useState([]);
  const [factures, setFactures] = useState([]);
  const [documentSettings, setDocumentSettings] = useState(() => getCachedDocumentSettings());

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  const doLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("otabill_user");
    setRoute({ view: "dashboard", id: null, prefill: null });
  }, []);

  useEffect(() => {
    onAuthError(doLogout);
  }, [doLogout]);

  useEffect(() => {
    if (!urlIntents.verify || urlIntents.doc) return;
    api.auth.verifyEmail(urlIntents.verify)
      .then((res) => {
        setAuthNotice("Adresse email vérifiée.");
        if (res?.user) {
          setUser((prev) => (prev ? res.user : prev));
          if (localStorage.getItem("otabill_user")) {
            localStorage.setItem("otabill_user", JSON.stringify(res.user));
          }
        }
      })
      .catch(() => setAuthNotice("Lien de vérification invalide ou expiré."))
      .finally(clearUrlParams);
  }, [urlIntents]);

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

  // Consultation publique d'un document partage — accessible sans compte
  if (urlIntents.doc) {
    return <PublicDocPage token={urlIntents.doc} dark={dark} setDark={setDark} />;
  }

  if (!user && resetToken) {
    return (
      <ResetPasswordPage
        token={resetToken}
        dark={dark}
        setDark={setDark}
        onDone={() => { clearUrlParams(); setResetToken(null); setAuthView("login"); }}
      />
    );
  }

  if (!user) {
    if (authView === "register") {
      return <RegisterPage onRegister={login} onGoLogin={() => setAuthView("login")} dark={dark} setDark={setDark} />;
    }
    return <LoginPage onLogin={login} onGoRegister={() => setAuthView("register")} dark={dark} setDark={setDark} notice={authNotice} />;
  }

  const go = (view, id = null, prefill = null) => {
    if (EDITOR_VIEWS.includes(route.view) && isEditorDirty()) {
      setPendingNav({ view, id, prefill });
      return;
    }
    setRoute({ view, id, prefill });
    window.scrollTo(0, 0);
  };
  const confirmPendingNav = () => {
    if (!pendingNav) return;
    clearEditorDirty();
    setRoute(pendingNav);
    setPendingNav(null);
    window.scrollTo(0, 0);
  };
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
    } catch (err) { throw err; }
  };
  const deleteDevis = async (id) => {
    try {
      await api.devis.remove(id);
      setDevis(prev => prev.filter(x => x.id !== id));
    } catch (err) { throw err; }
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
      toast("Erreur : " + (err.message || "Mise a jour du statut impossible"));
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
    } catch (err) { throw err; }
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
      <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
        <AppLoader />
      </div>
    );
  }

  const page = () => {
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} clients={clients} devis={devis} factures={factures} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} onAdd={addClient} onDelete={deleteClient} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} onUpdate={updateClient} onDelete={deleteClient} toast={toast} />;
      case "devis": return <DocList kind="devis" go={go} initialTab={route.prefill?.tab} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "devis-new": return <DevisEditor go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} onAiDraftUsed={markAiDraftUsed} />;
      case "devis-edit": return <DevisEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} />;
      case "factures": return <DocList kind="factures" go={go} initialTab={route.prefill?.tab} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "facture-new": return <FactureEditor go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} />;
      case "facture-edit": return <FactureEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} />;
      case "apparence": return <Apparence user={user} documentSettings={documentSettings} onDocumentSettingsUpdate={updateDocumentSettings} toast={toast} />;
      case "settings": return <Settings user={user} onUserUpdate={(u) => { setUser(u); localStorage.setItem("otabill_user", JSON.stringify(u)); }} onLogout={logout} toast={toast} go={go} />;
      case "assistant": return <Assistant go={go} onCreateClient={createClientFromAssistant} toast={toast} />;
      default: return <Dashboard go={go} clients={clients} devis={devis} factures={factures} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
    }
  };

  return (
    <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", color: "var(--text-body)", fontFamily: "var(--font)" }}>
      <div className="aurora" />

      <div style={{ display: "flex", height: "100vh", overflow: "hidden", position: "relative", zIndex: 1 }}>
        <Sidebar view={route.view} go={go} user={user} onLogout={logout} rail={rail} onToggleRail={() => setRail(r => !r)} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
          <Topbar title={title} sub={sub} dark={dark} setDark={setDark} go={go} rail={rail} onExpandRail={() => setRail(false)} />
          {user.emailFeaturesEnabled && !user.emailVerifiedAt && !verifyBannerHidden && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 20px", fontSize: 13,
              background: "var(--warning-subtle)", color: "var(--warning-fg)", borderBottom: "1px solid var(--hairline)" }}>
              <span style={{ flex: 1 }}>Vérifiez votre adresse email pour sécuriser votre compte.</span>
              <button
                onClick={() => {
                  api.auth.resendVerification()
                    .then(() => toast("Email de vérification envoyé"))
                    .catch((err) => toast("Erreur : " + err.message));
                }}
                style={{ border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit",
                  fontSize: 13, fontWeight: 600, color: "var(--warning-fg)", textDecoration: "underline" }}>
                Renvoyer l'email
              </button>
              <button onClick={() => setVerifyBannerHidden(true)} aria-label="Masquer"
                style={{ border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit",
                  fontSize: 13, color: "var(--warning-fg)" }}>
                ✕
              </button>
            </div>
          )}
          <main style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
            {page()}
          </main>
        </div>
      </div>

      {!["devis-new", "devis-edit", "facture-new", "facture-edit"].includes(route.view) && (
        <MobileTabBar view={route.view} go={go} />
      )}

      {pendingNav && (
        <ConfirmModal
          title="Modifications non enregistrées"
          message="Quitter sans enregistrer ? Les modifications seront perdues."
          confirmLabel="Quitter sans enregistrer"
          confirmIcon={null}
          onCancel={() => setPendingNav(null)}
          onConfirm={confirmPendingNav}
        />
      )}

      <AppToast
        message={toastMsg}
        tone={toastMsg?.startsWith("Erreur") ? "danger" : "success"}
        onDismiss={() => setToastMsg(null)}
      />
    </div>
  );
}
