import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, setToken, onAuthError } from "./utils/api";
import { cacheDocumentSettings, getCachedDocumentSettings } from "./utils/documentSettings";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { MobileTabBar } from "./components/MobileTabBar";
import { AppToast } from "./components/AppToast";
import { AppLoader } from "./components/AppLoader";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
// RegisterPage reste disponible pour un rebranchement ultérieur (paiement Stripe).
// Tant que le paiement n'est pas en ligne, l'inscription est bloquée via RegisterClosed.
import { RegisterClosed } from "./pages/RegisterClosed";
import { Dashboard } from "./pages/Dashboard";
import { Clients, ClientDetail } from "./pages/Clients";
import { DocList } from "./pages/DocList";
import { DevisEditor } from "./pages/DevisEditor";
import { FactureEditor } from "./pages/FactureEditor";
import { Assistant } from "./pages/Assistant";
import { Settings } from "./pages/Settings";
import { Apparence } from "./pages/Apparence";
import { SuiviFinancier } from "./pages/SuiviFinancier";
import { Admin } from "./pages/Admin";

const TITLES = {
  dashboard: ["Tableau de bord", "Vue d'ensemble"],
  suivi: ["Suivi financier", "Pilotage"],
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
  admin: ["Administration", "Espace"],
};

const EDITOR_VIEWS = ["devis-new", "devis-edit", "facture-new", "facture-edit"];

// Chaque écran a une URL : deep links, bouton retour et partage fonctionnent.
// L'API interne go(view, id, prefill) est conservée — elle navigue désormais
// vers l'URL correspondante (le prefill transite par location.state).
const VIEW_PATHS = {
  dashboard: "/",
  suivi: "/suivi",
  clients: "/clients",
  client: (id) => `/clients/${id}`,
  devis: "/devis",
  "devis-new": "/devis/nouveau",
  "devis-edit": (id) => `/devis/${id}`,
  factures: "/factures",
  "facture-new": "/factures/nouvelle",
  "facture-edit": (id) => `/factures/${id}`,
  apparence: "/apparence",
  settings: "/reglages",
  assistant: "/assistant",
  admin: "/admin",
};

function pathForView(view, id = null) {
  const entry = VIEW_PATHS[view];
  if (!entry) return "/";
  return typeof entry === "function" ? entry(id) : entry;
}

