import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, Wand2, ArrowRight, Trash2, History, RefreshCw } from "lucide-react";
import { Badge, Button, Card, IconButton, OtarieMascot, OtarieOrb, ProgressBar, Textarea } from "../design-system";
import { EUR } from "../utils";
import { api } from "../utils/api";

const EXAMPLES = [
  "CRM à 1200 euros",
  "SEO à 900 €",
  "Site WordPress avec formulaire de contact et SEO pour 3500 euros",
];

const STATUS_LABELS = {
  draft: "brouillon IA",
  used: "utilisé",
  deleted: "supprimé",
};

const STATUS_VARIANTS = {
  draft: "ai",
  used: "success",
  deleted: "danger",
};

const INTENT_LABELS = {
  draft_devis: "devis",
};

const ACTION_LABELS = {
  draft_devis: "Action détectée : brouillon de devis",
};

const WAITING_MESSAGES = [
  "Otarie réfléchit...",
  "Je structure ton brouillon...",
  "Je prépare les lignes du devis...",
  "Le modèle local peut prendre quelques secondes...",
];

function detectIntent() {
  return "draft_devis";
}

function itemIntent(record) {
  return record?.intent || "draft_devis";
}

function draftResult(record) {
  return record?.result || record || null;
}

function quoteResult(record) {
  const result = draftResult(record);
  if (!result) return null;
  return result.quote || result;
}

function draftTotal(record) {
  if (itemIntent(record) !== "draft_devis") return null;
  const result = draftResult(record);
  const quote = quoteResult(record);
  if (Number.isFinite(Number(record?.totalAmount))) return Number(record.totalAmount);
  if (Number.isFinite(Number(quote?.total))) return Number(quote.total);
  if (Number.isFinite(Number(result?.total))) return Number(result.total);
  return (quote?.lines || []).reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
}

function lineCount(record) {
  if (itemIntent(record) !== "draft_devis") return 0;
  const quote = quoteResult(record);
  return Number(record?.lineCount) || (Array.isArray(quote?.lines) ? quote.lines.length : 0);
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function toPrefill(record) {
  const draft = quoteResult(record);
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
    clientId: "",
  };
}

function StatusPill({ status }) {
  return <Badge variant={STATUS_VARIANTS[status] || "ai"} size="sm" dot>{STATUS_LABELS[status] || status || "brouillon IA"}</Badge>;
}

function IntentPill({ intent }) {
  return <Badge variant="outline" size="sm">{INTENT_LABELS[intent] || intent || "devis"}</Badge>;
}

