import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, FileText, Plus, Send, Sparkles, Square, Trash2, ReceiptText, BellRing } from "lucide-react";
import { EmptyState } from "../components/ListFoundations";
import { OtarieOrb } from "../components/Icons";
import { ConfirmModal } from "../modals/ConfirmModal";
import { api } from "../utils/api";
import { money } from "../utils";
import { FALLBACK_CURRENCY } from "../utils/currency";
import { AssistantBrief } from "./AssistantBrief";
import { RichText } from "../components/RichText";

// Otarie IA conversationnelle : elle lit le compte (clients, devis, factures)
// et prépare des propositions que l'utilisateur confirme lui-même. Sans clé
// d'API configurée sur le serveur, l'ancien générateur de brief reste proposé.
export function Assistant({ go, user = {}, prefill = null }) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let cancelled = false;
    api.ai.chatStatus()
      .then((data) => { if (!cancelled) setStatus(data); })
      .catch(() => { if (!cancelled) setStatus({ enabled: false }); });
    return () => { cancelled = true; };
  }, []);
  if (status === null) return <div className="otc-page" aria-busy="true" />;
  // Ni fournisseur d'IA hébergé ni brief de secours (Ollama non démarré sur
  // ce serveur) : on le dit, plutôt qu'un formulaire qui échouerait.
  if (!status.enabled && status.brief === false) {
    return (
      <div className="otb-page">
        <EmptyState
          icon={Sparkles}
          title="L'assistant n'est pas activé"
          description="Aucun service d'IA n'est configuré sur cette installation. Tes devis, tes factures et tes clients fonctionnent normalement."
        />
      </div>
    );
  }
  if (!status.enabled) return <AssistantBrief go={go} user={user} prefill={prefill} />;
  return <OtarieChat go={go} user={user} prefill={prefill} />;
}

const TOOL_LABELS = {
  search_clients: "Recherche des clients",
  list_quotes: "Lecture des devis",
  list_invoices: "Lecture des factures",
  get_document: "Lecture du document",
  get_account_summary: "Analyse du compte",
  search_price_history: "Recherche de tes prix habituels",
  propose_quote: "Préparation du devis",
  propose_invoice_reminder: "Préparation de la relance",
  propose_invoice_from_quote: "Préparation de la facture",
};

function suggestions(currency) {
  const unit = currency === "EUR" ? "€" : currency || FALLBACK_CURRENCY;
  return [
    "Qui me doit de l'argent ?",
    "Quels devis expirent bientôt ?",
    `Prépare un devis de 3 jours de design à 650 ${unit} par jour`,
    "Résume mon activité du mois",
  ];
}

