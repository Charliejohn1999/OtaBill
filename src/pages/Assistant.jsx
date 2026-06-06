import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, Loader2, Wand2, ArrowRight, Trash2, History, RefreshCw, UserPlus, CheckCircle2 } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { EUR } from "../utils";
import { api } from "../utils/api";

const EXAMPLES = [
  "Site vitrine 5 pages responsive avec formulaire de contact et mise en ligne.",
  "Maintenance mensuelle WordPress : mises à jour, sauvegardes, sécurité, 2h de support.",
  "Créer un client Mireille Grando",
];

const INTENT_OPTIONS = [
  ["auto", "Auto-détecter"],
  ["draft_devis", "Créer un devis"],
  ["create_client", "Créer un client"],
];

const STATUS_LABELS = {
  draft: "brouillon IA",
  used: "utilisé",
  deleted: "supprimé",
};

const INTENT_LABELS = {
  draft_devis: "devis",
  create_client: "client",
};

function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function cleanExtractedName(value = "") {
  return value
    .replace(/\b(qui|s'appelle|s appelle|nomme|nommee|appele|appelee|nouveau|nouvelle|client|cliente)\b/gi, " ")
    .replace(/\b(email|mail|tel|telephone|téléphone|ville|a|à)\b.*$/i, "")
    .replace(/["“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseClientRequest(text) {
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
  const phone = text.match(/(?:\+?\d[\d .-]{6,}\d)/)?.[0]?.trim() || "";
  const city = text.match(/(?:ville|à|a)\s+([A-ZÀ-Ÿ][A-ZÀ-Ÿa-zà-ÿ' -]{1,})(?:[,.;]|$)/)?.[1]?.trim() || "";
  const patterns = [
    /(?:s'appelle|s appelle|nomm[eé]e?|appel[eé]e?)\s+([^,.;\n]+)/i,
    /(?:client|cliente)\s*[:\-]\s*([^,.;\n]+)/i,
    /(?:cr[eé]e(?:r|z)?|ajoute(?:r|z)?|ajouter|nouveau|nouvelle)\s+(?:moi\s+)?(?:un|une)?\s*(?:nouveau|nouvelle)?\s*(?:client|cliente)\s+([^,.;\n]+)/i,
  ];

  let name = "";
  for (const pattern of patterns) {
    const candidate = cleanExtractedName(text.match(pattern)?.[1] || "");
    if (candidate) {
      name = candidate;
      break;
    }
  }

  return { name, contact: "", email, phone, city, color: "#5B57E0" };
}

function detectIntent(text, mode) {
  if (mode !== "auto") return mode;
  const normalized = normalizeText(text);
  const wantsClient = /\b(cree|creer|ajoute|ajouter|nouveau|nouvelle)\b/.test(normalized) && /\bclient(e)?\b/.test(normalized);
  if (wantsClient || /^\s*(client|cliente)\s*[:\-]/i.test(text)) return "create_client";

  const wantsQuote = /\b(devis|site|wordpress|landing|seo|application|app|maintenance|prestation|mission|refonte|developpement|developper|formulaire|budget|tarif|prix|euros?|eur)\b/.test(normalized) || /\d+\s*€/.test(text);
  if (wantsQuote) return "draft_devis";

  return "ambiguous";
}

function itemIntent(record) {
  return record?.intent || "draft_devis";
}

function draftResult(record) {
  return record?.result || record || null;
}

function draftTotal(record) {
  if (itemIntent(record) !== "draft_devis") return null;
  const result = draftResult(record);
  if (Number.isFinite(Number(record?.totalAmount))) return Number(record.totalAmount);
  if (Number.isFinite(Number(result?.total))) return Number(result.total);
  return (result?.lines || []).reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
}

function lineCount(record) {
  if (itemIntent(record) !== "draft_devis") return 0;
  const result = draftResult(record);
  return Number(record?.lineCount) || (Array.isArray(result?.lines) ? result.lines.length : 0);
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function toPrefill(record) {
  const draft = draftResult(record);
  return {
    aiDraftId: record.id,
    aiDraftTitle: draft.title,
    aiDraftSummary: draft.summary,
    lines: (draft.lines || []).map((line) => ({
      label: line.label || "Prestation",
      description: line.description || "",
      qty: Number(line.quantity) || 1,
      price: Number(line.unitPrice) || 0,
    })),
    payment: draft.paymentTerms || "",
    legal: draft.legalMentions || "",
  };
}

function clientPreviewFromDraft(draft) {
  return { ...(draft.result || {}), aiDraftId: draft.id, status: draft.status };
}

function StatusPill({ status }) {
  const color = status === "used" ? "var(--green)" : status === "deleted" ? "var(--red)" : "var(--accent-text)";
  const bg = status === "used" ? "var(--green-soft)" : status === "deleted" ? "var(--red-soft)" : "var(--accent-soft)";
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ color, background: bg }}>
      {STATUS_LABELS[status] || status || "brouillon IA"}
    </span>
  );
}

function IntentPill({ intent }) {
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ color: "var(--muted)", background: "var(--surface2)" }}>
      {INTENT_LABELS[intent] || intent || "devis"}
    </span>
  );
}

function LoadingPanel({ slowModel }) {
  return (
    <div className="mt-4 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)", background: "var(--surface2)" }}>
      <div className="px-4 py-3 flex items-start gap-3">
        <Loader2 size={18} className="animate-spin shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
        <div>
          <div className="text-sm font-medium" style={{ color: "var(--text)" }}>Hermes réfléchit... ça peut prendre quelques secondes.</div>
          {slowModel && <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>Le modèle local est parfois lent au premier appel.</div>}
        </div>
      </div>
      <div className="h-1.5" style={{ background: "var(--border2)" }}>
        <div className="h-full w-2/3 animate-pulse" style={{ background: "var(--accent)" }} />
      </div>
    </div>
  );
}

export function Assistant({ go, onCreateClient, toast }) {
  const [description, setDescription] = useState("");
  const [intentMode, setIntentMode] = useState("auto");
  const [activeDraft, setActiveDraft] = useState(null);
  const [clientPreview, setClientPreview] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clientSaving, setClientSaving] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [slowModel, setSlowModel] = useState(false);
  const [error, setError] = useState("");

  const result = draftResult(activeDraft);
  const total = useMemo(() => draftTotal(activeDraft), [activeDraft]);

  useEffect(() => {
    if (!loading) {
      setSlowModel(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlowModel(true), 20000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const drafts = await api.ai.listDrafts();
      setHistory(drafts);
    } catch (err) {
      setError(err.message || "Impossible de charger l'historique IA.");
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const generate = async (text = description) => {
    if (loading || clientSaving) return;
    const clean = text.trim();
    if (clean.length < 4) {
      setError("Décris ce que tu veux faire en quelques mots de plus.");
      return;
    }

    setDescription(clean);
    setError("");
    const intent = detectIntent(clean, intentMode);

    if (intent === "ambiguous") {
      setActiveDraft(null);
      setClientPreview(null);
      setError("Je ne suis pas sûr de l'action à préparer. Choisis Créer un devis ou Créer un client, puis relance.");
      return;
    }

    if (intent === "create_client") {
      const client = parseClientRequest(clean);
      setActiveDraft(null);
      if (!client.name) {
        setClientPreview(null);
        setError("J'ai compris que tu veux créer un client, mais il me manque son nom.");
        return;
      }
      try {
        const draft = await api.ai.saveClientDraft(clean, client);
        setActiveDraft(draft);
        setClientPreview(clientPreviewFromDraft(draft));
        setHistory(prev => [draft, ...prev.filter(item => item.id !== draft.id)].slice(0, 20));
      } catch (err) {
        setError(err.message || "Impossible d'enregistrer l'aperçu client.");
      }
      return;
    }

    setClientPreview(null);
    setLoading(true);
    try {
      const generated = await api.ai.draftDevis(clean);
      setActiveDraft(generated);
      setHistory(prev => [generated, ...prev.filter(item => item.id !== generated.id)].slice(0, 20));
    } catch (err) {
      setError(err.message || "Impossible de générer le brouillon. Vérifie qu'Ollama/Hermes est prêt puis réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const openDraft = async (id) => {
    setError("");
    try {
      const draft = await api.ai.getDraft(id);
      setActiveDraft(draft);
      setDescription(draft.prompt || "");
      if (itemIntent(draft) === "create_client") {
        setClientPreview(clientPreviewFromDraft(draft));
      } else {
        setClientPreview(null);
      }
    } catch (err) {
      setError(err.message || "Impossible d'ouvrir ce brouillon.");
    }
  };

  const deleteDraft = async () => {
    if (!activeDraft?.id) return;
    try {
      await api.ai.deleteDraft(activeDraft.id);
      setHistory(prev => prev.filter(item => item.id !== activeDraft.id));
      setActiveDraft(null);
      setClientPreview(null);
      setError("");
    } catch (err) {
      setError(err.message || "Suppression impossible.");
    }
  };

  const useDraft = async () => {
    if (!activeDraft || itemIntent(activeDraft) !== "draft_devis") return;
    let draftToUse = activeDraft;
    try {
      draftToUse = await api.ai.markDraftUsed(activeDraft.id);
      setActiveDraft(draftToUse);
      setHistory(prev => prev.map(item => item.id === draftToUse.id ? draftToUse : item));
    } catch (err) {
      setError(err.message || "Impossible de marquer le brouillon comme utilisé.");
      return;
    }
    go("devis-new", null, toPrefill(draftToUse));
  };

  const updateClientPreview = (field, value) => {
    setClientPreview(prev => ({ ...prev, [field]: value }));
  };

  const confirmClient = async () => {
    if (!clientPreview?.name?.trim()) {
      setError("Le nom du client est obligatoire.");
      return;
    }
    setClientSaving(true);
    setError("");
    try {
      const created = await onCreateClient({
        name: clientPreview.name.trim(),
        contact: clientPreview.contact?.trim() || null,
        email: clientPreview.email?.trim() || null,
        phone: clientPreview.phone?.trim() || null,
        city: clientPreview.city?.trim() || null,
        color: clientPreview.color || "#5B57E0",
      });
      if (clientPreview.aiDraftId) {
        const usedDraft = await api.ai.markDraftUsed(clientPreview.aiDraftId);
        setHistory(prev => prev.map(item => item.id === usedDraft.id ? usedDraft : item));
      }
      toast?.(`Client ${created.name} créé`);
      setClientPreview(null);
      setActiveDraft(null);
      setDescription("");
      go("client", created.id);
    } catch (err) {
      setError(err.message || "Impossible de créer ce client.");
    } finally {
      setClientSaving(false);
    }
  };

  return (
    <div className="max-w-[1180px] mx-auto w-full p-5 md:p-8 grid lg:grid-cols-[1fr_340px] gap-5">
      <div className="flex flex-col gap-5">
        <Card>
          <div className="flex items-start gap-3 mb-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent)" }}>
              <Sparkles size={18} color="#fff" />
            </div>
            <div>
              <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Assistant IA</h2>
              <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
                Prépare un brouillon de devis ou un client. Rien n'est créé sans confirmation.
              </p>
            </div>
          </div>

          <div className="mb-3">
            <div className="text-[13px] font-medium mb-2" style={{ color: "var(--text)" }}>Que veux-tu faire ?</div>
            <div className="flex flex-wrap gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
              {INTENT_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setIntentMode(value)}
                  disabled={loading || clientSaving}
                  className="text-[13px] font-medium px-3 py-1.5 rounded-lg transition-colors"
                  style={{ background: intentMode === value ? "var(--surface)" : "transparent", color: intentMode === value ? "var(--text)" : "var(--muted)", boxShadow: intentMode === value ? "var(--shadow)" : "none" }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Décris ta demande</span>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={6}
              disabled={loading || clientSaving}
              placeholder="Ex : site WordPress vitrine à 3500 €, ou créer un client Mireille Grando."
              className="px-4 py-3 rounded-xl text-sm outline-none resize-none disabled:opacity-70"
              style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
            />
          </label>

          <div className="flex flex-wrap gap-2 mt-3">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => generate(example)}
                disabled={loading || clientSaving}
                className="text-[12px] px-3 py-1.5 rounded-full text-left transition-colors"
                style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)", opacity: loading || clientSaving ? 0.6 : 1 }}
              >
                {example}
              </button>
            ))}
          </div>

          {loading && <LoadingPanel slowModel={slowModel} />}

          {error && (
            <div className="mt-4 px-3 py-2 rounded-xl text-sm" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
              {error}
            </div>
          )}

          <div className="flex justify-end mt-4">
            <Btn onClick={() => generate()} disabled={loading || clientSaving} icon={loading ? Loader2 : Wand2}>
              {loading ? "Génération en cours..." : "Générer"}
            </Btn>
          </div>
        </Card>

        {clientPreview && (
          <Card>
            <div className="flex items-start gap-3 mb-4">
              <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
                <UserPlus size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Client à créer</span>
                  {clientPreview.status && <StatusPill status={clientPreview.status} />}
                </div>
                <h3 className="text-lg font-semibold mt-1" style={{ color: "var(--text)" }}>{clientPreview.name}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Vérifie les informations, puis confirme la création.</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              {[
                ["name", "Nom", true],
                ["contact", "Contact", false],
                ["email", "Email", false],
                ["phone", "Téléphone", false],
                ["city", "Ville", false],
              ].map(([field, label, required]) => (
                <label key={field} className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>{label}{required ? " *" : ""}</span>
                  <input
                    value={clientPreview[field] || ""}
                    onChange={e => updateClientPreview(field, e.target.value)}
                    className="px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2 mt-4">
              {clientPreview.aiDraftId && <Btn variant="ghost" onClick={deleteDraft} disabled={clientSaving} icon={Trash2}>Supprimer de l'historique</Btn>}
              <Btn variant="ghost" onClick={() => setClientPreview(null)} disabled={clientSaving}>Annuler</Btn>
              <Btn onClick={confirmClient} disabled={clientSaving} icon={clientSaving ? Loader2 : CheckCircle2}>
                {clientSaving ? "Création..." : "Créer ce client"}
              </Btn>
            </div>
          </Card>
        )}

        {result && itemIntent(activeDraft) === "draft_devis" && (
          <Card>
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Brouillon IA</span>
                  <StatusPill status={activeDraft.status} />
                  <IntentPill intent={itemIntent(activeDraft)} />
                </div>
                <h3 className="text-lg font-semibold" style={{ color: "var(--text)" }}>{result.title}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>{result.summary}</p>
              </div>
              <div className="px-4 py-3 rounded-xl text-right" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                <div className="text-xs font-medium">Total estimé HT</div>
                <div className="font-mono text-xl font-semibold">{EUR(total || 0)}</div>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl text-sm mb-4" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
              Ce brouillon IA n'est pas encore enregistré.
            </div>

            {activeDraft.prompt && (
              <div className="px-3 py-2 rounded-xl text-sm mb-4" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                <span className="font-medium" style={{ color: "var(--text)" }}>Prompt : </span>{activeDraft.prompt}
              </div>
            )}

            <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--border)" }}>
              {(result.lines || []).map((line, index) => {
                const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                return (
                  <div key={`${line.label}-${index}`} className="grid md:grid-cols-[1fr_90px_120px_120px] gap-2 px-4 py-3 text-sm" style={{ borderTop: index ? "1px solid var(--border2)" : "none" }}>
                    <div>
                      <div className="font-medium" style={{ color: "var(--text)" }}>{line.label}</div>
                      {line.description && <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>{line.description}</div>}
                    </div>
                    <div className="font-mono md:text-right" style={{ color: "var(--muted)" }}>x {line.quantity}</div>
                    <div className="font-mono md:text-right" style={{ color: "var(--muted)" }}>{EUR(line.unitPrice)}</div>
                    <div className="font-mono font-semibold md:text-right" style={{ color: "var(--text)" }}>{EUR(lineTotal)}</div>
                  </div>
                );
              })}
            </div>

            {(result.paymentTerms || result.legalMentions) && (
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                {result.paymentTerms && (
                  <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                    <span className="font-medium" style={{ color: "var(--text)" }}>Paiement : </span>{result.paymentTerms}
                  </div>
                )}
                {result.legalMentions && (
                  <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                    <span className="font-medium" style={{ color: "var(--text)" }}>Mentions : </span>{result.legalMentions}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 mt-4">
              <Btn variant="ghost" onClick={deleteDraft} icon={Trash2}>Supprimer de l'historique</Btn>
              <Btn onClick={useDraft} icon={ArrowRight}>Utiliser ce brouillon dans un nouveau devis</Btn>
            </div>
          </Card>
        )}
      </div>

      <Card className="h-fit lg:sticky lg:top-20">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History size={16} style={{ color: "var(--accent)" }} />
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Historique récent</h3>
          </div>
          <button type="button" onClick={loadHistory} disabled={historyLoading} title="Rafraîchir" className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)", border: "1px solid var(--border)" }}>
            <RefreshCw size={14} className={historyLoading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {history.length === 0 && (
            <div className="text-sm rounded-xl px-3 py-4" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
              Aucun brouillon IA pour le moment.
            </div>
          )}
          {history.map((item) => {
            const selected = activeDraft?.id === item.id;
            const intent = itemIntent(item);
            const totalAmount = draftTotal(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openDraft(item.id)}
                className="text-left rounded-xl p-3 transition-colors"
                style={{ background: selected ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${selected ? "var(--accent)" : "var(--border)"}` }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="text-[11px]" style={{ color: "var(--faint)" }}>{formatDate(item.createdAt)}</div>
                  <div className="flex items-center gap-1">
                    <IntentPill intent={intent} />
                    <StatusPill status={item.status} />
                  </div>
                </div>
                <div className="text-sm font-medium line-clamp-2" style={{ color: "var(--text)" }}>{item.title}</div>
                <div className="text-xs mt-1 line-clamp-2" style={{ color: "var(--muted)" }}>{item.prompt}</div>
                {intent === "draft_devis" && (
                  <div className="flex items-center justify-between mt-2 text-[11px] font-mono" style={{ color: "var(--faint)" }}>
                    <span>{lineCount(item)} ligne{lineCount(item) > 1 ? "s" : ""}</span>
                    <span>{EUR(totalAmount || 0)}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
