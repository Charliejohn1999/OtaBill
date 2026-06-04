const rawApiBase = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001";
const apiBase = rawApiBase.replace(/\/$/, "");

function apiUrl(path) {
  return `${apiBase}/api${path}`;
}

async function request(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(`API clients error ${response.status}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

function toApiClient(client) {
  return {
    name: client.name,
    contact: client.contact || null,
    email: client.email || null,
    phone: client.phone || null,
    city: client.city || null,
  };
}

export function fetchClients() {
  return request("/clients");
}

export function createClient(client) {
  return request("/clients", {
    method: "POST",
    body: JSON.stringify(toApiClient(client)),
  });
}

export function updateClient(id, client) {
  return request(`/clients/${id}`, {
    method: "PUT",
    body: JSON.stringify(toApiClient(client)),
  });
}

export function deleteClient(id) {
  return request(`/clients/${id}`, {
    method: "DELETE",
  });
}