const OTC_CSS = `
.otc-page{padding:22px 30px 24px; position:relative; z-index:1; height:100%; box-sizing:border-box}
.otc{display:grid; grid-template-columns:minmax(0,1fr) 280px; gap:var(--gap); max-width:1200px; margin:0 auto; height:100%; min-height:0}
.otc-main{display:flex; flex-direction:column; min-height:0; min-width:0; background:var(--card-bg); border:1px solid var(--card-border);
  border-radius:var(--radius); box-shadow:var(--glass-shadow); overflow:hidden}
.otc-head{flex:none; display:flex; align-items:center; gap:12px; padding:16px var(--pad); border-bottom:1px solid var(--hairline)}
.otc-head h1{margin:0; font-size:17px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.otc-head p{margin:2px 0 0; font-size:12.5px; color:var(--text-muted)}
.otc-scroll{flex:1; min-height:0; overflow-y:auto; padding:18px var(--pad); display:flex; flex-direction:column; gap:16px}
.otc-empty{margin:auto; max-width:520px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px; padding:20px 0}
.otc-empty h2{margin:0; font-size:18px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.otc-empty p{margin:0; font-size:13.5px; line-height:1.55; color:var(--text-muted)}
.otc-sugg{display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:6px}
.otc-chip{border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-body); border-radius:12px; padding:9px 13px;
  font-family:inherit; font-size:13px; font-weight:550; cursor:pointer; transition:.16s; text-align:left}
.otc-chip:hover{border-color:var(--accent-soft); color:var(--text-strong); transform:translateY(-1px)}
.otc-row{display:flex; gap:10px; align-items:flex-start}
.otc-row--user{justify-content:flex-end}
.otc-bubble{max-width:min(640px, 88%); font-size:14px; line-height:1.6; color:var(--text-body); overflow-wrap:anywhere}
.otc-row--user .otc-bubble{background:var(--accent-soft); color:var(--text-strong); padding:10px 14px; border-radius:16px 16px 4px 16px; white-space:pre-wrap}
.otc-row--assistant .otc-bubble{padding-top:4px}
.otc-bubble p{margin:0 0 8px} .otc-bubble p:last-child{margin-bottom:0}
.otc-bubble ul,.otc-bubble ol{margin:0 0 8px; padding-left:20px} .otc-bubble ul{list-style:disc} .otc-bubble ol{list-style:decimal} .otc-bubble li{margin:2px 0}
.otc-bubble strong{color:var(--text-strong); font-weight:650}
.otc-activity{display:inline-flex; align-items:center; gap:8px; font-size:12.5px; color:var(--text-muted); font-style:italic}
.otc-dot{width:6px; height:6px; border-radius:50%; background:var(--accent-fg); animation:otcPulse 1s ease-in-out infinite}
@keyframes otcPulse{0%,100%{opacity:.3}50%{opacity:1}}
.otc-notice{font-size:12.5px; color:var(--text-muted); font-style:italic; margin-top:4px}
.otc-error{font-size:13px; color:var(--danger); margin-top:4px}
.otc-cards{display:flex; flex-direction:column; gap:8px; margin-top:10px}
.otc-card{display:flex; align-items:center; gap:12px; padding:12px 14px; border:1px solid var(--card-border); border-radius:14px; background:var(--bg-app)}
.otc-card__ic{flex:none; width:34px; height:34px; border-radius:10px; display:grid; place-items:center; background:var(--accent-soft); color:var(--accent-fg)}
.otc-card__txt{flex:1; min-width:0}
.otc-card__t{font-size:13.5px; font-weight:650; color:var(--text-strong); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.otc-card__d{font-size:12px; color:var(--text-muted); margin-top:2px}
.otc-card__btn{flex:none; display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 12px; border:none; border-radius:10px; cursor:pointer;
  background:var(--accent-grad); color:#fff; font-family:inherit; font-size:12.5px; font-weight:600; white-space:nowrap}
.otc-compose{flex:none; border-top:1px solid var(--hairline); padding:12px var(--pad) 14px}
.otc-compose__box{display:flex; align-items:flex-end; gap:8px; padding:8px 8px 8px 14px; border:1px solid var(--chip-border); border-radius:16px; background:var(--chip-bg)}
.otc-compose__box:focus-within{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.otc-compose textarea, .otc-compose textarea:focus{flex:1; min-width:0; border:none; outline:none; box-shadow:none; background:transparent; resize:none; font-family:inherit; font-size:14px;
  line-height:1.5; color:var(--text-body); max-height:160px; padding:6px 0}
.otc-send{flex:none; width:40px; height:40px; border-radius:12px; border:none; cursor:pointer; display:grid; place-items:center; color:#fff; background:var(--accent-grad)}
.otc-send:disabled{opacity:.45; cursor:default}
.otc-hint{margin-top:7px; font-size:11.5px; color:var(--text-subtle)}
.otc-side{display:flex; flex-direction:column; gap:10px; min-height:0}
.otc-new{display:inline-flex; align-items:center; justify-content:center; gap:8px; height:40px; border-radius:12px; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-strong); font-family:inherit; font-size:13px; font-weight:600; cursor:pointer}
.otc-list{flex:1; min-height:0; overflow-y:auto; background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius); padding:8px}
.otc-list__t{font-size:11px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:var(--text-subtle); padding:6px 8px}
.otc-conv{display:flex; align-items:center; gap:6px; border-radius:10px}
.otc-conv.on{background:var(--accent-soft)}
.otc-conv__open{flex:1; min-width:0; border:none; background:none; text-align:left; cursor:pointer; padding:8px; font-family:inherit; font-size:13px;
  color:var(--text-body); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.otc-conv.on .otc-conv__open{color:var(--text-strong); font-weight:600}
.otc-conv__del{flex:none; width:28px; height:28px; border:none; background:none; color:var(--text-subtle); cursor:pointer; border-radius:8px; display:grid; place-items:center}
.otc-conv__del:hover{color:var(--danger)}
.otc-list__empty{padding:8px; font-size:12.5px; color:var(--text-subtle)}
@media (max-width:980px){
  .otc-page{height:auto; padding:16px 16px 96px}
  .otc{grid-template-columns:minmax(0,1fr); height:auto}
  .otc-main{min-height:70vh}
  .otc-side{order:-1}
  .otc-list{max-height:180px}
}
`;

