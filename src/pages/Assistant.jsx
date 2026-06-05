import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, Loader2, Wand2, ArrowRight, Trash2, History, RefreshCw } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { EUR } from "../utils";
import { api } from "../utils/api";

const EXAMPLES = [
  "Site vitrine 5 pages responsive avec formulaire de contact et mise en ligne.",
  "Maintenance mensuelle WordPress : mises à jour, sauvegardes, sécurité, 2h de support.",
  "Refonte d'une landing page SaaS avec design Figma, intégration React et tracking analytics.",
];

const STATUS_LABELS = {
  draft: "brouillon IA",
  used: "utilisé dans un devis",
  deleted: "supprimé",
};

function draftResult(record) {
  return record?.result || record || null;
}

function draftTotal(record) {
  const result = draftResult(record);
  if (Number.isFinite(Number(record?.totalAmount))) return Number(record.totalAmount);
  if (Number.isFinite(Number(result?.total))) return Number(result.total);
  return (result?.lines || []).reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
}

function lineCount(record) {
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

function StatusPill({ status }) {
  const color = status === "used" ? "var(--green)" : status === "deleted" ? "var(--red)" : "var(--accent-text)";
  const bg = status === "used" ? "var(--green-soft)" : status === "deleted" ? "var(--red-soft)" : "var(--accent-soft)";
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ color, background: bg }}>
      {STATUS_LABELS[status] || status || "brouillon IA"}
    </span>
  );
}

export function Assistant({ go }) {
  const [description, setDescription] = useState("");
  const [activeDraft, setActiveDraft] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState("");

  const result = draftResult(activeDraft);
  const total = useMemo(() => draftTotal(activeDraft), [activeDraft]);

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
    const clean = text.trim();
    if (clean.length < 10) {
      setError("Décris la mission en quelques mots de plus.");
      return;
    }

    setDescription(clean);
    setLoading(true);
    setError("");
    try {
      const generated = await api.ai.draftDevis(clean);
      setActiveDraft(generated);
      setHistory(prev => [generated, ...prev.filter(item => item.id !== generated.id)].slice(0, 20));
    } catch (err) {
      setError(err.message || "Impossible de générer le brouillon.");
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
      setError("");
    } catch (err) {
      setError(err.message || "Suppression impossible.");
    }
  };

  const useDraft = async () => {
    if (!activeDraft) return;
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
    <div className="max-w-[1180px] mx-auto w-full p-5 md:p-8 grid lg:grid-cols-[1fr_340px] gap-5">
      <div className="flex flex-col gap-5">
        <Card>
          <div className="flex items-start gap-3 mb-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent)" }}>
              <Sparkles size={18} color="#fff" />
            </div>
            <div>
              <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Générer un brouillon de devis</h2>
              <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
                Décris la mission, je prépare des lignes de devis. Tu valides tout avant sauvegarde.
              </p>
            </div>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Décris la mission</span>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={6}
              placeholder="Ex : création d'un site vitrine pour une photographe, 5 pages, galerie, formulaire de contact, optimisation mobile et mise en ligne."
              className="px-4 py-3 rounded-xl text-sm outline-none resize-none"
              style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
            />
          </label>

          <div className="flex flex-wrap gap-2 mt-3">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => generate(example)}
                disabled={loading}
                className="text-[12px] px-3 py-1.5 rounded-full text-left transition-colors"
                style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)", opacity: loading ? 0.6 : 1 }}
              >
                {example}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 px-3 py-2 rounded-xl text-sm" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
              {error}
            </div>
          )}

          <div className="flex justify-end mt-4">
            <Btn onClick={() => generate()} disabled={loading} icon={loading ? Loader2 : Wand2}>
              {loading ? "Génération..." : "Générer un brouillon"}
            </Btn>
          </div>
        </Card>

        {result && (
          <Card>
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Brouillon IA</span>
                  <StatusPill status={activeDraft.status} />
                </div>
                <h3 className="text-lg font-semibold" style={{ color: "var(--text)" }}>{result.title}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>{result.summary}</p>
              </div>
              <div className="px-4 py-3 rounded-xl text-right" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                <div className="text-xs font-medium">Total estimé HT</div>
                <div className="font-mono text-xl font-semibold">{EUR(total)}</div>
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
                  <StatusPill status={item.status} />
                </div>
                <div className="text-sm font-medium line-clamp-2" style={{ color: "var(--text)" }}>{item.title}</div>
                <div className="text-xs mt-1 line-clamp-2" style={{ color: "var(--muted)" }}>{item.prompt}</div>
                <div className="flex items-center justify-between mt-2 text-[11px] font-mono" style={{ color: "var(--faint)" }}>
                  <span>{lineCount(item)} ligne{lineCount(item) > 1 ? "s" : ""}</span>
                  <span>{EUR(draftTotal(item))}</span>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
