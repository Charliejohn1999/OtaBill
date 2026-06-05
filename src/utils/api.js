const API = import.meta.env.VITE_API_URL || "/api";

let _token = localStorage.getItem("otabill_token") || null;
let _onAuthError = null;

export function setToken(token) {
  _token = token;
  if (token) localStorage.setItem("otabill_token", token);
  else localStorage.removeItem("otabill_token");
}

export function getToken() {
  return _token;
}

export function onAuthError(cb) {
  _onAuthError = cb;
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (_token) headers["Authorization"] = "Bearer " + _token;

  const res = await fetch(API + path, { ...options, headers });

  if (res.status === 401) {
    setToken(null);
    if (_onAuthError) _onAuthError();
    throw new Error("Session expirée.");
  }

  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function mapClient(c) {
  return {
    id: c.id,
    name: c.name,
    type: c.type || "",
    contact: c.contact || "",
    email: c.email || "",
    phone: c.phone || "",
    city: c.city || "",
    color: c.color || "#5B57E0",
  };
}

function toApiClient(c) {
  return {
    name: c.name,
    type: c.type || null,
    contact: c.contact || null,
    email: c.email || null,
    phone: c.phone || null,
    city: c.city || null,
    color: c.color || null,
  };
}

function mapLine(l) {
  return {
    label: l.label,
    description: l.description || "",
    qty: Number(l.quantity),
    price: Number(l.unitPrice),
  };
}

function mapDevis(d) {
  return {
    id: d.number,
    _dbId: d.id,
    clientId: d.clientId,
    amount: d.amount,
    status: d.status,
    date: d.date || "",
    payment: d.payment || "",
    legal: d.legal || "",
    lines: (d.lines || []).map(mapLine),
  };
}

function toApiDevis(d) {
  return {
    number: d.id,
    status: d.status,
    amount: d.amount,
    date: d.date || null,
    payment: d.payment || null,
    legal: d.legal || null,
    selectedOptions: [],
    clientId: d.clientId,
    templateId: null,
    lines: (d.lines || []).map((l) => ({
      label: l.label,
      description: l.description || null,
      quantity: Number(l.qty),
      unitPrice: Number(l.price),
    })),
  };
}

function mapFacture(f) {
  return {
    id: f.number,
    _dbId: f.id,
    clientId: f.clientId,
    fromDevis: f.devis?.number || "",
    _devisDbId: f.devisId || null,
    amount: f.amount,
    status: f.status,
    date: f.date || "",
    due: f.due || "",
    payment: f.payment || "",
    legal: f.legal || "",
    lines: (f.lines || []).map(mapLine),
  };
}

function toApiFacture(f, devisDbId) {
  return {
    number: f.id,
    status: f.status,
    amount: f.amount,
    date: f.date || null,
    due: f.due || null,
    payment: f.payment || null,
    legal: f.legal || null,
    clientId: f.clientId,
    devisId: devisDbId || null,
    lines: (f.lines || []).map((l) => ({
      label: l.label,
      description: l.description || null,
      quantity: Number(l.qty),
      unitPrice: Number(l.price),
    })),
  };
}

export const api = {
  auth: {
    login: (email, password) => request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
    register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
    me: () => request("/auth/me"),
  },

  clients: {
    list: () => request("/clients").then((data) => data.map(mapClient)),
    create: (c) => request("/clients", { method: "POST", body: JSON.stringify(toApiClient(c)) }).then(mapClient),
    update: (c) => request(`/clients/${c.id}`, { method: "PUT", body: JSON.stringify(toApiClient(c)) }).then(mapClient),
    remove: (id) => request(`/clients/${id}`, { method: "DELETE" }),
  },

  devis: {
    list: () => request("/devis").then((data) => data.map(mapDevis)),
    create: (d) => request("/devis", { method: "POST", body: JSON.stringify(toApiDevis(d)) }).then(mapDevis),
    update: (d) => request(`/devis/${d._dbId}`, { method: "PUT", body: JSON.stringify(toApiDevis(d)) }).then(mapDevis),
    remove: (dbId) => request(`/devis/${dbId}`, { method: "DELETE" }),
  },

  factures: {
    list: () => request("/factures").then((data) => data.map(mapFacture)),
    create: (f, devisDbId) => request("/factures", { method: "POST", body: JSON.stringify(toApiFacture(f, devisDbId)) }).then(mapFacture),
    update: (f) => request(`/factures/${f._dbId}`, { method: "PUT", body: JSON.stringify(toApiFacture(f, f._devisDbId)) }).then(mapFacture),
    remove: (dbId) => request(`/factures/${dbId}`, { method: "DELETE" }),
  },
};
