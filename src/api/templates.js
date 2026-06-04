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
    throw new Error(`API templates error ${response.status}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

function toApiTemplate(template) {
  return {
    name: template.name,
    description: template.desc || null,
    options: template.options || [],
    lines: (template.lines || []).map((line) => ({
      label: line.label,
      unit: line.unit || null,
      quantity: Number(line.qty) || 0,
      unitPrice: Number(line.price) || 0,
    })),
  };
}

export function fetchTemplates() {
  return request("/templates");
}

export function createTemplate(template) {
  return request("/templates", {
    method: "POST",
    body: JSON.stringify(toApiTemplate(template)),
  });
}

export function updateTemplate(id, template) {
  return request(`/templates/${id}`, {
    method: "PUT",
    body: JSON.stringify(toApiTemplate(template)),
  });
}

export function deleteTemplate(id) {
  return request(`/templates/${id}`, {
    method: "DELETE",
  });
}
