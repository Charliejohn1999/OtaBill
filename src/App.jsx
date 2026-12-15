import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, setToken, onAuthError } from "./utils/api";
import { EDITOR_VIEWS, pathForView, routeFromPath } from "./utils/routing";
import { draftToPrefill, OAUTH_AUTHORIZE_PATH, proposalFromLocation, rememberReturnPath, takeReturnPath } from "./utils/deepLinks";
import { normalizeDocumentSettings } from "./utils/documentSettings";
import { purgeLegacySensitiveStorage } from "./utils/privacyStorage";
import { ClientLogosProvider } from "./components/ClientLogo";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { MobileTabBar } from "./components/MobileTabBar";
import { AppToast } from "./components/AppToast";
import { AppLoader } from "./components/AppLoader";
import { ResourceErrorState } from "./components/ResourceErrorState";
import { CurrencyConfirmModal } from "./modals/CurrencyConfirmModal";
import { linkInvoices, unlinkInvoices } from "./utils/quoteInvoice";
import { Dashboard } from "./pages/Dashboard";
import {
  formatResourceErrorTitle,
  getViewResourceGate,
  useInitialData,
} from "./hooks/useInitialData";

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
  oauthConsent: () => import("./pages/OAuthConsent"),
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
const OAuthConsent = lazyPage(pageLoaders.oauthConsent, "OAuthConsent");
const ANONYMOUS_PAGES = new Set(["landing", "login", "register"]);

// Bouton d'en-tête : seulement sur les pages sans action principale propre
// (les listes et la fiche client ont déjà « Nouveau … » dans leur barre).
const TOPBAR_CTA = {
  dashboard: { label: "Nouveau devis", view: "devis-new" },
  suivi: { label: "Nouveau devis", view: "devis-new" },
  assistant: null,
};

