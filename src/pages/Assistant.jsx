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

const ACTION_LABELS = {
  draft_devis: "Action détectée : brouillon de devis",
  create_client: "Action détectée : création client",
};

const WAITING_MESSAGES = [
  "Otarie réfléchit...",
  "Je structure ton brouillon...",
  "Je prépare les lignes du devis...",
  "Le modèle local peut prendre quelques secondes...",
];

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function emptyClientPreview() {
  return { name: "", contact: "", email: "", phone: "", city: "", color: "#5B57E0" };
}

function cleanExtractedName(value = "") {
  return value
    .replace(/["“”]/g, "")
    .replace(/\b(?:creer|créer|cree|crée|creez|créez|ajoute|ajouter|ajoutez|nouveau|nouvelle|client|cliente|nomme|nommé|nommee|nommée)\b/gi, " ")
    .replace(/(?:qui\s+s['’]?appelle|s['’]?appelle|s\s+appelle)/gi, " ")
    .replace(/\b(?:email|mail|tel|telephone|téléphone|ville)\b\s*[:=]?.*$/i, "")
    .replace(/\s+(?:à|a)\s+[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þa-zà-ÿ' -]{1,}$/i, "")
    .replace(/^[\s:;,.\-]+|[\s:;,.\-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseClientRequest(text) {
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
  const phone = text.match(/(?:\+?\d[\d .-]{6,}\d)/)?.[0]?.trim() || "";
  const city = text.match(/(?:ville|à|a)\s+([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þa-zà-ÿ' -]{1,})(?:[,.;]|$)/)?.[1]?.trim() || "";
  const patterns = [
    /(?:qui\s+s['’]?appelle|s['’]?appelle|s\s+appelle|nomm[eé]e?)\s+([^,.;\n]+)/i,
    /^\s*(?:nouveau|nouvelle)\s+client(?:e)?\s*[:\-]?\s*([^,.;\n]+)/i,
    /^\s*client(?:e)?\s*[:\-]?\s*([^,.;\n]+)/i,
    /(?:cr[eé]er?|cr[eé]e|cr[eé]ez|ajoute(?:r|z)?|ajouter)\s+(?:moi\s+)?(?:un|une|le|la)?\s*(?:nouveau|nouvelle)?\s*client(?:e)?\s+([^,.;\n]+)/i,
  ];

  let name = "";
  for (const pattern of patterns) {
    const candidate = cleanExtractedName(text.match(pattern)?.[1] || "");
    if (candidate) {
      name = candidate;
      break;
    }
  }

  return { ...emptyClientPreview(), name, email, phone, city };
}

function detectIntent(text, mode) {
  if (mode !== "auto") return mode;

  const normalized = normalizeText(text);
  const hasClientWord = /\bclient(?:e)?\b/.test(normalized);
  const hasCreateClientVerb = /\b(cree|creer|ajoute|ajouter|nouveau|nouvelle)\b/.test(normalized);
  const startsWithClient = /^\s*client(?:e)?\b/i.test(normalized);
  if ((hasClientWord && hasCreateClientVerb) || startsWithClient) return "create_client";

  const wantsQuote = /\b(devis|prestation|prestations|projet|site|site web|wordpress|landing|seo|application|app|maintenance|mission|refonte|developpement|developper|formulaire|budget|tarif|prix|euros?|eur)\b/.test(normalized) || /\d+\s*€/.test(text);
  if (wantsQuote) return "draft_devis";

  return "unknown";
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
  return { ...emptyClientPreview(), ...(draft.result || {}), aiDraftId: draft.id, status: draft.status };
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

function OtaMascot({ state = "idle", message, slowModel }) {
  const isLoading = state === "loading";
  const isSuccess = state === "success";
  const isError = state === "error";
  const label = isLoading ? "Otarie IA travaille" : isSuccess ? "Otarie IA contente" : isError ? "Otarie IA signale une erreur" : "Otarie IA au repos";

  return (
    <div className={`ota-mascot-card ota-mascot-${state}`} aria-live={isLoading ? "polite" : "off"}>
      <style>{`
        .ota-mascot-card {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-top: 16px;
          padding: 14px;
          border: 1px solid var(--border);
          border-radius: 18px;
          background: linear-gradient(135deg, var(--surface2), var(--surface));
          overflow: hidden;
          position: relative;
        }
        .ota-mascot-card::after {
          content: "";
          position: absolute;
          inset: auto -40px -54px auto;
          width: 140px;
          height: 140px;
          border-radius: 999px;
          background: var(--accent-soft);
          opacity: .55;
          pointer-events: none;
        }
        .ota-mascot-stage {
          width: 96px;
          height: 86px;
          flex: 0 0 96px;
          display: grid;
          place-items: center;
          position: relative;
          z-index: 1;
        }
        .ota-mascot-svg {
          width: 92px;
          height: 82px;
          overflow: visible;
          filter: drop-shadow(0 10px 16px rgba(15, 23, 42, .12));
        }
        .ota-mascot-body {
          transform-origin: 54px 54px;
          transition: transform .24s ease;
        }
        .ota-mascot-loading .ota-mascot-body {
          animation: ota-bob 1.55s ease-in-out infinite;
        }
        .ota-mascot-success .ota-mascot-body {
          animation: ota-pop .7s ease-out 1;
        }
        .ota-mascot-flipper {
          transform-origin: 38px 57px;
        }
        .ota-mascot-loading .ota-mascot-flipper {
          animation: ota-wave 1.2s ease-in-out infinite;
        }
        .ota-mascot-tail {
          transform-origin: 76px 57px;
        }
        .ota-mascot-loading .ota-mascot-tail {
          animation: ota-tail 1.15s ease-in-out infinite;
        }
        .ota-eye {
          transform-origin: center;
          animation: ota-blink 4.2s ease-in-out infinite;
        }
        .ota-mascot-loading .ota-eye {
          animation: ota-blink 2.8s ease-in-out infinite;
        }
        .ota-bubble {
          opacity: 0;
          transform-origin: center;
        }
        .ota-mascot-loading .ota-bubble-one {
          animation: ota-bubble 1.8s ease-in-out infinite;
        }
        .ota-mascot-loading .ota-bubble-two {
          animation: ota-bubble 1.8s ease-in-out .35s infinite;
        }
        .ota-mascot-loading .ota-bubble-three {
          animation: ota-bubble 1.8s ease-in-out .7s infinite;
        }
        .ota-spark {
          opacity: 0;
          transform-origin: center;
        }
        .ota-mascot-success .ota-spark {
          animation: ota-spark .9s ease-out 1;
        }
        .ota-mascot-copy {
          min-width: 0;
          position: relative;
          z-index: 1;
        }
        .ota-mascot-kicker {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .08em;
          text-transform: uppercase;
          color: var(--faint);
        }
        .ota-mascot-message {
          margin-top: 3px;
          color: var(--text);
          font-size: 14px;
          font-weight: 650;
        }
        .ota-mascot-subcopy {
          margin-top: 3px;
          color: var(--muted);
          font-size: 12px;
        }
        .ota-mascot-progress {
          height: 5px;
          max-width: 330px;
          margin-top: 10px;
          border-radius: 999px;
          background: var(--border2);
          overflow: hidden;
        }
        .ota-mascot-progress > span {
          display: block;
          height: 100%;
          width: 42%;
          border-radius: inherit;
          background: var(--accent);
          animation: ota-progress 1.35s ease-in-out infinite;
        }
        .ota-mascot-error .ota-mascot-message {
          color: var(--red);
        }
        .ota-mascot-success .ota-mascot-message {
          color: var(--green);
        }
        @media (max-width: 560px) {
          .ota-mascot-card {
            align-items: flex-start;
            gap: 10px;
          }
          .ota-mascot-stage {
            width: 76px;
            height: 72px;
            flex-basis: 76px;
          }
          .ota-mascot-svg {
            width: 74px;
            height: 66px;
          }
        }
        @keyframes ota-bob {
          0%, 100% { transform: translateY(0) rotate(-1deg); }
          50% { transform: translateY(-5px) rotate(1deg); }
        }
        @keyframes ota-pop {
          0% { transform: scale(.96) translateY(2px); }
          55% { transform: scale(1.04) translateY(-4px); }
          100% { transform: scale(1) translateY(0); }
        }
        @keyframes ota-wave {
          0%, 100% { transform: rotate(-5deg); }
          50% { transform: rotate(13deg); }
        }
        @keyframes ota-tail {
          0%, 100% { transform: rotate(2deg); }
          50% { transform: rotate(-9deg); }
        }
        @keyframes ota-blink {
          0%, 92%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(.12); }
        }
        @keyframes ota-bubble {
          0% { opacity: 0; transform: translateY(8px) scale(.7); }
          20% { opacity: .85; }
          100% { opacity: 0; transform: translateY(-16px) scale(1.1); }
        }
        @keyframes ota-spark {
          0% { opacity: 0; transform: scale(.5) rotate(0deg); }
          45% { opacity: 1; transform: scale(1) rotate(12deg); }
          100% { opacity: 0; transform: scale(1.2) rotate(24deg); }
        }
        @keyframes ota-progress {
          0% { transform: translateX(-120%); }
          50% { transform: translateX(85%); }
          100% { transform: translateX(260%); }
        }
      `}</style>
      <div className="ota-mascot-stage" aria-label={label}>
        <svg className="ota-mascot-svg" viewBox="0 0 110 92" role="img" aria-hidden="true">
          <circle className="ota-bubble ota-bubble-one" cx="78" cy="18" r="4" fill="var(--accent)" opacity="0.25" />
          <circle className="ota-bubble ota-bubble-two" cx="91" cy="27" r="3" fill="var(--accent)" opacity="0.25" />
          <circle className="ota-bubble ota-bubble-three" cx="82" cy="36" r="2.5" fill="var(--accent)" opacity="0.25" />
          <path className="ota-spark" d="M83 14 L86 20 L92 22 L86 25 L83 31 L80 25 L74 22 L80 20 Z" fill="var(--green)" />
          <g className="ota-mascot-body">
            <path className="ota-mascot-tail" d="M77 55 C93 43 104 46 103 58 C96 57 91 62 84 68 Z" fill="var(--accent)" opacity="0.92" />
            <path d="M24 55 C25 33 41 22 61 25 C79 28 90 43 85 61 C80 79 55 83 37 75 C28 71 23 64 24 55 Z" fill="var(--accent)" />
            <path d="M34 55 C37 42 48 36 62 38 C72 40 78 48 77 59 C75 72 58 76 45 71 C37 68 33 62 34 55 Z" fill="var(--surface)" opacity="0.86" />
            <path className="ota-mascot-flipper" d="M37 59 C27 60 20 66 18 77 C28 78 37 73 43 64 Z" fill="var(--accent-text)" opacity="0.95" />
            <path d="M57 23 C55 15 61 10 68 12 C68 19 64 23 57 23 Z" fill="var(--accent-text)" opacity="0.92" />
            <ellipse cx="43" cy="45" rx="3.8" ry="4.2" fill="var(--text)" className="ota-eye" />
            <ellipse cx="63" cy="45" rx="3.8" ry="4.2" fill="var(--text)" className="ota-eye" />
            <circle cx="44.4" cy="43.5" r="1" fill="var(--surface)" />
            <circle cx="64.4" cy="43.5" r="1" fill="var(--surface)" />
            <ellipse cx="53" cy="52" rx="3.7" ry="2.4" fill="var(--text)" opacity="0.78" />
            <path d={isError ? "M43 60 C48 55 58 55 63 60" : "M43 58 C49 64 58 64 64 58"} fill="none" stroke="var(--text)" strokeWidth="2.8" strokeLinecap="round" />
            {isSuccess && <path d="M69 36 L73 40 L81 31" fill="none" stroke="var(--green)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
            {isError && <g><circle cx="72" cy="34" r="8" fill="var(--red-soft)" /><path d="M72 29 L72 35" stroke="var(--red)" strokeWidth="2.2" strokeLinecap="round" /><circle cx="72" cy="39" r="1.4" fill="var(--red)" /></g>}
          </g>
        </svg>
      </div>
      <div className="ota-mascot-copy">
        <div className="ota-mascot-kicker">Otarie IA</div>
        <div className="ota-mascot-message">{message}</div>
        <div className="ota-mascot-subcopy">
          {isLoading && slowModel ? "Premier appel ou CPU occupé : ça peut prendre un peu plus longtemps." : "Toujours une validation humaine avant création."}
        </div>
        {isLoading && <div className="ota-mascot-progress" aria-hidden="true"><span /></div>}
      </div>
    </div>
  );
}

export function Assistant({ go, onCreateClient, toast }) {
  const [description, setDescription] = useState("");
  const [intentMode, setIntentMode] = useState("auto");
  const [detectedIntent, setDetectedIntent] = useState("");
  const [activeDraft, setActiveDraft] = useState(null);
  const [clientPreview, setClientPreview] = useState(null);
  const [clientNotice, setClientNotice] = useState("");
  const [showClarification, setShowClarification] = useState(false);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clientSaving, setClientSaving] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [slowModel, setSlowModel] = useState(false);
  const [waitingMessageIndex, setWaitingMessageIndex] = useState(0);
  const [error, setError] = useState("");

  const result = draftResult(activeDraft);
  const total = useMemo(() => draftTotal(activeDraft), [activeDraft]);
  const mascotState = loading ? "loading" : error ? "error" : result && itemIntent(activeDraft) === "draft_devis" ? "success" : "idle";
  const mascotMessage = loading
    ? WAITING_MESSAGES[waitingMessageIndex]
    : error
      ? "Je n’ai pas réussi cette fois. Le message juste dessous explique quoi corriger."
      : mascotState === "success"
        ? "Brouillon prêt. Tu peux le vérifier avant de l’utiliser."
        : "Décris ta demande, je choisis le bon workflow.";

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

  const generate = async (text = description, forcedMode = intentMode) => {
    if (loading || clientSaving) return;
    const clean = text.trim();
    if (clean.length < 4) {
      setError("Décris ce que tu veux faire en quelques mots de plus.");
      return;
    }

    setDescription(clean);
    setError("");
    setClientNotice("");
    setShowClarification(false);
    setDetectedIntent("");
    const intent = detectIntent(clean, forcedMode);

    if (intent === "unknown") {
      setActiveDraft(null);
      setClientPreview(null);
      setShowClarification(true);
      return;
    }

    setDetectedIntent(intent);

    if (intent === "create_client") {
      const client = parseClientRequest(clean);
      setActiveDraft(null);
      setClientPreview(client);
      if (!client.name) {
        setClientNotice("Je n’ai pas trouvé le nom du client. Complète les informations.");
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

  const chooseClarification = (intent) => {
    setIntentMode(intent);
    generate(description, intent);
  };

  const openDraft = async (id) => {
    setError("");
    setClientNotice("");
    setShowClarification(false);
    try {
      const draft = await api.ai.getDraft(id);
      setActiveDraft(draft);
      setDescription(draft.prompt || "");
      setDetectedIntent(itemIntent(draft));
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
      setClientNotice("");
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
      const payload = {
        name: clientPreview.name.trim(),
        contact: clientPreview.contact?.trim() || null,
        email: clientPreview.email?.trim() || null,
        phone: clientPreview.phone?.trim() || null,
        city: clientPreview.city?.trim() || null,
        color: clientPreview.color || "#5B57E0",
      };
      const created = await onCreateClient(payload);
      if (clientPreview.aiDraftId) {
        try {
          const usedDraft = await api.ai.markDraftUsed(clientPreview.aiDraftId);
          setHistory(prev => prev.map(item => item.id === usedDraft.id ? usedDraft : item));
        } catch {
          // La création client a réussi ; l'historique ne doit pas bloquer le workflow.
        }
      }
      toast?.(`Client ${created.name} créé`);
      setClientPreview(null);
      setActiveDraft(null);
      setClientNotice("");
      setDetectedIntent("");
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

          <OtaMascot state={mascotState} message={mascotMessage} slowModel={slowModel} />

          <div className="mt-4 mb-3">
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

          {detectedIntent && (
            <div className="mt-4 px-3 py-2 rounded-xl text-sm font-medium" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
              {ACTION_LABELS[detectedIntent]}
            </div>
          )}

          {showClarification && (
            <div className="mt-4 px-4 py-3 rounded-xl" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
              <div className="text-sm font-medium" style={{ color: "var(--text)" }}>
                Je peux t’aider à créer un client ou préparer un brouillon de devis. Que veux-tu faire ?
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <Btn variant="ghost" onClick={() => chooseClarification("create_client")} disabled={loading || clientSaving} icon={UserPlus}>Créer un client</Btn>
                <Btn onClick={() => chooseClarification("draft_devis")} disabled={loading || clientSaving} icon={Wand2}>Préparer un devis</Btn>
              </div>
            </div>
          )}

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
                <h3 className="text-lg font-semibold mt-1" style={{ color: "var(--text)" }}>{clientPreview.name || "Nouveau client"}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Vérifie les informations, puis confirme la création.</p>
              </div>
            </div>

            {clientNotice && (
              <div className="px-3 py-2 rounded-xl text-sm mb-4" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                {clientNotice}
              </div>
            )}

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