function routeFromPath(pathname) {
  const staticViews = {
    "/": "dashboard",
    "/suivi": "suivi",
    "/clients": "clients",
    "/devis": "devis",
    "/devis/nouveau": "devis-new",
    "/factures": "factures",
    "/factures/nouvelle": "facture-new",
    "/apparence": "apparence",
    "/reglages": "settings",
    "/assistant": "assistant",
    "/admin": "admin",
  };
  if (staticViews[pathname]) return { view: staticViews[pathname], id: null };

  const client = pathname.match(/^\/clients\/([^/]+)$/);
  if (client) return { view: "client", id: client[1] };
  const devisEdit = pathname.match(/^\/devis\/([^/]+)$/);
  if (devisEdit) return { view: "devis-edit", id: devisEdit[1] };
  const factureEdit = pathname.match(/^\/factures\/([^/]+)$/);
  if (factureEdit) return { view: "facture-edit", id: factureEdit[1] };

  return { view: "dashboard", id: null };
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem("otabill_dark");
    return stored !== null ? stored === "true" : true;
  });
  const [rail, setRail] = useState(false);
  const [user, setUser] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // La route est dérivée de l'URL ; le prefill (données non sérialisables
  // dans l'URL : brouillon IA, pré-remplissage) transite par location.state.
  const route = useMemo(
    () => ({ ...routeFromPath(location.pathname), prefill: location.state?.prefill ?? null }),
    [location.pathname, location.state],
  );

  const [clients, setClients] = useState([]);
  const [devis, setDevis] = useState([]);
  const [factures, setFactures] = useState([]);
  const [documentSettings, setDocumentSettings] = useState(() => getCachedDocumentSettings());

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("otabill_dark", String(dark));
  }, [dark]);

  useEffect(() => {
    if (user) {
      localStorage.setItem("otabill_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("otabill_user");
    }
  }, [user]);

  // Ne navigue pas : avec react-router, l'identité de navigate change à
  // chaque navigation, et une dépendance dessus relançait l'effet de boot
  // (api.auth.me) à chaque changement d'URL — le 401 renvoyait alors de force
  // vers l'accueil, rendant /connexion inaccessible. La redirection est
  // assurée par le rendu (branche !user), pas par cette fonction.
  const clearLocalSession = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("otabill_user");
  }, []);

  const doLogout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // The local session still needs to be cleared if the network is unavailable.
    } finally {
      clearLocalSession();
      navigate("/", { replace: true });
    }
  }, [clearLocalSession, navigate]);

  useEffect(() => {
    onAuthError(clearLocalSession);
  }, [clearLocalSession]);

  const loadAll = useCallback(async () => {
    setLoadError(false);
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
      // Sans cet état, un backend indisponible affiche une app vide et
      // l'utilisateur croit avoir perdu ses données.
      console.error("Failed to load data:", err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.auth.me().then((u) => {
      setUser(u);
      loadAll();
    }).catch(() => {
      clearLocalSession();
      setLoading(false);
    });
  }, [clearLocalSession, loadAll]);

  const login = (u) => { setUser(u); loadAll(); navigate("/", { replace: true }); };
  const logout = doLogout;

  // Doit rester avant tout return conditionnel (règle des hooks React).
  const railAutoCollapsedRef = useRef(false);

  useEffect(() => {
    const [viewTitle] = TITLES[route.view] || [];
    document.title = viewTitle ? `${viewTitle} — OtaBill` : "OtaBill — Devis & Factures IA";
  }, [route.view]);

  // Réduit la sidebar à l'entrée de l'éditeur pour gagner de la place, et la
  // restaure en sortie uniquement si c'est nous qui l'avons réduite. En effet
  // (et non dans go) pour couvrir aussi le bouton retour du navigateur.
  useEffect(() => {
    const isEditor = EDITOR_VIEWS.includes(route.view);
    if (isEditor && !rail) {
      setRail(true);
      railAutoCollapsedRef.current = true;
    } else if (!isEditor && railAutoCollapsedRef.current) {
      setRail(false);
      railAutoCollapsedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.view]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (!user) {
    // Les liens de réinitialisation/vérification d'email atterrissent sur
    // l'écran de connexion, quel que soit le chemin d'origine.
    const hasAuthToken = /[?&](reset_token|verify_token)=/.test(location.search);
    if (hasAuthToken && location.pathname !== "/connexion") {
      return <Navigate to={`/connexion${location.search}`} replace />;
    }
    if (location.pathname === "/connexion") {
      return <LoginPage onLogin={login} onGoRegister={() => navigate("/inscription")} dark={dark} setDark={setDark} />;
    }
    if (location.pathname === "/inscription") {
      // Inscription bloquée tant que le paiement n'est pas branché.
      return <RegisterClosed onGoLogin={() => navigate("/connexion")} onGoLanding={() => navigate("/")} />;
    }
    if (location.pathname === "/") {
      return <LandingPage onGoLogin={() => navigate("/connexion")} onGoRegister={() => navigate("/inscription")} />;
    }
    return <Navigate to="/connexion" replace />;
  }

  // Un utilisateur connecté n'a rien à faire sur les écrans d'auth.
  if (location.pathname === "/connexion" || location.pathname === "/inscription") {
    return <Navigate to="/" replace />;
  }

  const go = (view, id = null, prefill = null) => {
    navigate(pathForView(view, id), prefill ? { state: { prefill } } : undefined);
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
  const createClientFromEditor = async (c) => {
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
    // On relance l'erreur (comme saveDevis) : c'est l'éditeur qui l'affiche.
    // Sinon un échec (409, 422…) est avalé et l'UI annonce un faux succès.
    if (f.id) {
      const updated = await api.factures.update(f);
      setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
      return updated;
    }
    const created = await api.factures.create(f);
    setFactures(prev => [created, ...prev]);
    return created;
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
  const createAvoir = async (factureId) => {
    const result = await api.factures.createAvoir(factureId);
    setFactures(prev => {
      const next = result.originalStatus
        ? prev.map(f => f.id === result.originalId ? { ...f, status: result.originalStatus } : f)
        : prev;
      return [result.avoir, ...next];
    });
    return result;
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
    }
  };
  const convertDevis = async (id) => {
    const result = await api.devis.bulkConvert([id]);
    bulkConvertResult(result.results);
    return result;
  };
  const uploadDevisAttachment = async (devisId, payload) => {
    const att = await api.devis.attachments.upload(devisId, payload);
    setDevis(prev => prev.map(d => d.id === devisId ? { ...d, attachments: [...(d.attachments || []), att] } : d));
    return att;
  };
  const deleteDevisAttachment = async (devisId, attachmentId) => {
    await api.devis.attachments.remove(devisId, attachmentId);
    setDevis(prev => prev.map(d => d.id === devisId ? { ...d, attachments: (d.attachments || []).filter(a => a.id !== attachmentId) } : d));
  };

  if (loading) {
    return (
      <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
        <AppLoader />
      </div>
    );
  }

  if (loadError) {
    return (
      <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", color: "var(--text-body)", fontFamily: "var(--font)", display: "grid", placeItems: "center", padding: 24 }}>
        <div role="alert" style={{ maxWidth: 420, textAlign: "center", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: "var(--text-strong)" }}>Impossible de charger vos données</div>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)", lineHeight: 1.5 }}>
            Vos données sont en sécurité, mais le serveur ne répond pas pour le moment.
            Vérifiez votre connexion puis réessayez.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => { setLoading(true); loadAll(); }}
              style={{ border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600, color: "#fff", background: "var(--accent-grad, var(--brand))", padding: "10px 22px", borderRadius: 12 }}
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={doLogout}
              style={{ cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 550, color: "var(--text-muted)", background: "transparent", border: "1px solid var(--chip-border, currentColor)", padding: "10px 18px", borderRadius: 12 }}
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  const page = () => {
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} clients={clients} devis={devis} factures={factures} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      case "suivi": return <SuiviFinancier go={go} clients={clients} devis={devis} factures={factures} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onConvertDevis={convertDevis} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} toast={toast} />;
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} onAdd={addClient} onDelete={deleteClient} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} onUpdate={updateClient} onDelete={deleteClient} toast={toast} />;
      case "devis": return <DocList kind="devis" go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "devis-new": return <DevisEditor go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} onAiDraftUsed={markAiDraftUsed} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} />;
      case "devis-edit": return <DevisEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} onSave={saveDevis} onDelete={deleteDevis} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} />;
      case "factures": return <DocList kind="factures" go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} toast={toast} />;
      case "facture-new": return <FactureEditor go={go} toast={toast} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} />;
      case "facture-edit": return <FactureEditor go={go} toast={toast} id={route.id} clients={clients} devis={devis} factures={factures} onSave={saveFacture} onDelete={deleteFacture} onCreateAvoir={createAvoir} />;
      case "apparence": return <Apparence user={user} documentSettings={documentSettings} onDocumentSettingsUpdate={updateDocumentSettings} toast={toast} />;
      case "settings": return <Settings user={user} onUserUpdate={setUser} onLogout={logout} toast={toast} go={go} />;
      case "assistant": return <Assistant go={go} onCreateClient={createClientFromAssistant} toast={toast} />;
      // Protection visuelle : un non-administrateur est renvoyé au tableau de
      // bord. La sécurité réelle reste assurée côté Fastify (requireAdmin).
      case "admin": return user.role === "ADMIN"
        ? <Admin user={user} toast={toast} />
        : <Dashboard go={go} clients={clients} devis={devis} factures={factures} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      default: return <Dashboard go={go} clients={clients} devis={devis} factures={factures} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
    }
  };

  const isEditorView = EDITOR_VIEWS.includes(route.view);

  return (
    <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", color: "var(--text-body)", fontFamily: "var(--font)" }}>
      <div className="aurora" />

      <div style={{ display: "flex", height: "100vh", overflow: "hidden", position: "relative", zIndex: 1 }}>
        {!isEditorView && (
          <Sidebar view={route.view} go={go} user={user} onLogout={logout} rail={rail} onToggleRail={() => setRail(r => !r)} />
        )}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
          {!isEditorView && (
            <Topbar title={title} sub={sub} dark={dark} setDark={setDark} go={go} rail={rail} onExpandRail={() => setRail(false)} />
          )}
          <main style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
            {page()}
          </main>
        </div>
      </div>

      {!isEditorView && (
        <MobileTabBar view={route.view} go={go} />
      )}

      <AppToast
        message={toastMsg}
        tone={toastMsg?.startsWith("Erreur") ? "danger" : "success"}
        onDismiss={() => setToastMsg(null)}
      />
    </div>
  );
}
