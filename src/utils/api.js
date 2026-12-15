import { normalizeDocumentSettings } from "./documentSettings";
import { normalizeUnit } from "./units";
import { streamChat } from "./sseChat";
import { ASSISTANT_TIMEOUT_MS, SLOW_TIMEOUT_MS, discardBody, fetchWithTimeout } from "./fetchWithTimeout";

const API = import.meta.env.VITE_API_URL || "/api";

let _onAuthError = null;
localStorage.removeItem("otabill_token");

export function setToken() {
  localStorage.removeItem("otabill_token");
}

export function getToken() {
  return null;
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

// `options.timeoutMs` : délai propre à un appel lent par nature. Tous les
// autres sont annulés après 30 secondes, avec un message qui dit quoi faire
// (voir fetchWithTimeout.js).
async function request(path, options = {}) {
  const { timeoutMs, ...fetchOptions } = options;
  const headers = { ...(fetchOptions.headers || {}) };
  const hasBody = fetchOptions.body !== undefined && fetchOptions.body !== null;

  if (hasBody && !hasContentType(headers)) {
    headers["Content-Type"] = "application/json";
  }
  if (!hasBody) {
    removeContentType(headers);
  }

  // Le corps est lu dans le délai : une réponse qui s'interrompt en route ne
  // laisse pas l'écran en attente.
  const { res, text } = await fetchWithTimeout(
    API + path,
    { ...fetchOptions, headers, credentials: "include" },
    { timeoutMs, handle: async (response) => {
      // Le corps d'un 401 ne sert pas, mais il est lu jusqu'au bout : laissé
      // en suspens, il garde sa connexion ouverte et la page ne finit jamais
      // de charger.
      if (response.status === 401) {
        await discardBody(response);
        return { res: response, text: "" };
      }
      return { res: response, text: response.status === 204 ? "" : await response.text() };
    } },
  );

  if (res.status === 401) {
    setToken(null);
    if (_onAuthError) _onAuthError();
    throw new Error("Session expirée.");
  }

  if (res.status === 204) return null;

  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Réponse non-JSON (souvent index.html renvoyé quand /api n'est pas relayé
    // vers le backend : backend arrêté, ou proxy /api non configuré).
    throw new Error(
      `Le serveur API est injoignable (réponse inattendue, HTTP ${res.status}). ` +
      `Vérifie que le backend tourne et que /api est bien relayé vers lui.`,
    );
  }

  if (!res.ok) {
    const message = data?.error && data.error !== "Bad Request" ? data.error : data?.message || data?.error || `HTTP ${res.status}`;
    const error = new Error(message);
    if (typeof data?.code === "string") error.code = data.code;
    if (data?.fieldErrors && typeof data.fieldErrors === "object") error.fieldErrors = data.fieldErrors;
    throw error;
  }
  return data;
}

function sendDocument(path, payload = {}) {
  const { idempotencyKey, ...body } = payload;
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 16) {
    return Promise.reject(new Error("Clé d'idempotence d'envoi manquante."));
  }
  // Rendu du PDF puis remise au fournisseur d'e-mail : deux étapes lentes.
  return request(path, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
    timeoutMs: SLOW_TIMEOUT_MS,
  });
}

function financialCommand(path, payload = {}) {
  const { idempotencyKey, ...body } = payload;
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 16) {
    return Promise.reject(new Error("Clé d'idempotence de commande manquante."));
  }
  return request(path, { method: "POST", headers: { "Idempotency-Key": idempotencyKey }, body: JSON.stringify(body), timeoutMs: SLOW_TIMEOUT_MS });
}

function pagePath(resource, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  return `/${resource}/page${query.size ? `?${query.toString()}` : ""}`;
}

function mapPage(data, mapper) {
  return { items: (data?.items || []).map(mapper), nextCursor: data?.nextCursor || null };
}

