import { useEffect, useState } from "react";
import { ICONS, INIT_TEMPLATES } from "../data/mock";
import { createTemplate, deleteTemplate, fetchTemplates, updateTemplate } from "../api/templates";
import { uid } from "../utils";

const TEMPLATES_KEY = "otabill_templates";
const TEMPLATE_META_KEY = "otabill_template_meta";

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage remains a temporary fallback while templates migrate to the API.
  }
}

function iconFromId(id) {
  const sum = String(id || "").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return ICONS[sum % ICONS.length];
}

function readTemplateMeta() {
  const stored = readJson(TEMPLATE_META_KEY, {});
  const fallbackTemplates = readJson(TEMPLATES_KEY, INIT_TEMPLATES);

  return fallbackTemplates.reduce((meta, template) => ({
    ...meta,
    [template.id]: {
      icon: stored[template.id]?.icon || template.icon || iconFromId(template.id),
      tag: stored[template.id]?.tag || template.tag || "Création",
      payment: stored[template.id]?.payment || template.payment || "Paiement à réception par virement.",
      legal: stored[template.id]?.legal || template.legal || "TVA non applicable, art. 293 B du CGI.",
      custom: stored[template.id]?.custom ?? template.custom ?? false,
    },
  }), stored);
}

function persistTemplateMeta(id, template) {
  const meta = readTemplateMeta();
  meta[id] = {
    icon: template.icon || meta[id]?.icon || iconFromId(id),
    tag: template.tag || meta[id]?.tag || "Création",
    payment: template.payment || meta[id]?.payment || "Paiement à réception par virement.",
    legal: template.legal || meta[id]?.legal || "TVA non applicable, art. 293 B du CGI.",
    custom: template.custom ?? meta[id]?.custom ?? false,
  };
  writeJson(TEMPLATE_META_KEY, meta);
}

function removeTemplateMeta(id) {
  const meta = readTemplateMeta();
  delete meta[id];
  writeJson(TEMPLATE_META_KEY, meta);
}

function lineFromApi(line) {
  return {
    id: line.id,
    label: line.label,
    unit: line.unit || "forfait",
    qty: Number(line.quantity) || 0,
    price: Number(line.unitPrice) || 0,
  };
}

function withTemplateMeta(template, meta = readTemplateMeta()) {
  const saved = meta[template.id] || {};
  const lines = (template.lines || []).map((line) => (
    "quantity" in line || "unitPrice" in line ? lineFromApi(line) : line
  ));

  return {
    ...template,
    desc: template.desc ?? template.description ?? "",
    lines,
    options: Array.isArray(template.options) ? template.options : [],
    icon: template.icon || saved.icon || iconFromId(template.id),
    tag: template.tag || saved.tag || "Création",
    payment: template.payment || saved.payment || "Paiement à réception par virement.",
    legal: template.legal || saved.legal || "TVA non applicable, art. 293 B du CGI.",
    custom: template.custom ?? saved.custom ?? false,
  };
}

function persistTemplates(templates) {
  writeJson(TEMPLATES_KEY, templates);
}

export function useTemplates() {
  const [templates, setTemplates] = useState(() => readJson(TEMPLATES_KEY, INIT_TEMPLATES));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadTemplates() {
      setLoading(true);
      try {
        const apiTemplates = await fetchTemplates();
        if (cancelled) return;

        if (apiTemplates.length === 0 && templates.length > 0) {
          setError("Aucun modèle côté backend : modèles localStorage conservés temporairement.");
          return;
        }

        const meta = readTemplateMeta();
        const nextTemplates = apiTemplates.map((template) => withTemplateMeta(template, meta));
        setTemplates(nextTemplates);
        persistTemplates(nextTemplates);
        setError("");
      } catch {
        if (!cancelled) {
          setError("Backend indisponible : modèles chargés depuis localStorage.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTemplates();
    return () => {
      cancelled = true;
    };
  }, []);

  const addTemplate = async (draft) => {
    setSaving(true);
    try {
      const apiTemplate = await createTemplate(draft);
      persistTemplateMeta(apiTemplate.id, draft);
      const template = withTemplateMeta(apiTemplate);
      setTemplates((previous) => {
        const nextTemplates = [template, ...previous];
        persistTemplates(nextTemplates);
        return nextTemplates;
      });
      setError("");
      return template;
    } catch {
      const template = withTemplateMeta({ ...draft, id: draft.id || `t${uid()}` });
      setTemplates((previous) => {
        const nextTemplates = [template, ...previous];
        persistTemplates(nextTemplates);
        return nextTemplates;
      });
      setError("Création enregistrée localement : backend indisponible.");
      return template;
    } finally {
      setSaving(false);
    }
  };

  const saveTemplate = async (draft) => {
    setSaving(true);
    persistTemplateMeta(draft.id, draft);

    try {
      const apiTemplate = await updateTemplate(draft.id, draft);
      const template = withTemplateMeta(apiTemplate);
      setTemplates((previous) => {
        const nextTemplates = previous.map((item) => (item.id === template.id ? template : item));
        persistTemplates(nextTemplates);
        return nextTemplates;
      });
      setError("");
      return template;
    } catch {
      const template = withTemplateMeta(draft);
      setTemplates((previous) => {
        const nextTemplates = previous.map((item) => (item.id === template.id ? template : item));
        persistTemplates(nextTemplates);
        return nextTemplates;
      });
      setError("Modification enregistrée localement : backend indisponible ou modèle absent côté API.");
      return template;
    } finally {
      setSaving(false);
    }
  };

  const removeTemplate = async (id) => {
    setSaving(true);

    try {
      await deleteTemplate(id);
      setError("");
    } catch {
      setError("Suppression appliquée localement : backend indisponible ou modèle absent côté API.");
    } finally {
      removeTemplateMeta(id);
      setTemplates((previous) => {
        const nextTemplates = previous.filter((template) => template.id !== id);
        persistTemplates(nextTemplates);
        return nextTemplates;
      });
      setSaving(false);
    }
  };

  return {
    templates,
    templatesLoading: loading,
    templatesSaving: saving,
    templatesError: error,
    addTemplate,
    updateTemplate: saveTemplate,
    deleteTemplate: removeTemplate,
  };
}