function ProposalCard({ proposal, go }) {
  if (proposal.kind === "quote") {
    const open = () => go("devis-new", null, {
      aiDraftId: proposal.draftId,
      aiDraftTitle: proposal.title,
      subtitle: proposal.title,
      clientId: proposal.clientId || "",
      lines: proposal.lines.map((line) => ({ label: line.label, description: line.description || "", qty: line.quantity, price: line.unitPrice, unit: line.unit })),
    });
    return (
      <div className="otc-card">
        <span className="otc-card__ic"><FileText size={17} /></span>
        <div className="otc-card__txt">
          <div className="otc-card__t">Devis · {proposal.title}</div>
          <div className="otc-card__d">
            {proposal.clientName || "Client à choisir"} · {proposal.lines.length} ligne{proposal.lines.length > 1 ? "s" : ""} · {money(proposal.total, proposal.currency)} HT
          </div>
        </div>
        <button type="button" className="otc-card__btn" onClick={open}>Ouvrir dans l'éditeur <ArrowRight size={14} /></button>
      </div>
    );
  }
  if (proposal.kind === "reminder") {
    return (
      <div className="otc-card">
        <span className="otc-card__ic"><BellRing size={17} /></span>
        <div className="otc-card__txt">
          <div className="otc-card__t">Relance · {proposal.number}</div>
          <div className="otc-card__d">
            {proposal.clientName} · {money(proposal.amount, proposal.currency)}{proposal.daysLate ? ` · en retard de ${proposal.daysLate} jour${proposal.daysLate > 1 ? "s" : ""}` : ""}
          </div>
        </div>
        <button type="button" className="otc-card__btn" onClick={() => go("facture-edit", proposal.invoiceId, { openSend: true })}>Préparer la relance <ArrowRight size={14} /></button>
      </div>
    );
  }
  return (
    <div className="otc-card">
      <span className="otc-card__ic"><ReceiptText size={17} /></span>
      <div className="otc-card__txt">
        <div className="otc-card__t">Facture depuis {proposal.number}</div>
        <div className="otc-card__d">{proposal.clientName} · {money(proposal.amount, proposal.currency)}</div>
      </div>
      <button type="button" className="otc-card__btn" onClick={() => go("facture-new", null, { fromDevis: proposal.quoteId })}>Créer la facture <ArrowRight size={14} /></button>
    </div>
  );
}