function mapClient(c) {
  return {
    id: c.id,
    name: c.name,
    companyName: c.companyName || c.name || "",
    type: c.type || "",
    contact: c.contact || "",
    email: c.email || "",
    website: c.website || "",
    phone: c.phone || "",
    address: c.address || "",
    addressLine1: c.addressLine1 || c.address || "",
    addressLine2: c.addressLine2 || "",
    postalCode: c.postalCode || "",
    city: c.city || "",
    country: c.country || "",
    siret: c.siret || "",
    registryNumber: c.registryNumber || "",
    establishmentNumber: c.establishmentNumber || c.siret || "",
    vatNumber: c.vatNumber || "",
    legalForm: c.legalForm || "",
    registrySource: c.registrySource || "",
    registryExternalId: c.registryExternalId || "",
    registryFetchedAt: c.registryFetchedAt || "",
    // Sans couleur choisie, l'avatar prend une couleur stable dérivée du nom.
    color: c.color || null,
    // Logo : "site" ou "upload" quand OtaBill en a un, sinon tuile générique.
    logoSource: c.logoSource || null,
    logoDomain: c.logoDomain || "",
    // Personne privée : jamais de recherche de site ou de logo sur le web.
    isIndividual: Boolean(c.isIndividual),
    // Fiche créée par un assistant connecté, à vérifier avant tout envoi
    // depuis une connexion.
    assistantCreatedAt: c.assistantCreatedAt || null,
    assistantReviewedAt: c.assistantReviewedAt || null,
    assistantName: c.assistantName || "",
    logoUpdatedAt: c.logoUpdatedAt || null,
    logoUrl: c.logoSource === "site" || c.logoSource === "upload"
      ? `${API}/clients/${c.id}/logo?v=${encodeURIComponent(c.logoUpdatedAt || "")}`
      : null,
  };
}

function toApiClient(c) {
  return {
    name: c.name,
    companyName: c.companyName || c.name || null,
    type: c.type || null,
    contact: c.contact || null,
    email: c.email || null,
    website: c.website || null,
    phone: c.phone || null,
    address: c.address || null,
    addressLine1: c.addressLine1 || c.address || null,
    addressLine2: c.addressLine2 || null,
    postalCode: c.postalCode || null,
    city: c.city || null,
    country: c.country || null,
    siret: c.siret || null,
    registryNumber: c.registryNumber || null,
    establishmentNumber: c.establishmentNumber || c.siret || null,
    vatNumber: c.vatNumber || null,
    legalForm: c.legalForm || null,
    registrySource: c.registrySource || null,
    registryExternalId: c.registryExternalId || null,
    registryFetchedAt: c.registryFetchedAt || null,
    color: c.color || null,
    // Absent d'un objet partiel : la fiche garde sa valeur.
    ...(typeof c.isIndividual === "boolean" ? { isIndividual: c.isIndividual } : {}),
  };
}

function mapLine(l) {
  return {
    label: l.label,
    description: l.description || "",
    qty: Number(l.quantity),
    price: Number(l.unitPrice),
    unit: normalizeUnit(l.unit),
    vatRateCode: l.vatRateCode || null,
  };
}

function mapDevis(d) {
  return {
    id: d.id,
    version: d.version ?? 0,
    // Ordre des listes (pages serveur triées par création, la plus récente d'abord).
    createdAt: d.createdAt || null,
    number: d.number,
    clientId: d.clientId,
    amount: d.amount,
    currency: d.currency || null,
    status: d.status,
    // Nom du client joint par le serveur : sert quand la fiche n'est pas
    // dans les clients chargés (listes au-delà de la première page).
    clientName: d.client?.name || "",
    // Facture née de ce devis, même si elle n'est pas chargée.
    invoice: d.invoice || null,
    // E-mail non remis (dernier envoi rejeté) : calculé par le serveur.
    deliveryIssue: d.deliveryIssue || null,
    date: d.date || "",
    payment: d.payment || "",
    legal: d.legal || "",
    clientReference: d.clientReference || "",
    pdfSettings: d.pdfSettings || null,
    subtitle: d.subtitle || "",
    showSubtitle: d.showSubtitle ?? true,
    validityMode: d.validityMode || "ONE_MONTH",
    validityDate: d.validityDate || "",
    // Dernier jour de validité, calculé par le serveur (une seule définition).
    validUntil: d.validUntil || null,
    lines: (d.lines || []).map(mapLine),
    attachments: d.attachments || [],
  };
}

