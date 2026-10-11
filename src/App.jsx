import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, setToken, onAuthError } from "./utils/api";
import { EDITOR_VIEWS, pathForView, routeFromPath } from "./utils/routing";
import { normalizeDocumentSettings } from "./utils/documentSettings";
import { purgeLegacySensitiveStorage } from "./utils/privacyStorage";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { MobileTabBar } from "./components/MobileTabBar";
import { AppToast } from "./components/AppToast";
import { AppLoader } from "./components/AppLoader";
import { Dashboard } from "./pages/Dashboard";

// Pages chargées à la demande : le bundle initial ne contient plus la page
// d'accueil publique (et sa librairie d'animation), les éditeurs, l'admin…
// Une fois connecté, elles sont préchargées en tâche de fond (voir plus bas)
// pour que la navigation reste instantanée.
const pageLoaders = {
  landing: () => import("./pages/LandingPage"),
  login: () => import("./pages/LoginPage"),
  // Tant que le parcours produit d'inscription n'est pas lancé, la SPA expose
  // uniquement l'écran fermé et le backend reste fermé par défaut.
  register: () => import("./pages/RegisterClosed"),
  clients: () => import("./pages/Clients"),
  docList: () => import("./pages/DocList"),
  devisEditor: () => import("./pages/DevisEditor"),
  factureEditor: () => import("./pages/FactureEditor"),
  assistant: () => import("./pages/Assistant"),
  settings: () => import("./pages/Settings"),
  apparence: () => import("./pages/Apparence"),
  suivi: () => import("./pages/SuiviFinancier"),
  admin: () => import("./pages/Admin"),
};
const lazyPage = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const LandingPage = lazyPage(pageLoaders.landing, "LandingPage");
const LoginPage = lazyPage(pageLoaders.login, "LoginPage");
const RegisterClosed = lazyPage(pageLoaders.register, "RegisterClosed");
const Clients = lazyPage(pageLoaders.clients, "Clients");
const ClientDetail = lazyPage(pageLoaders.clients, "ClientDetail");
const DocList = lazyPage(pageLoaders.docList, "DocList");
const DevisEditor = lazyPage(pageLoaders.devisEditor, "DevisEditor");
const FactureEditor = lazyPage(pageLoaders.factureEditor, "FactureEditor");
const Assistant = lazyPage(pageLoaders.assistant, "Assistant");
const Settings = lazyPage(pageLoaders.settings, "Settings");
const Apparence = lazyPage(pageLoaders.apparence, "Apparence");
const SuiviFinancier = lazyPage(pageLoaders.suivi, "SuiviFinancier");
const Admin = lazyPage(pageLoaders.admin, "Admin");
const ANONYMOUS_PAGES = new Set(["landing", "login", "register"]);

// Bouton d'en-tête : seulement sur les pages sans action principale propre
// (les listes et la fiche client ont déjà « Nouveau … » dans leur barre).
const TOPBAR_CTA = {
  dashboard: { label: "Nouveau devis", view: "devis-new" },
  suivi: { label: "Nouveau devis", view: "devis-new" },
};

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

