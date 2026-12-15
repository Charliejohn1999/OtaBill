import React, { useEffect, useMemo, useRef, useState } from "react";
import { Trash2, ArrowRight } from "lucide-react";
import { Icons, OtarieOrb } from "../components/Icons";
import { api } from "../utils/api";

const SUPPORTED_CURRENCIES = new Set(["CHF", "EUR", "USD", "GBP"]);

function normalizedCurrency(value) {
  const currency = String(value || "").toUpperCase();
  return SUPPORTED_CURRENCIES.has(currency) ? currency : "CHF";
}

function formatMoney(value, currency) {
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency: normalizedCurrency(currency) }).format(Number(value) || 0);
}

function quickPrompts(currency) {
  return [
    { label: "Site vitrine", text: `Site vitrine WordPress de 5 pages avec formulaire de contact et SEO de base pour 3500 ${currency}.` },
    { label: "Refonte", text: `Refonte d'identité visuelle : logo, charte graphique et déclinaisons, 2500 ${currency}.` },
    { label: "CRM", text: `Mise en place d'un CRM sur mesure à 1200 ${currency}.` },
    { label: "SEO mensuel", text: `Accompagnement SEO mensuel : audit, suivi de positions et 2 articles, 900 ${currency} par mois.` },
  ];
}

const STATUS_LABELS = { draft: "brouillon", used: "utilisé", deleted: "supprimé", invalid: "à régénérer" };
const STATUS_TONE = { draft: "accent", used: "success", deleted: "danger", invalid: "danger" };

const WAITING_MESSAGES = [
  "Otarie réfléchit…",
  "Je structure ton brouillon…",
  "Je prépare les lignes du devis…",
  "Le modèle local peut prendre quelques secondes…",
];

function draftResult(record) { return record?.result || record || null; }
function quoteResult(record) {
  const result = draftResult(record);
  if (!result) return null;
  return result.quote || result;
}
function draftTotal(record) {
  const result = draftResult(record);
  const quote = quoteResult(record);
  if (Number.isFinite(Number(record?.totalAmount))) return Number(record.totalAmount);
  if (Number.isFinite(Number(quote?.total))) return Number(quote.total);
  if (Number.isFinite(Number(result?.total))) return Number(result.total);
  return (quote?.lines || []).reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
}
function lineCount(record) {
  const quote = quoteResult(record);
  return Number(record?.lineCount) || (Array.isArray(quote?.lines) ? quote.lines.length : 0);
}
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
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