function toApiDevis(d) {
  return {
    ...(d.id ? { version: d.version } : {}),
    status: d.status,
    amount: d.amount,
    // Devise : seulement si l'écran la donne (le serveur garde sinon celle du brouillon ou du compte).
    ...(d.currency ? { currency: d.currency } : {}),
    date: d.date || null,
    payment: d.payment || null,
    legal: d.legal || null,
    clientReference: d.clientReference || null,
    pdfSettings: d.pdfSettings || null,
    subtitle: d.subtitle || null,
    showSubtitle: d.showSubtitle ?? true,
    validityMode: d.validityMode || "ONE_MONTH",
    validityDate: d.validityDate || null,
    clientId: d.clientId,
    lines: (d.lines || []).map((l) => ({
      label: l.label,
      description: l.description || null,
      quantity: Number(l.qty),
      unitPrice: Number(l.price),
      unit: l.unit || null,
      vatRateCode: l.vatRateCode || null,
    })),
  };
}

function mapFacture(f) {
  return {
    id: f.id,
    version: f.version ?? 0,
    createdAt: f.createdAt || null,
    // Vide tant que la facture est un brouillon (numéro attribué à l'émission).
    number: f.number || "",
    kind: f.kind || "INVOICE",
    issuedAt: f.issuedAt || null,
    relatedFactureId: f.relatedFactureId || null,
    relatedFactureNumber: f.relatedFactureNumber || null,
    clientId: f.clientId,
    fromDevis: f.devisId || null,
    fromDevisNumber: f.devis?.number || "",
    amount: f.amount,
    outstandingAmount: f.outstandingAmount,
    creditedAmount: f.creditedAmount,
    receivedAmount: f.receivedAmount,
    currency: f.currency || null,
    status: f.status,
    clientName: f.client?.name || "",
    deliveryIssue: f.deliveryIssue || null,
    date: f.date || "",
    due: f.due || "",
    dueDate: f.dueDate || "",
    dueMode: f.dueMode || "",
    dueDays: f.dueDays ?? null,
    paidAt: f.paidAt || "",
    paymentMethod: f.paymentMethod || "",
    payment: f.payment || "",
    legal: f.legal || "",
    pdfSettings: f.pdfSettings || null,
    subtitle: f.subtitle || "",
    showSubtitle: f.showSubtitle || false,
    lines: (f.lines || []).map(mapLine),
  };
}

function toApiFacture(f) {
  return {
    ...(f.id ? { version: f.version } : {}),
    status: f.status,
    amount: f.amount,
    ...(f.currency ? { currency: f.currency } : {}),
    date: f.date || null,
    due: f.due || null,
    dueDate: f.dueDate || null,
    dueMode: f.dueMode || null,
    dueDays: f.dueDays ?? null,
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
      unit: l.unit || null,
      vatRateCode: l.vatRateCode || null,
    })),
  };
}