const INITIAL_PAGE_SIZE = 50;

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
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [pageCursors, setPageCursors] = useState({ clients: null, devis: null, factures: null });
  const [loadingMore, setLoadingMore] = useState(null);
  const [routeResourceLoading, setRouteResourceLoading] = useState(false);
  const [documentSettings, setDocumentSettings] = useState(() => normalizeDocumentSettings());

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("otabill_dark", String(dark));
  }, [dark]);

  useEffect(() => { purgeLegacySensitiveStorage(); }, []);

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
      const [c, d, f, ds, summary] = await Promise.all([
        api.clients.listPage({ limit: INITIAL_PAGE_SIZE }),
        api.devis.listPage({ limit: INITIAL_PAGE_SIZE }),
        api.factures.listPage({ limit: INITIAL_PAGE_SIZE }),
        api.settings.documents.get(),
        api.dashboard.summary(),
      ]);
      setClients(c.items);
      setDevis(d.items);
      setFactures(f.items);
      setPageCursors({ clients: c.nextCursor, devis: d.nextCursor, factures: f.nextCursor });
      setDashboardSummary(summary);
      setDocumentSettings(normalizeDocumentSettings(ds));
    } catch (err) {
      // Sans cet état, un backend indisponible affiche une app vide et
      // l'utilisateur croit avoir perdu ses données.
      console.error("Failed to load data:", err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      setDashboardSummary(await api.dashboard.summary());
    } catch (error) {
      console.error("Dashboard summary refresh failed:", error);
    }
  }, []);

  // Ajoute des documents chargés à part (onglet filtré, page suivante) sans
  // doublon, en gardant l'ordre serveur : création la plus récente d'abord.
  const upsertDocs = (current, items) => {
    const byId = new Map(current.map((item) => [item.id, item]));
    for (const item of items) byId.set(item.id, item);
    const merged = [...byId.values()];
    if (merged.every((item) => item.createdAt)) merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return merged;
  };
  const mergeDocs = (kind, items) => {
    if (!items?.length) return;
    (kind === "devis" ? setDevis : setFactures)((current) => upsertDocs(current, items));
  };

  const loadMoreResource = useCallback(async (resource) => {
    const cursor = pageCursors[resource];
    if (!cursor || loadingMore) return;
    setLoadingMore(resource);
    try {
      const page = await api[resource].listPage({ limit: INITIAL_PAGE_SIZE, cursor });
      const setter = resource === "clients" ? setClients : resource === "devis" ? setDevis : setFactures;
      setter((current) => {
        if (resource !== "clients") return upsertDocs(current, page.items);
        const known = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !known.has(item.id))];
      });
      setPageCursors((current) => ({ ...current, [resource]: page.nextCursor }));
    } catch (error) {
      setToastMsg("Erreur : " + (error.message || "chargement de la page suivante impossible"));
    } finally {
      setLoadingMore(null);
    }
  }, [loadingMore, pageCursors]);

  useEffect(() => {
    api.auth.me().then((u) => {
      setUser(u);
      loadAll();
    }).catch(() => {
      clearLocalSession();
      setLoading(false);
    });
  }, [clearLocalSession, loadAll]);

  // Préchargement en tâche de fond une fois connecté et les données chargées :
  // pages de l'app et pdf.js (aperçus des éditeurs).
  useEffect(() => {
    if (!user || loading) return undefined;
    const run = () => {
      for (const [name, load] of Object.entries(pageLoaders)) {
        if (!ANONYMOUS_PAGES.has(name)) load().catch(() => {});
      }
      import("./utils/pdfRaster").then((m) => m.preloadPdfjs()).catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(run, 1500);
    return () => clearTimeout(timer);
  }, [user, loading]);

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

  // A cursor page deliberately contains only the most recent records. Resolve
  // deep links by id so bookmarked/emailed URLs keep working for older data.
  useEffect(() => {
    const target = route.view === "client"
      ? { resource: "clients", items: clients, setter: setClients, fallback: "clients" }
      : route.view === "devis-edit"
        ? { resource: "devis", items: devis, setter: setDevis, fallback: "devis" }
        : route.view === "facture-edit"
          ? { resource: "factures", items: factures, setter: setFactures, fallback: "factures" }
          : null;

    if (!user || !route.id || !target || target.items.some((item) => item.id === route.id)) {
      setRouteResourceLoading(false);
      return undefined;
    }

    let cancelled = false;
    setRouteResourceLoading(true);
    void api[target.resource].get(route.id).then(async (item) => {
      let relatedClient = null;
      if (item.clientId && !clients.some((client) => client.id === item.clientId)) {
        relatedClient = await api.clients.get(item.clientId);
      }
      if (cancelled) return;
      target.setter((current) => current.some((entry) => entry.id === item.id) ? current : [item, ...current]);
      if (relatedClient) setClients((current) => current.some((entry) => entry.id === relatedClient.id) ? current : [relatedClient, ...current]);
    }).catch((error) => {
      if (!cancelled) {
        setToastMsg(`Erreur : ${error.message || "ressource introuvable"}`);
        navigate(pathForView(target.fallback), { replace: true });
      }
    }).finally(() => {
      if (!cancelled) setRouteResourceLoading(false);
    });

    return () => { cancelled = true; };
    // Lists are intentionally snapshots here: rerunning when the fetched item
    // is inserted would cancel the related-client request mid-flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, route.id, route.view, user]);

  // Facture ouverte depuis un devis accepté (tableau de bord) : le devis source
  // peut être hors de la page chargée, on le récupère pour la conversion.
  const sourceDevisId = route.view === "facture-new" ? route.prefill?.fromDevis : null;
  useEffect(() => {
    if (!user || !sourceDevisId || devis.some((item) => item.id === sourceDevisId)) return undefined;
    let cancelled = false;
    void api.devis.get(sourceDevisId).then(async (item) => {
      const relatedClient = item.clientId && !clients.some((client) => client.id === item.clientId)
        ? await api.clients.get(item.clientId)
        : null;
      if (cancelled) return;
      setDevis((current) => current.some((entry) => entry.id === item.id) ? current : [item, ...current]);
      if (relatedClient) setClients((current) => current.some((entry) => entry.id === relatedClient.id) ? current : [relatedClient, ...current]);
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceDevisId, user]);

  const anonymousFallback = (
    <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
      <AppLoader />
    </div>
  );

  if (!user) {
    // Session en cours de vérification (F5, lien direct) : on attend la
    // réponse de /auth/me au lieu de rediriger vers la connexion, sinon
    // l'utilisateur connecté perd la page qu'il rechargeait.
    if (loading) {
      return (
        <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
          <AppLoader />
        </div>
      );
    }
    // Les liens de réinitialisation/vérification d'email atterrissent sur
    // l'écran de connexion, quel que soit le chemin d'origine.
    const hasAuthToken = /[?&](reset_token|verify_token)=/.test(location.search);
    if (hasAuthToken && location.pathname !== "/connexion") {
      return <Navigate to={`/connexion${location.search}`} replace />;
    }
    if (location.pathname === "/connexion") {
      return <Suspense fallback={anonymousFallback}><LoginPage onLogin={login} onGoRegister={() => navigate("/inscription")} dark={dark} setDark={setDark} /></Suspense>;
    }
    if (location.pathname === "/inscription") {
      // Inscription bloquée tant que le paiement n'est pas branché.
      return <Suspense fallback={anonymousFallback}><RegisterClosed onGoLogin={() => navigate("/connexion")} onGoLanding={() => navigate("/")} /></Suspense>;
    }
    if (location.pathname === "/") {
      return <Suspense fallback={anonymousFallback}><LandingPage onGoLogin={() => navigate("/connexion")} onGoRegister={() => navigate("/inscription")} /></Suspense>;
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
      void refreshDashboard();
      return created;
    } catch (err) { toast("Erreur : " + err.message); throw err; }
  };
  const createClientFromEditor = async (c) => {
    const created = await api.clients.create(c);
    setClients(prev => [created, ...prev]);
    void refreshDashboard();
    return created;
  };
  const updateClient = async (c) => {
    try {
      const updated = await api.clients.update(c);
      setClients(prev => prev.map(x => x.id === updated.id ? updated : x));
      return updated;
    } catch (err) { toast("Erreur : " + err.message); throw err; }
  };
  const deleteClient = async (id) => {
    try {
      await api.clients.remove(id);
      setClients(prev => prev.filter(x => x.id !== id));
      void refreshDashboard();
    } catch (err) { toast("Erreur : " + err.message); throw err; }
  };

  const saveDevis = async (d) => {
    try {
      if (d.id) {
        const updated = await api.devis.update(d);
        setDevis(prev => prev.map(x => x.id === updated.id ? updated : x));
        void refreshDashboard();
        return updated;
      }
      const created = await api.devis.create(d);
      setDevis(prev => [created, ...prev]);
      void refreshDashboard();
      return created;
    } catch (err) { throw err; }
  };
  const deleteDevis = async (id) => {
    try {
      await api.devis.remove(id);
      setDevis(prev => prev.filter(x => x.id !== id));
      void refreshDashboard();
    } catch (err) { throw err; }
  };
  const sendDevis = async (id, payload) => {
    const result = await api.devis.send(id, payload);
    setDevis(prev => prev.map(x => x.id === result.devis.id ? result.devis : x));
    void refreshDashboard();
    return result;
  };
  const updateDevisStatus = async (id, newStatus) => {
    const result = await api.devis.bulkStatus([id], newStatus);
    if (result.updated?.length) {
      setDevis(prev => prev.map(x => x.id === result.updated[0].id ? result.updated[0] : x));
      void refreshDashboard();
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
      void refreshDashboard();
      return updated;
    }
    const created = await api.factures.create(f);
    setFactures(prev => [created, ...prev]);
    void refreshDashboard();
    return created;
  };
  const updateFactureStatus = async (id, data) => {
    try {
      const current = factures.find(f => f.id === id);
      const updated = data.status === "payée"
        ? (await api.factures.pay(id, { ...data, expectedVersion: current?.version })).facture
        : await api.factures.updateStatus(id, { ...data, expectedVersion: current?.version });
      setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
      void refreshDashboard();
      return updated;
    } catch (err) {
      toast("Erreur : " + (err.message || "Mise a jour du statut impossible"));
      throw err;
    }
  };
  const issueFacture = async (id) => {
    const issued = await api.factures.issue(id);
    setFactures(prev => prev.map(x => x.id === issued.id ? issued : x));
    void refreshDashboard();
    return issued;
  };
  const updateDocumentSettings = async (data) => {
    const updated = await api.settings.documents.update(data);
    setDocumentSettings(normalizeDocumentSettings(updated));
    return updated;
  };
  const markAiDraftUsed = async (draftId, devisId = null) => {
    if (!draftId) return null;
    return api.ai.markDraftUsed(draftId, devisId);
  };
  const createAvoir = async (factureId, payload) => {
    const result = await api.factures.createAvoir(factureId, payload);
    setFactures(prev => {
      const next = prev.map(f => f.id !== result.originalId ? f : result.original || (result.originalStatus
        ? { ...f, status: result.originalStatus, version: result.originalVersion } : f));
      return [result.avoir, ...next];
    });
    void refreshDashboard();
    return result;
  };
  const deleteFacture = async (id) => {
    try {
      await api.factures.remove(id);
      setFactures(prev => prev.filter(x => x.id !== id));
      void refreshDashboard();
    } catch (err) { throw err; }
  };
  const sendFacture = async (id, payload) => {
    // L'envoi est distinct de l'émission : le backend refuse un brouillon.
    const result = await api.factures.send(id, payload);
    setFactures(prev => prev.map(x => x.id === result.facture.id ? result.facture : x));
    void refreshDashboard();
    return result;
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
    // Factures déjà normalisées par api.devis.bulkConvert (mapFacture).
    const newFactures = results.filter(r => r.success && r.facture).map(r => r.facture);
    if (newFactures.length) {
      setFactures(prev => [...newFactures, ...prev]);
      void refreshDashboard();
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
    if (routeResourceLoading) return <AppLoader />;
    switch (route.view) {
      case "dashboard": return <Dashboard go={go} clients={clients} devis={devis} factures={factures} summary={dashboardSummary} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      case "suivi": return <SuiviFinancier go={go} clients={clients} devis={devis} factures={factures} summary={dashboardSummary} user={user} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onConvertDevis={convertDevis} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} toast={toast} />;
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} user={user} onAdd={addClient} onDelete={deleteClient} hasMore={Boolean(pageCursors.clients)} onLoadMore={() => loadMoreResource("clients")} loadingMore={loadingMore === "clients"} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} user={user} onUpdate={updateClient} onDelete={deleteClient} toast={toast} />;
      case "devis": return <DocList key="devis-list" kind="devis" onMergeDocs={(items) => mergeDocs("devis", items)} initialTab={route.prefill?.tab} go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} hasMore={Boolean(pageCursors.devis)} onLoadMore={() => loadMoreResource("devis")} loadingMore={loadingMore === "devis"} toast={toast} />;
      // Clé par route : passer d'un document à sa copie (ou à un autre)
      // remonte l'éditeur au lieu de garder l'état du précédent.
      case "devis-new": return <DevisEditor key={`devis-new-${location.key}`} go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveDevis} onSend={sendDevis} onDelete={deleteDevis} onUpdateStatus={updateDevisStatus} onAiDraftUsed={markAiDraftUsed} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} />;
      case "devis-edit": return <DevisEditor key={`devis-edit-${route.id}`} go={go} toast={toast} id={route.id} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveDevis} onSend={sendDevis} onDelete={deleteDevis} onUpdateStatus={updateDevisStatus} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} />;
      case "factures": return <DocList key="factures-list" kind="factures" onMergeDocs={(items) => mergeDocs("factures", items)} initialTab={route.prefill?.tab} go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} hasMore={Boolean(pageCursors.factures)} onLoadMore={() => loadMoreResource("factures")} loadingMore={loadingMore === "factures"} toast={toast} />;
      case "facture-new": return <FactureEditor key={`facture-new-${location.key}`} go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveFacture} onIssue={issueFacture} onSend={sendFacture} onDelete={deleteFacture} onUpdateStatus={updateFactureStatus} />;
      case "facture-edit": return <FactureEditor key={`facture-edit-${route.id}`} go={go} toast={toast} id={route.id} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveFacture} onIssue={issueFacture} onSend={sendFacture} onDelete={deleteFacture} onCreateAvoir={createAvoir} onUpdateStatus={updateFactureStatus} />;
      case "apparence": return <Apparence user={user} documentSettings={documentSettings} onDocumentSettingsUpdate={updateDocumentSettings} toast={toast} />;
      case "settings": return <Settings user={user} onUserUpdate={setUser} onLogout={logout} toast={toast} go={go} />;
      case "assistant": return <Assistant key={`assistant-${location.key}`} go={go} user={user} prefill={route.prefill} />;
      // Protection visuelle : un non-administrateur est renvoyé au tableau de
      // bord. La sécurité réelle reste assurée côté Fastify (requireAdmin).
      case "admin": return user.role === "ADMIN"
        ? <Admin user={user} toast={toast} />
        : <Dashboard go={go} clients={clients} devis={devis} factures={factures} summary={dashboardSummary} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
      default: return <Dashboard go={go} clients={clients} devis={devis} factures={factures} summary={dashboardSummary} user={user} onUpdateFactureStatus={updateFactureStatus} toast={toast} />;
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
            <Topbar title={title} sub={sub} dark={dark} setDark={setDark} go={go} rail={rail} onExpandRail={() => setRail(false)} cta={TOPBAR_CTA[route.view] || null} />
          )}
          <main style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
            <Suspense fallback={<div className="otb-page" aria-busy="true" />}>
              {page()}
            </Suspense>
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