const AIQ_CSS = `
.aiq{padding:26px 30px 80px; position:relative; z-index:1}
.aiq-grid{display:grid; grid-template-columns:minmax(0,1fr) 332px; gap:var(--gap); max-width:1200px; margin:0 auto; align-items:start}
.aiq-main{display:flex; flex-direction:column; gap:var(--gap); min-width:0}

.aiq-hero{position:relative; overflow:hidden; border-radius:var(--radius); border:1px solid var(--card-border);
  background:var(--card-bg); box-shadow:var(--glass-shadow); padding:var(--pad)}
.aiq-hero::before{content:""; position:absolute; inset:0; pointer-events:none; opacity:.9;
  background:radial-gradient(70% 130% at 0% 0%, var(--accent-soft), transparent 60%)}
.aiq-top{position:relative; display:flex; align-items:center; gap:15px}
.aiq-title{display:flex; flex-direction:column; min-width:0}
.aiq-title h1{margin:0; font-size:21px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong); display:flex; align-items:center; gap:10px}
.aiq-tag{font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.07em; padding:3px 8px; border-radius:99px; background:var(--accent-soft); color:var(--accent-fg)}
.aiq-title p{margin:5px 0 0; font-size:13.5px; color:var(--text-muted)}

.aiq-compose{position:relative; margin-top:18px; border-radius:18px; border:1px solid var(--chip-border); background:var(--chip-bg);
  transition:border-color .18s var(--ease), box-shadow .18s var(--ease)}
.aiq-compose:focus-within{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.aiq-compose textarea{display:block; width:100%; box-sizing:border-box; border:none; background:transparent; outline:none; resize:none;
  font-family:inherit; font-size:15px; line-height:1.5; color:var(--text-body); letter-spacing:-.01em; padding:16px 16px 0}
.aiq-compose textarea::placeholder{color:var(--text-subtle)}
.aiq-compose__bar{display:flex; align-items:center; gap:10px; padding:12px 14px; flex-wrap:wrap}
.aiq-hint{font-size:11.5px; color:var(--text-subtle); display:inline-flex; align-items:center; gap:6px}
.aiq-send{margin-left:auto; display:inline-flex; align-items:center; gap:8px; height:42px; padding:0 18px; border-radius:13px; cursor:pointer;
  border:none; font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; color:#fff;
  background:var(--accent-grad); box-shadow:0 12px 26px -10px var(--accent-glow); transition:.18s}
.aiq-send:hover:not(:disabled){filter:brightness(1.05); transform:translateY(-1px)}
.aiq-send:disabled{opacity:.6; cursor:default}

.aiq-chips{position:relative; display:flex; gap:9px; margin-top:14px; flex-wrap:wrap}
.aiq-steps{display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px}
.aiq-step{background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius); padding:16px 17px}
.aiq-step__n{width:26px; height:26px; border-radius:8px; display:grid; place-items:center; font-family:var(--mono); font-size:12px; font-weight:700;
  background:var(--accent-soft); color:var(--accent-fg)}
.aiq-step__t{margin-top:10px; font-size:13.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.01em}
.aiq-step__d{margin-top:4px; font-size:12.5px; line-height:1.5; color:var(--text-muted)}
@media (max-width:767px){ .aiq-steps{grid-template-columns:minmax(0,1fr)} }
.aiq-chip{display:inline-flex; align-items:center; gap:8px; height:38px; padding:0 14px; border-radius:12px; cursor:pointer;
  font-family:inherit; font-size:13px; font-weight:550; letter-spacing:-.01em; transition:.18s;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-body)}
.aiq-chip:hover:not(:disabled){transform:translateY(-2px); color:var(--text-strong); border-color:var(--accent-soft); box-shadow:0 10px 22px -12px var(--accent-glow)}
.aiq-chip:disabled{opacity:.55; cursor:default}
.aiq-chip svg{color:var(--accent-fg)}

.aiq-state{position:relative; display:flex; align-items:center; gap:11px; margin-top:16px; padding:12px 14px; border-radius:14px; font-size:13px}
.aiq-state--load{background:var(--accent-soft); color:var(--accent-fg)}
.aiq-state--err{background:var(--danger-subtle); color:var(--danger)}
.aiq-state__bar{position:relative; flex:1; height:4px; border-radius:99px; overflow:hidden; background:color-mix(in srgb, var(--accent-fg) 18%, transparent)}
.aiq-state__bar::after{content:""; position:absolute; inset:0; width:40%; border-radius:99px; background:var(--accent-grad); animation:aiqSlide 1.2s var(--ease) infinite}
@keyframes aiqSlide{0%{left:-40%}100%{left:100%}}

.aiq-card{position:relative; border-radius:var(--radius); border:1px solid var(--card-border); background:var(--card-bg); box-shadow:var(--glass-shadow); padding:var(--pad); animation:aiqUp .4s var(--ease) both}
@keyframes aiqUp{from{opacity:0; transform:translateY(10px)}to{opacity:1; transform:none}}
.aiq-rh{display:flex; align-items:flex-start; gap:14px; flex-wrap:wrap}
.aiq-rh__t{flex:1; min-width:0}
.aiq-eyebrow{display:flex; align-items:center; gap:8px; margin-bottom:6px}
.aiq-eyebrow span{font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:var(--text-subtle)}
.aiq-rh h2{margin:0; font-size:18px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.aiq-rh p{margin:5px 0 0; font-size:13.5px; color:var(--text-muted)}
.aiq-total{flex:none; text-align:right; padding:12px 16px; border-radius:14px; background:var(--accent-soft)}
.aiq-total__l{font-size:11px; font-weight:600; color:var(--accent-fg); letter-spacing:-.01em}
.aiq-total__v{font-family:var(--mono); font-weight:700; font-size:22px; letter-spacing:-.03em; color:var(--accent-fg); font-variant-numeric:tabular-nums; margin-top:3px}
.aiq-total__b{font-size:10.5px; color:var(--accent-fg); opacity:.8; margin-top:2px}

.aiq-badge{display:inline-flex; align-items:center; gap:5px; font-size:11px; font-weight:600; padding:2px 9px; border-radius:99px; white-space:nowrap; letter-spacing:-.01em}
.aiq-badge--accent{background:var(--accent-soft); color:var(--accent-fg)}
.aiq-badge--success{background:var(--success-subtle); color:var(--success-fg)}
.aiq-badge--warning{background:var(--warning-subtle); color:var(--warning-fg)}
.aiq-badge--danger{background:var(--danger-subtle); color:var(--danger)}
.aiq-badge--ghost{background:var(--chip-bg); color:var(--text-muted); border:1px solid var(--chip-border)}

.aiq-note{margin-top:14px; padding:11px 13px; border-radius:12px; font-size:12.5px; display:flex; align-items:center; gap:8px}
.aiq-note--warn{background:var(--warning-subtle); color:var(--warning-fg)}
.aiq-note--muted{background:var(--bg-app); color:var(--text-muted); border:1px solid var(--hairline)}

.aiq-lines{margin-top:14px; border:1px solid var(--card-border); border-radius:14px; overflow:hidden}
.aiq-line{display:grid; grid-template-columns:1fr 64px 96px 104px; gap:10px; padding:12px 14px; align-items:center}
.aiq-line + .aiq-line{border-top:1px solid var(--hairline)}
.aiq-line__lb{font-size:13.5px; font-weight:550; color:var(--text-strong); display:flex; align-items:center; gap:8px; flex-wrap:wrap}
.aiq-line__desc{font-size:12px; color:var(--text-muted); margin-top:2px}
.aiq-line__num{font-family:var(--mono); font-size:12.5px; color:var(--text-muted); text-align:right; font-variant-numeric:tabular-nums}
.aiq-line__tot{font-family:var(--mono); font-size:13px; font-weight:600; color:var(--text-strong); text-align:right; font-variant-numeric:tabular-nums}

.aiq-meta{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px}
.aiq-meta__c{padding:10px 13px; border-radius:12px; background:var(--bg-app); border:1px solid var(--hairline); font-size:12.5px; color:var(--text-muted)}
.aiq-meta__c b{color:var(--text-strong); font-weight:600}

.aiq-actions{display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10px; margin-top:18px}
.aiq-btn{display:inline-flex; align-items:center; gap:8px; height:40px; padding:0 16px; border-radius:12px; cursor:pointer;
  font-family:inherit; font-size:13.5px; font-weight:600; letter-spacing:-.01em; transition:.16s; border:1px solid transparent}
.aiq-btn--ghost{background:var(--chip-bg); border-color:var(--chip-border); color:var(--text-body)}
.aiq-btn--ghost:hover{color:var(--text-strong); transform:translateY(-1px)}
.aiq-btn--danger{background:var(--chip-bg); border-color:var(--chip-border); color:var(--text-muted)}
.aiq-btn--danger:hover{color:var(--danger); border-color:var(--danger-subtle); background:var(--danger-subtle); transform:translateY(-1px)}
.aiq-btn--primary{background:var(--accent-grad); color:#fff; box-shadow:0 12px 26px -10px var(--accent-glow)}
.aiq-btn--primary:hover{filter:brightness(1.05); transform:translateY(-1px)}

.aiq-side{position:sticky; top:18px; border-radius:var(--radius); border:1px solid var(--card-border); background:var(--card-bg); box-shadow:var(--glass-shadow)}
.aiq-side__h{display:flex; align-items:center; gap:10px; padding:16px var(--pad) 12px; border-bottom:1px solid var(--hairline)}
.aiq-side__h h3{margin:0; font-size:14.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong); flex:1}
.aiq-refresh{width:32px; height:32px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-muted); border-radius:10px; cursor:pointer; transition:.16s}
.aiq-refresh:hover{color:var(--text-strong); transform:translateY(-1px)}
.aiq-hist{padding:10px; display:flex; flex-direction:column; gap:8px; max-height:calc(100vh - 150px); overflow-y:auto}
.aiq-hempty{padding:24px 14px; text-align:center; font-size:12.5px; color:var(--text-subtle); line-height:1.5}
.aiq-hitem{text-align:left; border-radius:13px; padding:11px 12px; cursor:pointer; border:1px solid var(--card-border); background:var(--bg-app); transition:.16s; width:100%; font-family:inherit}
.aiq-hitem:hover{transform:translateY(-1px); border-color:var(--accent-soft); box-shadow:0 10px 22px -14px var(--accent-glow)}
.aiq-hitem.on{border-color:var(--accent-from); background:var(--accent-soft)}
.aiq-hitem__top{display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px}
.aiq-hitem__date{font-family:var(--mono); font-size:10.5px; color:var(--text-subtle)}
.aiq-hitem__title{font-size:13px; font-weight:600; color:var(--text-strong); letter-spacing:-.01em; line-height:1.3;
  display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden}
.aiq-hitem__foot{display:flex; align-items:center; justify-content:space-between; margin-top:7px; font-family:var(--mono); font-size:11px; color:var(--text-subtle); font-variant-numeric:tabular-nums}

.aiq-spin{animation:aiqSpin 1s linear infinite}
@keyframes aiqSpin{to{transform:rotate(360deg)}}

@media (max-width:980px){
  .aiq{padding:18px 14px 100px}
  .aiq-grid{grid-template-columns:1fr}
  .aiq-side{position:static}
  .aiq-hist{max-height:none}
  .aiq-line{grid-template-columns:1fr auto}
  .aiq-line__num{display:none}
}
`;

