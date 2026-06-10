import { normalizeDocumentSettings } from "./documentSettings";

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

function hasContentType(headers) {
  return Object.keys(headers).some((key) => key.toLowerCase() === "content-type");
}

function removeContentType(headers) {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === "content-type") delete headers[key];
  }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const hasBody = options.body !== undefined && options.body !== null;

  if (hasBody && !hasContentType(headers)) {
    headers["Content-Type"] = "application/json";
  }
  if (!hasBody) {
    removeContentType(headers);
  }
  if (_token) headers["Authorization"] = "Bearer " + _token;

  const res = await fetch(API + path, { ...options, headers });

  if (res.status === 401) {
    setToken(null);
    if (_onAuthError) _onAuthError();
    throw new Error("Session expirée.");
  }

  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) {
    const message = data.error && data.error !== "Bad Request" ? data.error : data.message || data.error || `HTTP ${res.status}`;
    throw new Error(message);
  }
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
    address: c.address || "",
    postalCode: c.postalCode || "",
    city: c.city || "",
    country: c.country || "",
    siret: c.siret || "",
    vatNumber: c.vatNumber || "",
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
    address: c.address || null,
    postalCode: c.postalCode || null,
    city: c.city || null,
    country: c.country || null,
    siret: c.siret || null,
    vatNumber: c.vatNumber || null,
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
    id: d.id,
    number: d.number,
    clientId: d.clientId,
    amount: d.amount,
    status: d.status,
    date: d.date || "",
    payment: d.payment || "",
    legal: d.legal || "",
    pdfSettings: d.pdfSettings || null,
    subtitle: d.subtitle || "",
    showSubtitle: d.showSubtitle || false,
    sentAt: d.sentAt || "",
    shareViewCount: d.shareViewCount || 0,
    lines: (d.lines || []).map(mapLine),
  };
}

function toApiDevis(d) {
  return {
    status: d.status,
    amount: d.amount,
    date: d.date || null,
    payment: d.payment || null,
    legal: d.legal || null,
    pdfSettings: d.pdfSettings || null,
    subtitle: d.subtitle || null,
    showSubtitle: d.showSubtitle || false,
    clientId: d.clientId,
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
    id: f.id,
    number: f.number,
    clientId: f.clientId,
    fromDevis: f.devisId || null,
    fromDevisNumber: f.devis?.number || "",
    amount: f.amount,
    status: f.status,
    date: f.date || "",
    due: f.due || "",
    dueDate: f.dueDate || "",
    paidAt: f.paidAt || "",
    paymentMethod: f.paymentMethod || "",
    payment: f.payment || "",
    legal: f.legal || "",
    pdfSettings: f.pdfSettings || null,
    subtitle: f.subtitle || "",
    showSubtitle: f.showSubtitle || false,
    sentAt: f.sentAt || "",
    shareViewCount: f.shareViewCount || 0,
    lines: (f.lines || []).map(mapLine),
  };
}