function AssistantMascot({ state = "idle", message, slowModel }) {
  const loading = state === "loading";
  const error = state === "error";
  const success = state === "success";
  const mascotState = success ? "success" : error ? "error" : "idle";

  return (
    <div className="otb-assistant-mascot" aria-live={loading ? "polite" : "off"}>
      <div className="otb-assistant-mascot__visual" aria-hidden="true">
        {loading ? (
          <OtarieOrb size={54} state="generating" />
        ) : (
          <OtarieMascot size={72} state={mascotState} variant="head" wave={mascotState === "idle"} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-[.08em]" style={{ color: "var(--text-subtle)" }}>Otarie IA</div>
        <div className="mt-1 text-sm font-semibold" style={{ color: error ? "var(--danger-fg)" : success ? "var(--success-fg)" : "var(--text-strong)" }}>{message}</div>
        <div className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
          {loading && slowModel ? "Premier appel ou CPU occupé : ça peut prendre un peu plus longtemps." : "Toujours une validation humaine avant création."}
        </div>
        {loading && <div className="mt-3"><ProgressBar tone="ai" indeterminate size="sm" /></div>}
      </div>
    </div>
  );
}

function AssistantNotice({ tone = "info", children }) {
  const styles = {
    info: ["var(--info-subtle)", "var(--info-fg)"],
    warning: ["var(--warning-subtle)", "var(--warning-fg)"],
    danger: ["var(--danger-subtle)", "var(--danger-fg)"],
    ai: ["var(--ai-grad-soft)", "var(--ai-fg)"],
  };
  const [background, color] = styles[tone] || styles.info;
  return <div className="px-3 py-2 rounded-xl text-sm" style={{ background, color }}>{children}</div>;
}

function DraftLines({ lines = [] }) {
  return (
    <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--border)" }}>
      {lines.map((line, index) => {
        const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
        const explicit = line.priceSource === "explicit";
        return (
          <div key={`${line.label}-${index}`} className="grid md:grid-cols-[1fr_90px_120px_120px] gap-2 px-4 py-3 text-sm" style={{ borderTop: index ? "1px solid var(--divider)" : "none" }}>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium" style={{ color: "var(--text-strong)" }}>{line.label}</span>
                <Badge variant={explicit ? "success" : "warning"} size="sm">{explicit ? "prix explicite" : "estimé"}</Badge>
              </div>
              {line.description && <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{line.description}</div>}
            </div>
            <div className="otb-money md:text-right" style={{ color: "var(--text-muted)" }}>x {line.quantity}</div>
            <div className="otb-money md:text-right" style={{ color: "var(--text-muted)" }}>{EUR(line.unitPrice)}</div>
            <div className="otb-money font-semibold md:text-right" style={{ color: "var(--text-strong)" }}>{EUR(lineTotal)}</div>
          </div>
        );
      })}
    </div>
  );
}

export function Assistant({ go }) {
  const [description, setDescription] = useState("");
  const [detectedIntent, setDetectedIntent] = useState("");
  const [activeDraft, setActiveDraft] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [slowModel, setSlowModel] = useState(false);
  const [waitingMessageIndex, setWaitingMessageIndex] = useState(0);
  const [error, setError] = useState("");

  const result = quoteResult(activeDraft);
  const briefWarnings = draftResult(activeDraft)?.warnings || [];
  const total = useMemo(() => draftTotal(activeDraft), [activeDraft]);
  const mascotState = loading ? "loading" : error ? "error" : result && itemIntent(activeDraft) === "draft_devis" ? "success" : "idle";
  const mascotMessage = loading
    ? WAITING_MESSAGES[waitingMessageIndex]
    : error
      ? "Je n’ai pas réussi cette fois. Le message juste dessous explique quoi corriger."
      : mascotState === "success"
        ? "Brouillon prêt. Tu peux le vérifier avant de l’utiliser."
        : "Décris le contenu du devis, je le structure sans gérer le client.";

  useEffect(() => {
    if (!loading) {
      setSlowModel(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlowModel(true), 20000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    if (!loading) {
      setWaitingMessageIndex(0);
      return undefined;
    }
    const interval = window.setInterval(() => {
      setWaitingMessageIndex(index => (index + 1) % WAITING_MESSAGES.length);
    }, 3200);
    return () => window.clearInterval(interval);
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
    if (loading) return;
    const clean = text.trim();
    if (clean.length < 4) {
      setError("Décris ce que tu veux faire en quelques mots de plus.");
      return;
    }

    setDescription(clean);
    setError("");
    setDetectedIntent("");
    const intent = detectIntent();
    setDetectedIntent(intent);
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
      setDetectedIntent(itemIntent(draft));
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
      setDetectedIntent("");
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

  return (
    <div className="otb-ds-scope max-w-[1180px] mx-auto w-full p-5 md:p-8 grid lg:grid-cols-[1fr_340px] gap-5">
      <style>{`
        .otb-assistant-mascot{ display:flex; align-items:center; gap:14px; margin-top:16px; padding:16px; border:1px solid rgba(255,122,92,.22); border-radius:var(--radius-xl); background:var(--ai-grad-soft); }
        .otb-assistant-mascot__visual{ width:72px; height:72px; display:grid; place-items:center; flex:none; }
        .otb-assistant-example{ padding:7px 12px; border-radius:var(--radius-pill); border:1px solid var(--border); background:var(--surface-sunken); color:var(--text-muted); font-size:var(--fs-caption); text-align:left; }
        .otb-assistant-example:hover:not(:disabled){ background:var(--surface-hover); color:var(--text-strong); }
        .otb-history-item{ text-align:left; border-radius:var(--radius-lg); padding:12px; transition:var(--transition-colors); }
        .otb-history-item:hover{ background:var(--surface-hover)!important; }
        @media (max-width: 640px){
          .otb-assistant-mascot{ align-items:flex-start; }
          .otb-assistant-mascot__visual{ width:58px; height:58px; }
        }
      `}</style>

      <div className="flex flex-col gap-5">
        <Card>
          <div className="flex items-start gap-3 mb-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--ai-grad)", color: "#fff", boxShadow: "var(--ai-glow)" }}>
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: "var(--text-strong)" }}>Assistant IA</h2>
              <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                Structure un brouillon de devis. Le client sera choisi dans l'éditeur.
              </p>
            </div>
          </div>

          <AssistantMascot state={mascotState} message={mascotMessage} slowModel={slowModel} />

          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium" style={{ color: "var(--text-strong)" }}>Décris ta demande</span>
            <Textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={6}
              disabled={loading}
              placeholder="Ex : CRM à 1200 euros, SEO à 900 €, ou site WordPress avec formulaire et SEO pour 3500 euros."
              style={{ resize: "none" }}
            />
          </label>

          <div className="flex flex-wrap gap-2 mt-3">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => generate(example)}
                disabled={loading}
                className="otb-assistant-example"
                style={{ opacity: loading ? 0.6 : 1 }}
              >
                {example}
              </button>
            ))}
          </div>

          {detectedIntent && <div className="mt-4"><AssistantNotice tone="ai">{ACTION_LABELS[detectedIntent]}</AssistantNotice></div>}
          {error && <div className="mt-4"><AssistantNotice tone="danger">{error}</AssistantNotice></div>}

          <div className="flex justify-end mt-4">
            <Button onClick={() => generate()} disabled={loading} loading={loading} iconLeft={<Wand2 />}>
              {loading ? "Génération en cours..." : "Générer"}
            </Button>
          </div>
        </Card>

        {result && itemIntent(activeDraft) === "draft_devis" && (
          <Card>
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-subtle)" }}>Brouillon IA</span>
                  <StatusPill status={activeDraft.status} />
                  <IntentPill intent={itemIntent(activeDraft)} />
                </div>
                <h3 className="text-lg font-semibold" style={{ color: "var(--text-strong)" }}>{result.title}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>{result.summary}</p>
              </div>
              <div className="px-4 py-3 rounded-xl text-right" style={{ background: "var(--brand-subtle)", color: "var(--brand-fg)" }}>
                <div className="text-xs font-medium">Total estimé HT</div>
                <div className="otb-money text-xl font-semibold">{EUR(total || 0)}</div>
                {draftResult(activeDraft)?.detectedBudget && (
                  <div className="mt-1 text-[11px]">Budget : {EUR(draftResult(activeDraft).detectedBudget)}</div>
                )}
              </div>
            </div>

            <div className="mb-4"><AssistantNotice tone="warning">Ce brouillon IA n'est pas encore enregistré.</AssistantNotice></div>

            {briefWarnings.length > 0 && (
              <div className="mb-4 flex flex-col gap-2">
                {briefWarnings.map((warning) => (
                  <AssistantNotice key={warning} tone="warning">{warning}</AssistantNotice>
                ))}
              </div>
            )}

            {activeDraft.prompt && (
              <div className="px-3 py-2 rounded-xl text-sm mb-4" style={{ background: "var(--surface-sunken)", color: "var(--text-muted)" }}>
                <span className="font-medium" style={{ color: "var(--text-strong)" }}>Prompt : </span>{activeDraft.prompt}
              </div>
            )}

            <DraftLines lines={result.lines || []} />

            {(result.paymentTerms || result.legalMentions) && (
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                {result.paymentTerms && (
                  <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface-sunken)", color: "var(--text-muted)" }}>
                    <span className="font-medium" style={{ color: "var(--text-strong)" }}>Paiement : </span>{result.paymentTerms}
                  </div>
                )}
                {result.legalMentions && (
                  <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface-sunken)", color: "var(--text-muted)" }}>
                    <span className="font-medium" style={{ color: "var(--text-strong)" }}>Mentions : </span>{result.legalMentions}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 mt-4">
              <Button variant="secondary" onClick={deleteDraft} iconLeft={<Trash2 />}>Supprimer de l'historique</Button>
              <Button onClick={useDraft} iconRight={<ArrowRight />}>
                Utiliser ce brouillon dans un nouveau devis
              </Button>
            </div>
          </Card>
        )}
      </div>

      <Card className="h-fit lg:sticky lg:top-20">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History size={16} style={{ color: "var(--brand)" }} />
            <h3 className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>Historique récent</h3>
          </div>
          <IconButton type="button" onClick={loadHistory} disabled={historyLoading} title="Rafraîchir" aria-label="Rafraîchir" size="sm" variant="outline">
            <RefreshCw size={14} className={historyLoading ? "animate-spin" : ""} />
          </IconButton>
        </div>

        <div className="flex flex-col gap-2">
          {history.length === 0 && (
            <div className="text-sm rounded-xl px-3 py-4" style={{ background: "var(--surface-sunken)", color: "var(--text-muted)" }}>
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
                className="otb-history-item"
                style={{ background: selected ? "var(--brand-subtle)" : "var(--surface-sunken)", border: `1px solid ${selected ? "var(--brand-border)" : "var(--border)"}` }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>{formatDate(item.createdAt)}</div>
                  <div className="flex items-center gap-1">
                    <IntentPill intent={intent} />
                    <StatusPill status={item.status} />
                  </div>
                </div>
                <div className="text-sm font-medium line-clamp-2" style={{ color: "var(--text-strong)" }}>{item.title}</div>
                <div className="text-xs mt-1 line-clamp-2" style={{ color: "var(--text-muted)" }}>{item.prompt}</div>
                {intent === "draft_devis" && (
                  <div className="flex items-center justify-between mt-2 text-[11px] otb-money" style={{ color: "var(--text-subtle)" }}>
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