export const api = {
  auth: {
    login: (email, password) => request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
    register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
    logout: () => request("/auth/logout", { method: "POST" }),
    forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
    resetPassword: (token, password) => request("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
    verifyEmail: (token) => request("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
    resendVerification: (email) => request("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }),
    me: () => request("/auth/me"),
    updateProfile: (data) => request("/auth/me", { method: "PUT", body: JSON.stringify(data) }),
    googleUrl: () => `${API}/auth/google`,
  },

  clients: {
    activity: (clientIds) => request("/clients/activity", { method: "POST", body: JSON.stringify({ clientIds }) }),
    list: () => request("/clients").then((data) => data.map(mapClient)),
    listPage: (params = {}) => request(pagePath("clients", params)).then((data) => mapPage(data, mapClient)),
    get: (id) => request(`/clients/${id}`).then(mapClient),
    create: (c) => request("/clients", { method: "POST", body: JSON.stringify(toApiClient(c)) }).then(mapClient),
    update: (c) => request(`/clients/${c.id}`, { method: "PUT", body: JSON.stringify(toApiClient(c)) }).then(mapClient),
    remove: (id) => request(`/clients/${id}`, { method: "DELETE" }),
    review: (id) => request(`/clients/${id}/review`, { method: "POST" }).then(mapClient),
    suggestSite: ({ name, email, country, signal }) =>
      request("/clients/site-suggestion", { method: "POST", signal, body: JSON.stringify({ name, email: email || null, country: country || null }) }),
    fetchLogo: (id) => request(`/clients/${id}/logo/fetch`, { method: "POST" }).then(mapClient),
    uploadLogo: (id, data) => request(`/clients/${id}/logo`, { method: "PUT", body: JSON.stringify({ data }) }).then(mapClient),
    removeLogo: (id) => request(`/clients/${id}/logo`, { method: "DELETE" }).then(mapClient),
  },

  companyRegistry: {
    search: ({ country, q, signal }) => {
      const params = new URLSearchParams({ country, q });
      return request(`/company-registry/search?${params.toString()}`, { signal }).then((data) => data.results || []);
    },
    get: ({ country, externalId, signal }) =>
      request(`/company-registry/${encodeURIComponent(country)}/${encodeURIComponent(externalId)}`, { signal }),
  },

  devis: {
    list: () => request("/devis").then((data) => data.map(mapDevis)),
    listPage: (params = {}) => request(pagePath("devis", params)).then((data) => mapPage(data, mapDevis)),
    get: (id) => request(`/devis/${id}`).then(mapDevis),
    create: (d) => request("/devis", { method: "POST", body: JSON.stringify(toApiDevis(d)) }).then(mapDevis),
    update: (d) => request(`/devis/${d.id}`, { method: "PUT", body: JSON.stringify(toApiDevis(d)) }).then(mapDevis),
    remove: (id) => request(`/devis/${id}`, { method: "DELETE" }),
    // Rouvre un devis envoyé : brouillon à nouveau, lien du client désactivé.
    reopen: (id, expectedVersion) => request(`/devis/${id}/reopen`, { method: "POST", body: JSON.stringify({ expectedVersion }) }).then(mapDevis),
    bulkStatus: (ids, status) => request("/devis/bulk/status", { method: "PATCH", body: JSON.stringify({ ids, status }) })
      .then((data) => ({ ...data, updated: data.updated.map(mapDevis) })),
    // Chaque facture créée passe par mapFacture, comme partout ailleurs : sans
    // cela, version, unité et taux de TVA des lignes seraient perdus côté client.
    bulkConvert: (ids) => request("/devis/bulk/convert", { method: "POST", body: JSON.stringify({ ids }), timeoutMs: SLOW_TIMEOUT_MS })
      .then((data) => ({
        ...data,
        results: data.results.map((r) => (r.facture ? { ...r, facture: mapFacture(r.facture) } : r)),
      })),
    bulkDelete: (ids) => request("/devis/bulk/delete", { method: "POST", body: JSON.stringify({ ids }) }),
    send: (id, payload = {}) => sendDocument(`/devis/${id}/send`, payload)
      .then((data) => ({ email: data.email, devis: mapDevis(data.devis) })),
    emails: (id) => request(`/devis/${id}/emails`),
    timeline: (id) => request(`/devis/${id}/timeline`),
    attachments: {
      upload: (id, { filename, mimeType, data }) =>
        request(`/devis/${id}/attachments`, { method: "POST", body: JSON.stringify({ filename, mimeType, data }) }),
      remove: (id, attachmentId) =>
        request(`/devis/${id}/attachments/${attachmentId}`, { method: "DELETE" }),
      url: (id, attachmentId, { download = false } = {}) =>
        `${API}/devis/${id}/attachments/${attachmentId}${download ? "?download=1" : ""}`,
    },
  },

  factures: {
    list: () => request("/factures").then((data) => data.map(mapFacture)),
    listPage: (params = {}) => request(pagePath("factures", params)).then((data) => mapPage(data, mapFacture)),
    get: (id) => request(`/factures/${id}`).then(mapFacture),
    create: (f) => request("/factures", { method: "POST", body: JSON.stringify(toApiFacture(f)) }).then(mapFacture),
    update: (f) => request(`/factures/${f.id}`, { method: "PUT", body: JSON.stringify(toApiFacture(f)) }).then(mapFacture),
    // `expectedVersion` : la version rendue par le dernier enregistrement. Le
    // serveur refuse d'émettre un contenu modifié entre-temps (409).
    issue: (id, expectedVersion) => request(`/factures/${id}/issue`, {
      method: "POST",
      timeoutMs: SLOW_TIMEOUT_MS,
      ...(Number.isInteger(expectedVersion) ? { body: JSON.stringify({ expectedVersion }) } : {}),
    }).then(mapFacture),
    updateStatus: (id, data) => request(`/factures/${id}/status`, { method: "PATCH", body: JSON.stringify(data) }).then(mapFacture),
    pay: (id, payload) => financialCommand(`/factures/${id}/pay`, payload)
      .then((data) => ({ ...data, facture: mapFacture(data.facture) })),
    createAvoir: (id, payload = {}) => financialCommand(`/factures/${id}/avoir`, payload)
      .then((data) => ({ avoir: mapFacture(data.avoir), original: data.original ? mapFacture(data.original) : null, originalId: data.originalId, originalStatus: data.originalStatus, originalVersion: data.originalVersion })),
    remove: (id) => request(`/factures/${id}`, { method: "DELETE" }),
    send: (id, payload = {}) => sendDocument(`/factures/${id}/send`, payload)
      .then((data) => ({ email: data.email, facture: mapFacture(data.facture) })),
    emails: (id) => request(`/factures/${id}/emails`),
    timeline: (id) => request(`/factures/${id}/timeline`),
    remindersSummary: () => request("/factures/reminders/summary"),
    bulkStatus: (ids, data) => request("/factures/bulk/status", { method: "PATCH", body: JSON.stringify({ ids, ...data }) })
      .then((res) => ({ ...res, updated: res.updated.map(mapFacture) })),
    bulkDelete: (ids) => request("/factures/bulk/delete", { method: "POST", body: JSON.stringify({ ids }) }),
  },

  dashboard: {
    summary: () => request("/dashboard/summary"),
  },

  ai: {
    draftDevis: (description) => request("/ai/draft-devis", { method: "POST", body: JSON.stringify({ description }), timeoutMs: ASSISTANT_TIMEOUT_MS }).then((data) => data.draft),
    listDrafts: () => request("/ai/drafts"),
    getDraft: (id) => request(`/ai/drafts/${id}`),
    markDraftUsed: (id, devisId = null) => request(`/ai/drafts/${id}/use`, { method: "PATCH", body: JSON.stringify({ devisId }) }),
    deleteDraft: (id) => request(`/ai/drafts/${id}`, { method: "DELETE" }),
    chatStatus: () => request("/ai/chat/status"),
    listConversations: () => request("/ai/conversations"),
    getConversation: (id) => request(`/ai/conversations/${id}`),
    deleteConversation: (id) => request(`/ai/conversations/${id}`, { method: "DELETE" }),
    // Réponse diffusée au fil de l'eau : onEvent reçoit chaque événement.
    chat: ({ conversationId, message }, { onEvent, signal } = {}) =>
      streamChat(`${API}/ai/chat`, { ...(conversationId ? { conversationId } : {}), message }, { onEvent, signal }),
  },

  // Connexion d'applications tierces (MCP, voir docs/mcp.md).
  oauth: {
    authorizeInfo: (search) => request(`/oauth/authorize${search}`),
    decide: (params, approve, scopes) => request("/oauth/authorize", { method: "POST", body: JSON.stringify({ params, approve, scopes }) }),
    listGrants: () => request("/oauth/grants"),
    revokeGrant: (id) => request(`/oauth/grants/${encodeURIComponent(id)}`, { method: "DELETE" }),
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

  admin: {
    stats: () => request("/admin/stats"),
    users: (params = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.limit) q.set("limit", String(params.limit));
      if (params.search) q.set("search", params.search);
      if (params.status) q.set("status", params.status);
      const qs = q.toString();
      return request("/admin/users" + (qs ? "?" + qs : ""));
    },
    user: (id) => request(`/admin/users/${id}`),
    updateUserStatus: (id, status) =>
      request(`/admin/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    system: () => request("/admin/system"),
    auditLog: (params = {}) => {
      const query = new URLSearchParams();
      if (params.page) query.set("page", String(params.page));
      if (params.limit) query.set("limit", String(params.limit));
      const qs = query.toString();
      return request("/admin/audit-log" + (qs ? "?" + qs : ""));
    },
    // Second facteur de l'administration (code d'une application d'authentification).
    secondFactor: {
      status: () => request("/admin/second-factor"),
      setup: (password) => request("/admin/second-factor/setup", { method: "POST", body: JSON.stringify({ password }) }),
      enable: (code) => request("/admin/second-factor/enable", { method: "POST", body: JSON.stringify({ code }) }),
      verify: (code) => request("/admin/second-factor/verify", { method: "POST", body: JSON.stringify({ code }) }),
      remove: (password) => request("/admin/second-factor", { method: "DELETE", body: JSON.stringify({ password }) }),
    },
  },

  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),

  vatRates: {
    get: () => request("/vat-rates"),
  },

  settings: {
    documents: {
      get: () => request("/settings/documents").then(normalizeDocumentSettings),
      update: (data) => request("/settings/documents", { method: "PUT", body: JSON.stringify(normalizeDocumentSettings(data)) }).then(normalizeDocumentSettings),
    },
  },
};