function OtarieChat({ go, user, prefill }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const autoPrompted = useRef(false);

  useEffect(() => {
    if (typeof document !== "undefined" && !document.getElementById("otc-css")) {
      const s = document.createElement("style"); s.id = "otc-css"; s.textContent = OTC_CSS; document.head.appendChild(s);
    }
  }, []);

  const loadConversations = useCallback(() => {
    api.ai.listConversations().then(setConversations).catch(() => {});
  }, []);
  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Met à jour le dernier message d'Otarie (celui en cours de réponse).
  const patchLast = (patch) => setMessages((prev) => {
    const next = [...prev];
    const last = next[next.length - 1];
    if (last?.role === "assistant") next[next.length - 1] = { ...last, ...patch(last) };
    return next;
  });

  const send = async (raw) => {
    const text = String(raw ?? input).trim();
    if (!text || streaming) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }, { role: "assistant", text: "", proposals: [], activity: "Otarie réfléchit…", streaming: true }]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let failed = false;
    try {
      await api.ai.chat({ conversationId: activeId, message: text }, {
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "conversation") {
            setActiveId(event.id);
          } else if (event.type === "text") {
            // Après une consultation d'outil, la suite de la réponse forme un
            // nouveau paragraphe (comme dans l'historique rechargé).
            patchLast((last) => ({ text: (last.breakNext && last.text ? `${last.text}\n\n` : last.text) + event.delta, activity: null, breakNext: false }));
          } else if (event.type === "tool") {
            patchLast(() => ({ activity: `${TOOL_LABELS[event.name] || "Consultation du compte"}…`, breakNext: true }));
          } else if (event.type === "proposal") {
            patchLast((last) => ({ proposals: [...last.proposals, event.proposal] }));
          } else if (event.type === "notice") {
            patchLast(() => ({ notice: event.message }));
          } else if (event.type === "error") {
            failed = true;
            patchLast(() => ({ error: event.message }));
          }
        },
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        failed = true;
        patchLast(() => ({ error: err.message || "Otarie n'a pas pu répondre." }));
      }
    } finally {
      patchLast(() => ({ streaming: false, activity: null }));
      setStreaming(false);
      abortRef.current = null;
      if (failed) setInput((current) => current || text);
      loadConversations();
    }
  };

  // Demande saisie dans la zone Otarie du tableau de bord : envoyée une fois.
  useEffect(() => {
    if (autoPrompted.current || !prefill?.prompt) return;
    autoPrompted.current = true;
    send(prefill.prompt);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openConversation = async (id) => {
    if (streaming) return;
    try {
      const data = await api.ai.getConversation(id);
      setActiveId(data.id);
      setMessages(data.messages);
    } catch {
      loadConversations();
    }
  };

  const newConversation = () => {
    if (streaming) return;
    setActiveId(null);
    setMessages([]);
    inputRef.current?.focus();
  };

  const removeConversation = async () => {
    const id = confirmDelete?.id;
    setConfirmDelete(null);
    if (!id) return;
    try {
      await api.ai.deleteConversation(id);
      if (id === activeId) newConversation();
    } finally {
      loadConversations();
    }
  };

  return (
    <div className="otc-page">
      <div className="otc">
        <section className="otc-main">
          <div className="otc-head">
            <OtarieOrb size={38} state={streaming ? "generating" : "idle"} />
            <div>
              <h1>Otarie IA</h1>
              <p>Pose une question sur tes clients, devis ou factures, ou demande-lui de préparer un devis.</p>
            </div>
          </div>

          <div className="otc-scroll" ref={scrollRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="otc-empty">
                <OtarieOrb size={52} state="idle" />
                <h2>Que puis-je faire pour toi ?</h2>
                <p>Otarie lit ton compte pour répondre et prépare devis, relances et factures. Rien n'est créé ni envoyé sans ton accord.</p>
                <div className="otc-sugg">
                  {suggestions(user.defaultCurrency).map((s) => (
                    <button key={s} type="button" className="otc-chip" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              </div>
            ) : messages.map((m, i) => (
              <div key={i} className={`otc-row otc-row--${m.role}`}>
                {m.role === "assistant" && <OtarieOrb size={26} state={m.streaming ? "generating" : "idle"} />}
                <div className="otc-bubble">
                  {m.role === "user" ? m.text : (
                    <>
                      {m.text && <RichText text={m.text} />}
                      {m.activity && <span className="otc-activity"><span className="otc-dot" />{m.activity}</span>}
                      {m.proposals?.length > 0 && (
                        <div className="otc-cards">
                          {m.proposals.map((p, j) => <ProposalCard key={j} proposal={p} go={go} />)}
                        </div>
                      )}
                      {m.notice && <div className="otc-notice">{m.notice}</div>}
                      {m.error && <div className="otc-error">{m.error}</div>}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="otc-compose">
            <div className="otc-compose__box">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={4000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
                }}
                placeholder="Écris à Otarie…"
                aria-label="Message à Otarie"
              />
              {streaming ? (
                <button type="button" className="otc-send" onClick={() => abortRef.current?.abort()} title="Arrêter" aria-label="Arrêter la réponse">
                  <Square size={15} />
                </button>
              ) : (
                <button type="button" className="otc-send" onClick={() => send()} disabled={!input.trim()} title="Envoyer" aria-label="Envoyer">
                  <Send size={17} />
                </button>
              )}
            </div>
            <div className="otc-hint">Entrée pour envoyer, Maj + Entrée pour aller à la ligne. Évite de coller des données personnelles inutiles.</div>
          </div>
        </section>

        <aside className="otc-side">
          <button type="button" className="otc-new" onClick={newConversation} disabled={streaming}>
            <Plus size={16} /> Nouvelle conversation
          </button>
          <div className="otc-list">
            <div className="otc-list__t">Conversations</div>
            {conversations.length === 0 ? (
              <div className="otc-list__empty">Aucune conversation pour l'instant.</div>
            ) : conversations.map((c) => (
              <div key={c.id} className={"otc-conv" + (c.id === activeId ? " on" : "")}>
                <button type="button" className="otc-conv__open" onClick={() => openConversation(c.id)} title={c.title}>{c.title}</button>
                <button type="button" className="otc-conv__del" onClick={() => setConfirmDelete(c)} aria-label={`Supprimer la conversation ${c.title}`} title="Supprimer">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {confirmDelete && (
        <ConfirmModal
          title="Supprimer la conversation"
          message={`« ${confirmDelete.title} » sera retirée de ta liste tout de suite, puis effacée définitivement sous 30 jours.`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={removeConversation}
        />
      )}
    </div>
  );
}