function toApiFacture(f) {
  return {
    status: f.status,
    amount: f.amount,
    date: f.date || null,
    due: f.due || null,
    dueDate: f.dueDate || null,
    paidAt: f.paidAt || null,
    paymentMethod: f.paymentMethod || null,
    payment: f.payment || null,
    legal: f.legal || null,
    clientId: f.clientId,
    pdfSettings: f.pdfSettings || null,
    subtitle: f.subtitle || null,
    showSubtitle: f.showSubtitle || false,
    devisId: f.fromDevis || null,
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
    updateProfile: (data) => request("/auth/me", { method: "PUT", body: JSON.stringify(data) }),
    verifyEmail: (token) => request("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
    resendVerification: () => request("/auth/resend-verification", { method: "POST", body: JSON.stringify({}) }),
    forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
    resetPassword: (token, password) => request("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  },

  public: {
    getDocument: (token) => request(`/public/documents/${encodeURIComponent(token)}`),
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
    update: (d) => request(`/devis/${d.id}`, { method: "PUT", body: JSON.stringify(toApiDevis(d)) }).then(mapDevis),
    remove: (id) => request(`/devis/${id}`, { method: "DELETE" }),
    bulkStatus: (ids, status) => request("/devis/bulk/status", { method: "PATCH", body: JSON.stringify({ ids, status }) })
      .then((data) => ({ ...data, updated: data.updated.map(mapDevis) })),
    bulkConvert: (ids) => request("/devis/bulk/convert", { method: "POST", body: JSON.stringify({ ids }) }),
    bulkDelete: (ids) => request("/devis/bulk/delete", { method: "POST", body: JSON.stringify({ ids }) }),
    share: (id) => request(`/devis/${id}/share`, { method: "POST" }),
    send: (id, message = null) => request(`/devis/${id}/send`, { method: "POST", body: JSON.stringify({ message }) })
      .then((res) => ({ ...res, devis: res.devis ? mapDevis(res.devis) : null })),
  },

  factures: {
    list: () => request("/factures").then((data) => data.map(mapFacture)),
    create: (f) => request("/factures", { method: "POST", body: JSON.stringify(toApiFacture(f)) }).then(mapFacture),
    update: (f) => request(`/factures/${f.id}`, { method: "PUT", body: JSON.stringify(toApiFacture(f)) }).then(mapFacture),
    updateStatus: (id, data) => request(`/factures/${id}/status`, { method: "PATCH", body: JSON.stringify(data) }).then(mapFacture),
    remove: (id) => request(`/factures/${id}`, { method: "DELETE" }),
    bulkStatus: (ids, data) => request("/factures/bulk/status", { method: "PATCH", body: JSON.stringify({ ids, ...data }) })
      .then((res) => ({ ...res, updated: res.updated.map(mapFacture) })),
    bulkDelete: (ids) => request("/factures/bulk/delete", { method: "POST", body: JSON.stringify({ ids }) }),
    share: (id) => request(`/factures/${id}/share`, { method: "POST" }),
    send: (id, message = null) => request(`/factures/${id}/send`, { method: "POST", body: JSON.stringify({ message }) })
      .then((res) => ({ ...res, facture: res.facture ? mapFacture(res.facture) : null })),
    remind: (id) => request(`/factures/${id}/remind`, { method: "POST" })
      .then((res) => ({ ...res, facture: res.facture ? mapFacture(res.facture) : null })),
  },

  ai: {
    draftDevis: (description) => request("/ai/draft-devis", { method: "POST", body: JSON.stringify({ description }) }).then((data) => data.draft),
    askLine: (description) => request("/ai/line", { method: "POST", body: JSON.stringify({ description }) }),
    listDrafts: () => request("/ai/drafts"),
    getDraft: (id) => request(`/ai/drafts/${id}`),
    markDraftUsed: (id, devisId = null) => request(`/ai/drafts/${id}/use`, { method: "PATCH", body: JSON.stringify({ devisId }) }),
    deleteDraft: (id) => request(`/ai/drafts/${id}`, { method: "DELETE" }),
  },

  services: {
    list: (params = {}) => {
      const q = new URLSearchParams();
      if (params.hidden) q.set("hidden", params.hidden);
      if (params.favorite) q.set("favorite", "true");
      if (params.search) q.set("search", params.search);
      if (params.sort) q.set("sort", params.sort);
      if (params.limit) q.set("limit", String(params.limit));
      const qs = q.toString();
      return request("/services" + (qs ? "?" + qs : ""));
    },
    toggleFavorite: (id) => request(`/services/${id}/favorite`, { method: "PATCH" }),
    toggleHide: (id) => request(`/services/${id}/hide`, { method: "PATCH" }),
    remove: (id) => request(`/services/${id}`, { method: "DELETE" }),
    memorize: (lines) => request("/services/memorize", { method: "POST", body: JSON.stringify({ lines }) }),
  },

  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),

  settings: {
    documents: {
      get: () => request("/settings/documents").then(normalizeDocumentSettings),
      update: (data) => request("/settings/documents", { method: "PUT", body: JSON.stringify(normalizeDocumentSettings(data)) }).then(normalizeDocumentSettings),
    },
  },
};