const TITLES = {
  dashboard: ["À traiter"],
  suivi: ["Suivi financier"],
  clients: ["Clients"],
  client: ["Fiche client"],
  devis: ["Devis"],
  "devis-new": ["Nouveau devis"],
  "devis-edit": ["Modifier le devis"],
  factures: ["Factures"],
  "facture-new": ["Nouvelle facture"],
  "facture-edit": ["Modifier la facture"],
  apparence: ["Apparence"],
  settings: ["Réglages"],
  assistant: ["Otarie IA"],
  admin: ["Administration"],
};

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => {
    // Sombre par défaut pour tout le monde : la préférence est relue sous une
    // nouvelle clé, pour que l'ancien choix « clair » ne s'applique plus.
    const stored = localStorage.getItem("otabill_theme");
    return stored !== "light";
  });
  const [user, setUser] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  // Confirmation de la devise remise à plus tard : seulement pour cette ouverture.
  const [currencyPromptSnoozed, setCurrencyPromptSnoozed] = useState(false);
  const [routeResourceLoading, setRouteResourceLoading] = useState(false);

  // La route est dérivée de l'URL ; le prefill (données non sérialisables
  // dans l'URL : brouillon IA, pré-remplissage) transite par location.state.
  const route = useMemo(
    () => ({ ...routeFromPath(location.pathname), prefill: location.state?.prefill ?? null }),
    [location.pathname, location.state],
  );

  const {
    clients,
    devis,
    factures,
    documentSettings,
    dashboardSummary,
    pageCursors,
    resources,
    initialLoading,
    allResourcesFailed,
    loadingMore,
    loadInitialData,
    retryResources,
    refreshDashboard,
    resetData,
    isCurrentSession,
    setClients,
    setDevis,
    setFactures,
    setDocumentSettings,
    mergeDocs,
    loadMoreResource,
  } = useInitialData({ onToast: setToastMsg });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("otabill_theme", dark ? "dark" : "light");
    localStorage.removeItem("otabill_dark");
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
    setCurrencyPromptSnoozed(false);
    resetData();
  }, [resetData]);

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

  useEffect(() => {
    api.auth.me().then((u) => {
      setUser(u);
      setAuthChecking(false);
      void loadInitialData();
    }).catch(() => {
      clearLocalSession();
      setAuthChecking(false);
    });
  }, [clearLocalSession, loadInitialData]);

  // Préchargement en tâche de fond une fois connecté et les données chargées :
  // pages de l'app et pdf.js (aperçus des éditeurs).
  useEffect(() => {
    if (!user || initialLoading || allResourcesFailed) return undefined;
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
  }, [user, initialLoading, allResourcesFailed]);

  // Destination après connexion : la page demandée avant l'écran de connexion
  // (demande d'une application, lien de proposition), sinon l'accueil. Elle
  // est figée ici pour que la redirection des écrans d'auth vise la même.
  const returnPathRef = useRef(null);
  const login = (u) => {
    returnPathRef.current = takeReturnPath();
    setUser(u);
    void loadInitialData();
    navigate(returnPathRef.current || "/", { replace: true });
  };

  // Retour après une connexion qui recharge la page (Google) : la demande
  // mémorisée avant l'écran de connexion est reprise une fois le compte connu.
  useEffect(() => {
    if (!user) return;
    const back = takeReturnPath();
    if (back) navigate(back, { replace: true });
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lien de proposition (préparée par une application connectée) : l'URL est
  // traduite en pré-remplissage de l'éditeur, puis nettoyée. Rien n'est créé.
  useEffect(() => {
    const proposal = user ? proposalFromLocation(location.pathname, location.search) : null;
    if (!proposal) return undefined;
    if (proposal.type === "prefill") {
      navigate(location.pathname, { replace: true, state: { prefill: proposal.prefill } });
      return undefined;
    }
    let cancelled = false;
    api.ai.getDraft(proposal.draftId).then((draft) => {
      if (cancelled) return;
      const prefill = draftToPrefill(draft, proposal.clientId);
      if (!prefill) throw new Error("brouillon illisible");
      navigate(location.pathname, { replace: true, state: { prefill } });
    }).catch(() => {
      if (cancelled) return;
      setToastMsg("Erreur : ce brouillon est introuvable ou a déjà été supprimé.");
      navigate(location.pathname, { replace: true });
    });
    return () => { cancelled = true; };
  }, [user, location.pathname, location.search]); // eslint-disable-line react-hooks/exhaustive-deps
  const logout = doLogout;

  useEffect(() => {
    const [viewTitle] = TITLES[route.view] || [];
    document.title = viewTitle ? `${viewTitle} — OtaBill` : "OtaBill — Devis & Factures IA";
  }, [route.view]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // A cursor page deliberately contains only the most recent records. Resolve
  // deep links by id so bookmarked/emailed URLs keep working for older data.
  const deepLinkResourceReady = route.view === "client"
    ? resources.clients.status === "ready"
    : route.view === "devis-edit"
      ? resources.devis.status === "ready"
      : route.view === "facture-edit"
        ? resources.factures.status === "ready"
        : false;

  useEffect(() => {
    const target = route.view === "client"
      ? { resource: "clients", items: clients, setter: setClients, fallback: "clients" }
      : route.view === "devis-edit"
        ? { resource: "devis", items: devis, setter: setDevis, fallback: "devis" }
        : route.view === "facture-edit"
          ? { resource: "factures", items: factures, setter: setFactures, fallback: "factures" }
          : null;

    if (!user || initialLoading || !route.id || !target || !deepLinkResourceReady || target.items.some((item) => item.id === route.id)) {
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
  }, [deepLinkResourceReady, initialLoading, navigate, route.id, route.view, user]);

  // Facture ouverte depuis un devis accepté (tableau de bord) : le devis source
  // peut être hors de la page chargée, on le récupère pour la conversion.
  const sourceDevisId = route.view === "facture-new" ? route.prefill?.fromDevis : null;
  const devisResourceReady = resources.devis.status === "ready";
  useEffect(() => {
    if (!user || initialLoading || !devisResourceReady || !sourceDevisId || devis.some((item) => item.id === sourceDevisId)) return undefined;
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
  }, [devisResourceReady, initialLoading, sourceDevisId, user]);

  const anonymousFallback = (
    <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
      <AppLoader />
    </div>
  );

  if (!user) {
    // Session en cours de vérification (F5, lien direct) : on attend la
    // réponse de /auth/me au lieu de rediriger vers la connexion, sinon
    // l'utilisateur connecté perd la page qu'il rechargeait.
    if (authChecking) {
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
    // Demande de connexion d'une application ou lien de proposition : on
    // retient la page pour y revenir juste après la connexion.
    rememberReturnPath(location.pathname, location.search);
    return <Navigate to="/connexion" replace />;
  }

  // Un utilisateur connecté n'a rien à faire sur les écrans d'auth.
  if (location.pathname === "/connexion" || location.pathname === "/inscription") {
    return <Navigate to={returnPathRef.current || "/"} replace />;
  }

  // Demande de connexion d'une application : écran plein, hors de la coque.
  if (location.pathname === OAUTH_AUTHORIZE_PATH) {
    return (
      <Suspense fallback={anonymousFallback}>
        <OAuthConsent user={user} dark={dark} search={location.search} onLeave={() => navigate("/", { replace: true })} />
      </Suspense>
    );
  }

  const go = (view, id = null, prefill = null) => {
    navigate(pathForView(view, id), prefill ? { state: { prefill } } : undefined);
  };
  const toast = (m) => { setToastMsg(m); };
  // L'accueil porte sa propre salutation : l'en-tête n'y affiche que la date.
  const shownView = route.view === "admin" && user?.role !== "ADMIN" ? "dashboard" : route.view;
  const title = shownView === "dashboard"
    ? new Intl.DateTimeFormat("fr-CH", { weekday: "long", day: "numeric", month: "long" }).format(new Date()).replace(/^./, (c) => c.toUpperCase())
    : (TITLES[shownView] || [""])[0];
  const todoSummary = dashboardSummary?.todo;
  const sidebarCounts = dashboardSummary ? {
    todo: todoSummary ? todoSummary.overdueCount + todoSummary.expiringCount + todoSummary.toInvoiceCount + (todoSummary.undeliveredCount || 0) : 0,
    overdue: dashboardSummary.overdueCount || 0,
    toInvoice: todoSummary?.toInvoiceCount || 0,
    sent: (dashboardSummary.devis || []).find((g) => g.status === "SENT")?.count || 0,
  } : null;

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
  const replaceClient = (updated) => {
    setClients(prev => prev.map(x => x.id === updated.id ? updated : x));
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
  };
  const deleteDevis = async (id) => {
    await api.devis.remove(id);
    setDevis(prev => prev.filter(x => x.id !== id));
    void refreshDashboard();
  };
  const sendDevis = async (id, payload) => {
    const result = await api.devis.send(id, payload);
    setDevis(prev => prev.map(x => x.id === result.devis.id ? result.devis : x));
    void refreshDashboard();
    return result;
  };
  const reopenDevis = async (id, expectedVersion) => {
    const reopened = await api.devis.reopen(id, expectedVersion);
    setDevis(prev => prev.map(x => x.id === reopened.id ? reopened : x));
    void refreshDashboard();
    return reopened;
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
      // Les devis ignorés (envoyés, acceptés, facturés) restent dans la liste.
      const idSet = new Set(ids);
      const kept = new Set(result.skipped || []);
      setDevis(prev => prev.filter(x => !idSet.has(x.id) || kept.has(x.number)));
    }
    return result;
  };
  const bulkDeleteFactures = async (ids) => {
    const result = await api.factures.bulkDelete(ids);
    if (result.deleted > 0) {
      const idSet = new Set(ids);
      setFactures(prev => prev.filter(x => !idSet.has(x.id)));
      // Leurs devis redeviennent « à facturer » sans attendre un rechargement.
      setDevis(prev => unlinkInvoices(prev, ids));
    }
    return result;
  };

  const saveFacture = async (f) => {
    // On relance l'erreur (comme saveDevis) : c'est l'éditeur qui l'affiche.
    // Sinon un échec (409, 422…) est avalé et l'UI annonce un faux succès.
    if (f.id) {
      const updated = await api.factures.update(f);
      setFactures(prev => prev.map(x => x.id === updated.id ? updated : x));
      setDevis(prev => linkInvoices(prev, [updated]));
      void refreshDashboard();
      return updated;
    }
    const created = await api.factures.create(f);
    setFactures(prev => [created, ...prev]);
    setDevis(prev => linkInvoices(prev, [created]));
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
  const issueFacture = async (id, expectedVersion) => {
    const issued = await api.factures.issue(id, expectedVersion);
    setFactures(prev => prev.map(x => x.id === issued.id ? issued : x));
    setDevis(prev => linkInvoices(prev, [issued]));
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
    await api.factures.remove(id);
    setFactures(prev => prev.filter(x => x.id !== id));
    setDevis(prev => unlinkInvoices(prev, [id]));
    void refreshDashboard();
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
      setDevis(prev => linkInvoices(prev, newFactures));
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

  if (initialLoading) {
    return (
      <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", fontFamily: "var(--font)" }}>
        <AppLoader />
      </div>
    );
  }

  if (allResourcesFailed) {
    return (
      <div data-theme={dark ? "dark" : "light"}>
        <ResourceErrorState
          fullScreen
          onRetry={() => { void loadInitialData(); }}
          secondaryAction={{ label: "Se déconnecter", onClick: doLogout }}
        />
      </div>
    );
  }

  const renderDashboard = () => (
    <Dashboard
      go={go}
      clients={clients}
      devis={devis}
      factures={factures}
      summary={dashboardSummary}
      summaryError={resources.dashboard.error}
      summaryLoading={resources.dashboard.status === "loading"}
      onRetrySummary={() => { void refreshDashboard(); }}
      user={user}
      onUpdateFactureStatus={updateFactureStatus}
      toast={toast}
    />
  );

  const page = () => {
    if (routeResourceLoading) return <AppLoader />;
    const effectiveView = route.view === "admin" && user.role !== "ADMIN"
      ? "dashboard"
      : Object.prototype.hasOwnProperty.call(TITLES, route.view)
        ? route.view
        : "dashboard";

    if (effectiveView !== "dashboard") {
      const gate = getViewResourceGate(effectiveView, resources);
      if (gate.status === "error") {
        return (
          <ResourceErrorState
            title={formatResourceErrorTitle(gate.failedKeys)}
            description="Vos données sont en sécurité, mais cette section ne répond pas pour le moment. Les autres espaces restent accessibles."
            detail={gate.errorMessage}
            retrying={gate.retrying}
            onRetry={() => { void retryResources(gate.failedKeys); }}
          />
        );
      }
      if (gate.status === "loading") return <AppLoader />;
    }

    switch (effectiveView) {
      case "dashboard": return renderDashboard();
      case "suivi": return (
        <SuiviFinancier
          go={go}
          clients={clients}
          devis={devis}
          factures={factures}
          summary={dashboardSummary}
          summaryError={resources.dashboard.error}
          summaryLoading={resources.dashboard.status === "loading"}
          onRetrySummary={() => { void refreshDashboard(); }}
          user={user}
          onUpdateDevisStatus={updateDevisStatus}
          onUpdateFactureStatus={updateFactureStatus}
          onConvertDevis={convertDevis}
          onMergeDocs={mergeDocs}
          onUploadAttachment={uploadDevisAttachment}
          onDeleteAttachment={deleteDevisAttachment}
          toast={toast}
        />
      );
      case "clients": return <Clients go={go} clients={clients} devis={devis} factures={factures} user={user} onAdd={addClient} onDelete={deleteClient} hasMore={Boolean(pageCursors.clients)} onLoadMore={() => loadMoreResource("clients")} loadingMore={loadingMore === "clients"} toast={toast} />;
      case "client": return <ClientDetail id={route.id} go={go} clients={clients} devis={devis} factures={factures} user={user} onUpdate={updateClient} onLogoChange={replaceClient} onDelete={deleteClient} toast={toast} />;
      case "devis": return <DocList key="devis-list" kind="devis" onMergeDocs={(items) => mergeDocs("devis", items)} initialTab={route.prefill?.tab} go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} hasMore={Boolean(pageCursors.devis)} onLoadMore={() => loadMoreResource("devis")} loadingMore={loadingMore === "devis"} toast={toast} />;
      // Clé par route : passer d'un document à sa copie (ou à un autre)
      // remonte l'éditeur au lieu de garder l'état du précédent.
      case "devis-new": return <DevisEditor key={`devis-new-${location.key}`} go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveDevis} onSend={sendDevis} onDelete={deleteDevis} onUpdateStatus={updateDevisStatus} onReopen={reopenDevis} onAiDraftUsed={markAiDraftUsed} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} onUpdateClient={updateClient} />;
      case "devis-edit": return <DevisEditor key={`devis-edit-${route.id}`} go={go} toast={toast} id={route.id} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveDevis} onSend={sendDevis} onDelete={deleteDevis} onUpdateStatus={updateDevisStatus} onReopen={reopenDevis} onUploadAttachment={uploadDevisAttachment} onDeleteAttachment={deleteDevisAttachment} onCreateClient={createClientFromEditor} onUpdateClient={updateClient} />;
      case "factures": return <DocList key="factures-list" kind="factures" onMergeDocs={(items) => mergeDocs("factures", items)} initialTab={route.prefill?.tab} go={go} devis={devis} factures={factures} clients={clients} onDeleteDevis={deleteDevis} onDeleteFacture={deleteFacture} onUpdateDevisStatus={updateDevisStatus} onUpdateFactureStatus={updateFactureStatus} onBulkDevisUpdate={bulkDevisUpdate} onBulkFactureUpdate={bulkFactureUpdate} onBulkConvertResult={bulkConvertResult} onBulkDeleteDevis={bulkDeleteDevis} onBulkDeleteFactures={bulkDeleteFactures} hasMore={Boolean(pageCursors.factures)} onLoadMore={() => loadMoreResource("factures")} loadingMore={loadingMore === "factures"} toast={toast} />;
      case "facture-new": return <FactureEditor key={`facture-new-${location.key}`} go={go} toast={toast} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveFacture} onIssue={issueFacture} onSend={sendFacture} onDelete={deleteFacture} onUpdateStatus={updateFactureStatus} onUpdateClient={updateClient} onMergeDevis={(items) => mergeDocs("devis", items)} />;
      case "facture-edit": return <FactureEditor key={`facture-edit-${route.id}`} go={go} toast={toast} id={route.id} prefill={route.prefill} clients={clients} devis={devis} factures={factures} user={user} documentSettings={documentSettings} onSave={saveFacture} onIssue={issueFacture} onSend={sendFacture} onDelete={deleteFacture} onCreateAvoir={createAvoir} onUpdateStatus={updateFactureStatus} onUpdateClient={updateClient} />;
      case "apparence": return <Apparence documentSettings={documentSettings} onDocumentSettingsUpdate={updateDocumentSettings} toast={toast} />;
      case "settings": return <Settings user={user} onUserUpdate={(next) => { if (isCurrentSession()) setUser(next); }} onLogout={logout} toast={toast} go={go} />;
      case "assistant": return <Assistant key={`assistant-${location.key}`} go={go} user={user} prefill={route.prefill} />;
      // Protection visuelle : un non-administrateur est renvoyé au tableau de
      // bord. La sécurité réelle reste assurée côté Fastify (requireAdmin).
      case "admin": return <Admin user={user} toast={toast} />;
      default: return renderDashboard();
    }
  };

  const isEditorView = EDITOR_VIEWS.includes(route.view);

  return (
    <ClientLogosProvider clients={clients} onClientChange={replaceClient}>
    <div data-theme={dark ? "dark" : "light"} style={{ minHeight: "100vh", background: "var(--bg-app)", color: "var(--text-body)", fontFamily: "var(--font)" }}>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden", position: "relative", zIndex: 1 }}>
        {!isEditorView && (
          <Sidebar view={route.view} go={go} user={user} onLogout={logout} counts={sidebarCounts} />
        )}
        <div className={"shell-panel" + (isEditorView ? " shell-panel--editor" : "")}>
          {!isEditorView && (
            <Topbar title={title} quiet={shownView === "dashboard"} dark={dark} setDark={setDark} go={go} cta={TOPBAR_CTA[shownView] || null} />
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

      {user.currencyConfirmed === false && !currencyPromptSnoozed && (
        <CurrencyConfirmModal
          user={user}
          documents={[...devis, ...factures]}
          onConfirmed={(next) => { if (isCurrentSession()) setUser(next); }}
          onLater={() => setCurrencyPromptSnoozed(true)}
        />
      )}

      <AppToast
        message={toastMsg}
        tone={toastMsg?.startsWith("Erreur") ? "danger" : "success"}
        onDismiss={() => setToastMsg(null)}
      />
    </div>
    </ClientLogosProvider>
  );
}