function Badge({ tone = "ghost", children }) {
  return <span className={`aiq-badge aiq-badge--${tone}`}>{children}</span>;
}

function Lines({ lines = [], currency }) {
  return (
    <div className="aiq-lines">
      {lines.map((line, i) => {
        const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
        const explicit = line.priceSource === "explicit";
        return (
          <div className="aiq-line" key={`${line.label}-${i}`}>
            <div>
              <div className="aiq-line__lb">
                {line.label}
                <Badge tone={explicit ? "success" : "warning"}>{explicit ? "prix donné" : "estimé"}</Badge>
              </div>
              {line.description && <div className="aiq-line__desc">{line.description}</div>}
            </div>
            <div className="aiq-line__num">×{line.quantity}</div>
            <div className="aiq-line__num">{formatMoney(line.unitPrice, currency)}</div>
            <div className="aiq-line__tot">{formatMoney(lineTotal, currency)}</div>
          </div>
        );
      })}
    </div>
  );
}

export function AssistantBrief({ go, user = {}, prefill = null }) {
  const [description, setDescription] = useState(prefill?.prompt || "");
  const autoPrompted = useRef(false);
  const [activeDraft, setActiveDraft] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [slowModel, setSlowModel] = useState(false);
  const [waitingIndex, setWaitingIndex] = useState(0);
  const [error, setError] = useState("");

  const result = quoteResult(activeDraft);
  const hasDraft = Boolean(result && (activeDraft?.result || activeDraft?.quote || activeDraft?.lines));
  const warnings = draftResult(activeDraft)?.warnings || [];
  const total = useMemo(() => draftTotal(activeDraft), [activeDraft]);
  const currency = normalizedCurrency(draftResult(activeDraft)?.currency || user.defaultCurrency);
  const prompts = useMemo(() => quickPrompts(currency), [currency]);

  useEffect(() => {
    if (typeof document !== "undefined" && !document.getElementById("aiq-css")) {
      const s = document.createElement("style"); s.id = "aiq-css"; s.textContent = AIQ_CSS; document.head.appendChild(s);
    }
  }, []);

  useEffect(() => {
    if (!loading) { setSlowModel(false); return undefined; }
    const t = window.setTimeout(() => setSlowModel(true), 20000);
    return () => window.clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    if (!loading) { setWaitingIndex(0); return undefined; }
    const i = window.setInterval(() => setWaitingIndex((x) => (x + 1) % WAITING_MESSAGES.length), 3200);
    return () => window.clearInterval(i);
  }, [loading]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      setHistory(await api.ai.listDrafts());
    } catch (err) {
      setError(err.message || "Impossible de charger l'historique.");
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const generate = async (text = description) => {
    if (loading) return;
    const clean = text.trim();
    if (clean.length < 4) { setError("Décris ta demande en quelques mots de plus."); return; }
    setDescription(clean);
    setError("");
    setLoading(true);
    try {
      const generated = await api.ai.draftDevis(clean);
      setActiveDraft(generated);
      setHistory((prev) => [generated, ...prev.filter((it) => it.id !== generated.id)].slice(0, 20));
    } catch (err) {
      setError(err.message || "Génération impossible. Vérifie qu'Otarie (modèle local) est prêt, puis réessaie.");
    } finally {
      setLoading(false);
    }
  };

  // Demande saisie depuis le tableau de bord : on lance la génération
  // directement, une seule fois (StrictMode rejoue les effets en dev).
  useEffect(() => {
    if (autoPrompted.current || !prefill?.prompt) return;
    autoPrompted.current = true;
    generate(prefill.prompt);
    // Lancement unique au montage : la demande préremplie ne change pas ensuite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDraft = async (id) => {
    setError("");
    try {
      const draft = await api.ai.getDraft(id);
      setActiveDraft(draft);
      setDescription(draft.prompt || "");
      if (draft.validationError) setError(draft.validationError);
    } catch (err) {
      setError(err.message || "Impossible d'ouvrir ce brouillon.");
    }
  };

  const deleteDraft = async () => {
    if (!activeDraft?.id) return;
    try {
      await api.ai.deleteDraft(activeDraft.id);
      setHistory((prev) => prev.filter((it) => it.id !== activeDraft.id));
      setActiveDraft(null);
      setError("");
    } catch (err) {
      setError(err.message || "Suppression impossible.");
    }
  };

  const useDraft = async () => {
    if (!hasDraft) return;
    // La confirmation ouvre seulement l'éditeur. Le brouillon est marqué
    // utilisé après la création réelle du devis, jamais avant.
    go("devis-new", null, toPrefill(activeDraft));
  };

  return (
    <div className="aiq">
      <div className="aiq-grid">
        <div className="aiq-main">
          <section className="aiq-hero">
            <div className="aiq-top">
              <OtarieOrb size={56} state={loading ? "generating" : "idle"} />
              <div className="aiq-title">
                <h1>Otarie IA <span className="aiq-tag">COPILOTE</span></h1>
                <p>Décris une prestation, Otarie structure un brouillon de devis. Tu valides et choisis le client dans l'éditeur.</p>
              </div>
            </div>

            <div className="aiq-compose">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate(); }}
                rows={5}
                disabled={loading}
                placeholder="Ex : site vitrine WordPress de 5 pages avec formulaire et SEO pour 3500 €…"
              />
              <div className="aiq-compose__bar">
                <span className="aiq-hint">{Icons.bolt({ size: 13 })} Modèle local · validation humaine avant création</span>
                <button className="aiq-send" onClick={() => generate()} disabled={loading}>
                  {loading
                    ? <span className="aiq-spin" style={{ display: "grid", placeItems: "center" }}>{Icons.refresh({ size: 17 })}</span>
                    : Icons.sparkText({ size: 17 })}
                  {loading ? "Génération…" : "Générer le brouillon"}
                </button>
              </div>
            </div>

            <div className="aiq-chips">
              {prompts.map((p) => (
                <button key={p.label} className="aiq-chip" disabled={loading} onClick={() => generate(p.text)}>
                  {Icons.sparkText({ size: 15 })} {p.label}
                </button>
              ))}
            </div>

            {loading && (
              <div className="aiq-state aiq-state--load" aria-live="polite">
                {WAITING_MESSAGES[waitingIndex]}
                <span className="aiq-state__bar" />
                {slowModel && <span style={{ flex: "none", opacity: .8 }}>premier appel un peu long…</span>}
              </div>
            )}
            {error && !loading && (
              <div className="aiq-state aiq-state--err">{error}</div>
            )}
          </section>

          {!hasDraft && !loading && (
            <section className="aiq-steps" aria-label="Comment ça marche">
              {[
                ["Décris la prestation", "Ce que tu vends, les quantités, un prix ou un budget. Une phrase suffit."],
                ["Otarie propose un brouillon", "Lignes, total et conditions. Rien n'est créé ni envoyé à ce stade."],
                ["Tu valides dans l'éditeur", "Choisis le client, ajuste les lignes, puis envoie le devis."],
              ].map(([title, detail], i) => (
                <div className="aiq-step" key={title}>
                  <div className="aiq-step__n">{i + 1}</div>
                  <div className="aiq-step__t">{title}</div>
                  <div className="aiq-step__d">{detail}</div>
                </div>
              ))}
            </section>
          )}

          {hasDraft && (
            <section className="aiq-card">
              <div className="aiq-rh">
                <div className="aiq-rh__t">
                  <div className="aiq-eyebrow">
                    <span>Brouillon Otarie</span>
                    <Badge tone={STATUS_TONE[activeDraft.status] || "accent"}>{STATUS_LABELS[activeDraft.status] || "brouillon"}</Badge>
                  </div>
                  <h2>{result.title}</h2>
                  {result.summary && <p>{result.summary}</p>}
                </div>
                <div className="aiq-total">
                  <div className="aiq-total__l">Total estimé HT</div>
                  <div className="aiq-total__v">{formatMoney(total || 0, currency)}</div>
                  {draftResult(activeDraft)?.detectedBudget && (
                    <div className="aiq-total__b">budget visé : {formatMoney(draftResult(activeDraft).detectedBudget, currency)}</div>
                  )}
                </div>
              </div>

              <div className="aiq-note aiq-note--warn">{Icons.bolt({ size: 14 })} Aucun devis créé — relis ce brouillon et choisis le client dans l'éditeur.</div>

              {warnings.map((w) => (
                <div className="aiq-note aiq-note--warn" key={w}>{w}</div>
              ))}

              <Lines lines={result.lines || []} currency={currency} />

              {(result.paymentTerms || result.legalMentions) && (
                <div className="aiq-meta">
                  {result.paymentTerms && <div className="aiq-meta__c"><b>Paiement</b> · {result.paymentTerms}</div>}
                  {result.legalMentions && <div className="aiq-meta__c"><b>Mentions</b> · {result.legalMentions}</div>}
                </div>
              )}

              <div className="aiq-actions">
                <button className="aiq-btn aiq-btn--danger" onClick={deleteDraft}><Trash2 size={15} /> Supprimer</button>
                <button className="aiq-btn aiq-btn--ghost" onClick={() => generate(activeDraft.prompt || description)} disabled={loading}>
                  {Icons.refresh({ size: 15 })} Régénérer
                </button>
                <button className="aiq-btn aiq-btn--primary" onClick={useDraft}>
                  Ouvrir dans l'éditeur <ArrowRight size={15} />
                </button>
              </div>
            </section>
          )}
        </div>

        <aside className="aiq-side">
          <div className="aiq-side__h">
            {Icons.clock({ size: 16 })}
            <h3>Historique</h3>
            <button className="aiq-refresh" onClick={loadHistory} disabled={historyLoading} title="Rafraîchir" aria-label="Rafraîchir">
              <span className={historyLoading ? "aiq-spin" : ""} style={{ display: "grid", placeItems: "center" }}>{Icons.refresh({ size: 15 })}</span>
            </button>
          </div>
          <div className="aiq-hist">
            {history.length === 0 ? (
              <div className="aiq-hempty">Aucun brouillon pour l'instant. Lance ta première demande à gauche.</div>
            ) : (
              history.map((item) => {
                const selected = activeDraft?.id === item.id;
                return (
                  <button key={item.id} className={"aiq-hitem" + (selected ? " on" : "")} onClick={() => openDraft(item.id)}>
                    <div className="aiq-hitem__top">
                      <span className="aiq-hitem__date">{formatDate(item.createdAt)}</span>
                      <Badge tone={STATUS_TONE[item.status] || "accent"}>{STATUS_LABELS[item.status] || "brouillon"}</Badge>
                    </div>
                    <div className="aiq-hitem__title">{item.title || item.prompt}</div>
                    <div className="aiq-hitem__foot">
                      <span>{lineCount(item)} ligne{lineCount(item) > 1 ? "s" : ""}</span>
                      <span>{formatMoney(draftTotal(item) || 0, draftResult(item)?.currency || user.defaultCurrency)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
