// Correspondance écran <-> URL, extraite d'App.jsx pour être testable.
// Chaque écran a une URL : deep links, bouton retour et partage fonctionnent.

export const EDITOR_VIEWS = ["devis-new", "devis-edit", "facture-new", "facture-edit"];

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

export function pathForView(view, id = null) {
  const entry = VIEW_PATHS[view];
  if (!entry) return "/";
  return typeof entry === "function" ? entry(id) : entry;
}

export function routeFromPath(pathname) {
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
