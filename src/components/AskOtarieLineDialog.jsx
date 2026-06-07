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

export function AskOtarieLineButton({ onClick }) {
  return (
    <Button
      type="button"
      variant="ai"
      size="sm"
      iconLeft={<OtarieOrb size={18} state="idle" glow={false} />}
      onClick={onClick}
    >
      Ask Otarie
    </Button>
  );
}

export function AskOtarieLineDialog({ open, onClose, onInsert }) {
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
      setError(err.message || "Otarie n’a pas réussi à rédiger cette ligne.");
    } finally {
      setLoading(false);
    }
  };

  const insert = () => {
    if (!result) return;
    onInsert({
      label: result.title,
      description: result.description,
      qty: 1,
      price: result.detectedPrice || 0,
    });
    onClose();
  };

  return (
    <DialogShell
      open={open}
      onClose={loading ? undefined : onClose}
      title="Ask Otarie"
      description="Transforme une idée rapide en ligne professionnelle."
      width={560}
      footer={(
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Annuler</Button>
          <Button
            type="button"
            variant="secondary"
            iconLeft={<RotateCcw size={15} />}
            onClick={() => generate()}
            disabled={!result || loading || !prompt.trim()}
          >
            Réessayer
          </Button>
          <Button type="button" variant="ai" onClick={insert} disabled={!result || loading}>
            Insérer
          </Button>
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
            onChange={setPrompt}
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
            <span className="text-sm font-medium">Otarie rédige la ligne…</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--danger-subtle)", color: "var(--danger-fg)", border: "1px solid var(--danger)" }}>
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--faint)" }}>Titre</div>
              <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>{result.title}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--faint)" }}>Description</div>
              <div className="text-sm leading-6" style={{ color: "var(--muted)" }}>{result.description}</div>
            </div>
            {result.detectedPrice && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--faint)" }}>Prix suggéré</div>
                <div className="font-mono text-sm font-semibold" style={{ color: "var(--text)" }}>{EUR(result.detectedPrice)}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </DialogShell>
  );
}
