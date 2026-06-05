import React, { useMemo, useState } from "react";
import { Sparkles, Loader2, Wand2, ArrowRight } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { EUR } from "../utils";
import { api } from "../utils/api";

const EXAMPLES = [
  "Site vitrine 5 pages responsive avec formulaire de contact et mise en ligne.",
  "Maintenance mensuelle WordPress : mises à jour, sauvegardes, sécurité, 2h de support.",
  "Refonte d'une landing page SaaS avec design Figma, intégration React et tracking analytics.",
];

function toPrefill(draft) {
  return {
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

export function Assistant({ go }) {
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const total = useMemo(() => {
    return (draft?.lines || []).reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
  }, [draft]);

  const generate = async (text = description) => {
    const clean = text.trim();
    if (clean.length < 10) {
      setError("Décris la mission en quelques mots de plus.");
      return;
    }

    setDescription(clean);
    setLoading(true);
    setError("");
    setDraft(null);
    try {
      const generated = await api.ai.draftDevis(clean);
      setDraft(generated);
    } catch (err) {
      setError(err.message || "Impossible de générer le brouillon.");
    } finally {
      setLoading(false);
    }
  };

  const useDraft = () => {
    if (!draft) return;
    go("devis-new", null, toPrefill(draft));
  };

  return (
    <div className="max-w-[920px] mx-auto w-full p-5 md:p-8 flex flex-col gap-5">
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

      {draft && (
        <Card>
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--faint)" }}>Brouillon généré</div>
              <h3 className="text-lg font-semibold" style={{ color: "var(--text)" }}>{draft.title}</h3>
              <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>{draft.summary}</p>
            </div>
            <div className="px-4 py-3 rounded-xl text-right" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
              <div className="text-xs font-medium">Total estimé HT</div>
              <div className="font-mono text-xl font-semibold">{EUR(total)}</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--border)" }}>
            {(draft.lines || []).map((line, index) => {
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

          {(draft.paymentTerms || draft.legalMentions) && (
            <div className="grid md:grid-cols-2 gap-3 mt-4">
              {draft.paymentTerms && (
                <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                  <span className="font-medium" style={{ color: "var(--text)" }}>Paiement : </span>{draft.paymentTerms}
                </div>
              )}
              {draft.legalMentions && (
                <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                  <span className="font-medium" style={{ color: "var(--text)" }}>Mentions : </span>{draft.legalMentions}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end mt-4">
            <Btn onClick={useDraft} icon={ArrowRight}>Utiliser ce brouillon</Btn>
          </div>
        </Card>
      )}
    </div>
  );
}
