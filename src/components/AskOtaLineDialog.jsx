import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button, AiPromptBar, OtarieOrb } from "../design-system";
import { DialogShell } from "./DialogShell";
import { EUR } from "../utils";
import { api } from "../utils/api";

const EXAMPLES = [
  "CRM pour gérer les leads avec import des données existantes et formation utilisateur.",
  "SEO local pour une pharmacie.",
  "Refonte d'un site WordPress avec optimisation mobile.",
];

export function AskOtaLineButton({ onClick }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      iconLeft={<OtarieOrb size={18} state="idle" glow={false} />}
      onClick={onClick}
    >
      Ask Ota
    </Button>
  );
}

export function AskOtaLineDialog({ open, onClose, onInsert }) {
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const readyLines = result?.status === "ready" && Array.isArray(result.lines) ? result.lines : [];
  const isClarification = result?.status === "clarification";

  useEffect(() => {
    if (!open) {
      setPrompt("");
      setResult(null);
      setLoading(false);
      setError("");
    }
  }, [open]);

  const generate = async (value = prompt) => {
    const description = value.trim();
    if (!description || loading) return;

    setLoading(true);
    setError("");
    try {
      const suggestion = await api.ai.askLine(description);
      setResult(suggestion);
    } catch (err) {
      setError(err.message || "Ota n’a pas réussi à rédiger ces lignes.");
    } finally {
      setLoading(false);
    }
  };

  const insert = () => {
    if (!readyLines.length) return;
    onInsert(readyLines.map((line) => ({
      label: line.title,
      description: line.description,
      qty: 1,
      price: line.detectedPrice || 0,
    })));
    onClose();
  };

  const edit = () => {
    setResult(null);
    setError("");
  };

  const handlePromptChange = (value) => {
    setPrompt(value);
    if (result) setResult(null);
    if (error) setError("");
  };

  return (
    <DialogShell
      open={open}
      onClose={loading ? undefined : onClose}
      title="Ask Ota"
      description="Transforme une idée rapide en lignes professionnelles."
      width={560}
      footer={(
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Annuler</Button>
          {result && (
            <Button type="button" variant="secondary" onClick={edit} disabled={loading}>
              Modifier
            </Button>
          )}
          {readyLines.length > 0 && (
            <>
              <Button
                type="button"
                variant="secondary"
                iconLeft={<RotateCcw size={15} />}
                onClick={() => generate()}
                disabled={loading || !prompt.trim()}
              >
                Réessayer
              </Button>
              <Button type="button" variant="primary" onClick={insert} disabled={loading}>
                {readyLines.length > 1 ? "Insérer toutes les lignes" : "Insérer"}
              </Button>
            </>
          )}
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>
            Décris rapidement la prestation
          </span>
          <AiPromptBar
            value={prompt}
            onChange={handlePromptChange}
            onSubmit={generate}
            disabled={loading}
            placeholder="Ex : CRM avec migration des données et formation 1200€"
            orb={<OtarieOrb size={28} state={loading ? "generating" : "idle"} glow={false} />}
          />
        </label>

        {!result && !loading && !error && (
          <div className="flex flex-col gap-1.5 text-[12px]" style={{ color: "var(--faint)" }}>
            {EXAMPLES.map((example) => (
              <button
                type="button"
                key={example}
                onClick={() => setPrompt(example)}
                className="text-left rounded-lg px-3 py-2 transition-colors"
                style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: "var(--ai-grad-soft)", color: "var(--ai-fg)", border: "1px solid var(--border)" }}>
            <OtarieOrb size={32} state="generating" glow={false} />
            <span className="text-sm font-medium">Ota rédige les lignes…</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--danger-subtle)", color: "var(--danger-fg)", border: "1px solid var(--danger)" }}>
            {error}
          </div>
        )}

        {isClarification && (
          <div className="rounded-xl p-4 flex flex-col gap-2" style={{ background: "var(--ai-grad-soft)", border: "1px solid var(--border)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--ai-fg)" }}>Question de clarification</div>
            <div className="text-sm leading-6" style={{ color: "var(--text)" }}>{result.question}</div>
          </div>
        )}

        {readyLines.length > 0 && (
          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
              {readyLines.length > 1 ? "Lignes générées" : "Ligne générée"}
            </div>
            {readyLines.map((line, index) => (
              <div key={`${line.title}-${index}`} className="rounded-lg p-3" style={{ background: "var(--surface)", border: "1px solid var(--border2)" }}>
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 text-sm font-semibold" style={{ color: "var(--success-fg)" }}>✓</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                      <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>{line.title}</div>
                      {line.detectedPrice && <div className="font-mono text-xs font-semibold" style={{ color: "var(--text)" }}>{EUR(line.detectedPrice)}</div>}
                    </div>
                    <div className="text-xs leading-5 mt-1" style={{ color: "var(--muted)" }}>{line.description}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DialogShell>
  );
}
