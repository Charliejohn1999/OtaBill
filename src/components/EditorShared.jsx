import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  ChevronLeft, X, Eye, GripVertical, Trash2, Copy, Plus,
  Loader2, AlertCircle, ChevronDown, Pen, Check
} from "lucide-react";
import { Btn } from "./primitives";
import { lineTotal as computeLineTotal, money } from "../utils";
import { api } from "../utils/api";
import { isAssujetti } from "../utils/vat";
import { UNIT_OPTIONS } from "../utils/units";
import { MAX_LINE_QUANTITY, MAX_LINE_UNIT_PRICE, TEXT_LIMITS } from "../utils/fieldLimits";
import { renderPreviewBlob } from "../utils/pdfRender";
import { PdfCanvasPreview } from "./PdfCanvasPreview";
import { RowActionsMenu } from "./RowActionsMenu";

// Régime TVA du compte (taux disponibles, défaut, mention) chargé une fois.
// Franchise = pas de sélecteur de taux ; assujetti = un select par ligne.
export function useVatInfo() {
  const [vatInfo, setVatInfo] = useState(null);
  const [vatError, setVatError] = useState("");
  useEffect(() => {
    let cancelled = false;
    api.vatRates.get().then((info) => {
      if (!cancelled) { setVatInfo(info); setVatError(""); }
    }).catch((error) => {
      console.error("VAT rates unavailable:", error);
      if (!cancelled) setVatError(error.message || "Taux de TVA indisponibles");
    });
    return () => { cancelled = true; };
  }, []);
  const vatOptions = isAssujetti(vatInfo)
    ? (vatInfo.rates || []).map((r) => ({ code: r.code, label: `${r.label} (${String(r.ratePpm / 10000).replace(".", ",")} %)` }))
    : [];
  return { vatInfo, vatOptions, vatError };
}

function getElapsed(date) {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 10) return "Sauvegardé";
  if (diff < 60) return `il y a ${diff}s`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `il y a ${mins} min`;
  return `il y a ${Math.floor(mins / 60)}h`;
}

// Barre de l'éditeur. Le statut se lit (badge), il ne se choisit pas : il
// découle des actions (envoi, émission, acceptation, paiement). Hiérarchie :
// une seule action principale (`primaryAction`), des actions secondaires
// (`extraActions`), le reste dans le menu « … » (`menuActions`), suppression
// en dernier. L'enregistrement est automatique : « Enregistrer » reste
// disponible mais secondaire.
export function EditorTopBar({ title, onBack, onSave, onPreview, saving, lastSaved, saveState = "saved", saveError = "", onRetry, badge, extraActions, primaryAction, menuActions = [], steps = null }) {
  const [elapsed, setElapsed] = useState(null);
  useEffect(() => {
    if (!lastSaved) { setElapsed(null); return; }
    setElapsed(getElapsed(lastSaved));
    const iv = setInterval(() => setElapsed(getElapsed(lastSaved)), 10000);
    return () => clearInterval(iv);
  }, [lastSaved]);

  return (
    <div className="flex items-center h-14 px-4 gap-3 shrink-0" style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
      <button onClick={onBack} aria-label="Retour" className="flex items-center gap-1 text-sm shrink-0 rounded-lg px-1.5 py-1 transition-colors hover:opacity-70" style={{ color: "var(--muted)" }}>
        <ChevronLeft size={18} />
      </button>
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {/* Sur mobile, le badge de statut suffit : la place va aux actions. */}
        <h1 className="hidden sm:block text-[15px] font-semibold truncate" style={{ color: "var(--text)", fontFamily: "var(--display)" }}>{title}</h1>
        {saveState === "dirty" && (
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] shrink-0 px-2 py-0.5 rounded-md" style={{ color: "var(--warning)", background: "var(--warning-subtle)" }}>
            Modifications non enregistrées
          </div>
        )}
        {saveState === "error" && (
          <button type="button" onClick={onRetry} title={saveError} className="hidden sm:flex items-center gap-1.5 text-[11px] shrink-0 px-2 py-0.5 rounded-md" style={{ color: "var(--danger)", background: "var(--danger-subtle)" }}>
            <AlertCircle size={12} /> Échec — réessayer
          </button>
        )}
        {saveState === "saved" && elapsed && (
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] shrink-0 px-2 py-0.5 rounded-md" style={{ color: "var(--faint)", background: "var(--surface2)" }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--green)" }} />
            {elapsed}
          </div>
        )}
        {badge}
        {steps && (
          <ol className="otb-steps" aria-label="Étapes du document">
            {steps.labels.map((label, i) => (
              <li key={label} data-state={i < steps.current ? "done" : i === steps.current ? "current" : "todo"} aria-current={i === steps.current ? "step" : undefined}>
                <i>{i < steps.current ? <Check size={11} strokeWidth={3} /> : i + 1}</i>{label}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {extraActions}
        {onPreview && <Btn variant="ghost" size="sm" icon={Eye} onClick={onPreview} label="Aperçu PDF">
          <span className="hidden sm:inline">Aperçu PDF</span>
        </Btn>}
        {/* Enregistrement automatique : bouton secondaire, masqué sur mobile. */}
        {onSave && (
          <span className="hidden sm:inline-flex">
            <Btn variant="ghost" size="sm" onClick={() => onSave(false)} disabled={saving}>
              {saving ? <><Loader2 size={14} className="animate-spin" /> Enregistrement…</> : "Enregistrer"}
            </Btn>
          </span>
        )}
        {primaryAction}
        {menuActions.length > 0 && <RowActionsMenu label="Plus d'actions" actions={menuActions} />}
        <button onClick={onBack} aria-label="Fermer l'éditeur" className="hidden md:grid place-items-center w-8 h-8 rounded-lg transition-colors hover:opacity-70" style={{ color: "var(--muted)" }}>
          <X size={18} />
        </button>
      </div>
    </div>
  );
}

export function EditorTabBar({ tabs, active, onChange }) {
  return (
    <div className="flex items-center gap-0.5 px-3 h-11 shrink-0 overflow-x-auto" style={{ borderBottom: "1px solid var(--border)" }}>
      {tabs.map(tab => {
        const isActive = active === tab.id;
        return (
          <button key={tab.id} onClick={() => onChange(tab.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap"
            style={{ color: isActive ? "var(--accent-text)" : "var(--muted)", background: isActive ? "var(--accent-soft)" : "transparent" }}>
            {tab.icon && <tab.icon size={14} />}
            {tab.label}
            {tab.badge != null && tab.badge > 0 && (
              <span className="text-[10px] font-bold rounded-full px-1.5 min-w-[18px] text-center leading-[18px]"
                style={{ background: isActive ? "var(--accent)" : "var(--border)", color: isActive ? "#fff" : "var(--muted)" }}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EditorSection({ icon: Icon, title, eyebrow, actions, children, className = "" }) {
  return (
    <section
      className={`rounded-2xl p-4 sm:p-5 ${className}`}
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div className="grid place-items-center w-9 h-9 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
              <Icon size={17} />
            </div>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: "var(--faint)" }}>
                {eyebrow}
              </div>
            )}
            <h2 className="text-[15px] font-semibold truncate" style={{ color: "var(--text)", fontFamily: "var(--display)" }}>
              {title}
            </h2>
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function EditorOptionsPanel({ open, onToggle, children }) {
  return (
    <div className="rounded-2xl" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:opacity-80"
        style={{ color: "var(--text)" }}
      >
        <div>
          <div className="text-[13px] font-semibold">Options du document</div>
          <div className="text-[11px]" style={{ color: "var(--faint)" }}>Paiement, mentions et apparence PDF</div>
        </div>
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} style={{ color: "var(--muted)" }} />
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1" style={{ borderTop: "1px solid var(--border)" }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function ClientCard({ client, clients, clientId, onChangeClient, onEdit, onCreate }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchError, setSearchError] = useState("");
  useEffect(() => {
    let cancelled = false;
    setResults([]); setSearchError("");
    if (!query.trim()) return;
    const timer = setTimeout(() => api.clients.listPage({ search: query.trim(), limit: 100 }).then((page) => {
      if (!cancelled) { setResults(page.items); setOpen(true); }
    }).catch((error) => { if (!cancelled) setSearchError(error.message); }), 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);
  // Le parent recrée `onChangeClient` à chaque rendu : on lit sa dernière
  // version par une référence pour ne pas relancer le chargement.
  const onChangeClientRef = useRef(onChangeClient);
  useEffect(() => { onChangeClientRef.current = onChangeClient; });
  const hasClient = Boolean(client);
  useEffect(() => {
    if (!clientId || hasClient) return;
    let cancelled = false;
    api.clients.get(clientId).then((selected) => {
      if (!cancelled) onChangeClientRef.current(clientId, selected);
    }).catch((error) => { if (!cancelled) setSearchError(error.message); });
    return () => { cancelled = true; };
  }, [clientId, hasClient]);
  const options = query.trim() ? results : clients;

  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Client</div>
        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all hover:opacity-80"
            style={{ color: "var(--accent-text)", background: "var(--accent-soft)", border: "1px solid var(--accent)" }}
          >
            <Plus size={13} /> Nouveau client
          </button>
        )}
      </div>
      <input aria-label="Rechercher dans tous les clients" placeholder="Rechercher un client…" value={query}
        onChange={(e) => setQuery(e.target.value)} className="w-full px-3 py-2 mb-2 rounded-xl text-sm"
        style={{ color: "var(--text)", background: "var(--surface)", border: "1px solid var(--border)" }} />
      {searchError && <p role="alert">{searchError}</p>}
      {query.trim() && !results.length && !searchError && <p role="status">Aucun résultat chargé. Précise le nom du client.</p>}
      {client ? (
        <div className="rounded-xl p-3.5 relative" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>{client.name}</span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md" style={{ background: "var(--green-soft)", color: "var(--green)" }}>Client sélectionné</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onEdit && (
                <button onClick={onEdit} aria-label="Modifier les informations du client" className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70" style={{ color: "var(--muted)", border: "1px solid var(--border)", background: "var(--surface)" }}>
                  <Pen size={12} />
                </button>
              )}
              <div ref={ref} className="relative">
                <button onClick={() => setOpen(!open)} aria-label="Changer de client" aria-haspopup="listbox" aria-expanded={open}
                  className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70" style={{ color: "var(--muted)", border: "1px solid var(--border)", background: "var(--surface)" }}>
                  <ChevronDown size={13} />
                </button>
                {open && (
                  <div role="listbox" aria-label="Clients" className="dropdown-anim absolute right-0 top-full mt-1 w-56 rounded-xl py-1 z-30 max-h-[200px] overflow-y-auto" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}>
                    {options.map(c => (
                      <button key={c.id} role="option" aria-selected={c.id === clientId} onClick={() => { onChangeClient(c.id, c); setQuery(""); setOpen(false); }}
                        className="w-full flex items-center justify-between gap-2 text-left px-3 py-2 text-sm transition-colors hover:opacity-80"
                        style={{ color: c.id === clientId ? "var(--accent-text)" : "var(--text)", background: c.id === clientId ? "var(--accent-soft)" : "transparent" }}>
                        {c.name}
                        {c.id === clientId && <Check size={13} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
            {[client.contact, client.email, client.phone, client.city].filter(Boolean).map((v, i) => <div key={i}>{v}</div>)}
          </div>
        </div>
      ) : (
        <div className="rounded-xl p-3.5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <select value={clientId} onChange={e => onChangeClient(e.target.value, options.find((c) => c.id === e.target.value))} aria-label="Sélectionner un client"
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
            <option value="">Sélectionner un client</option>
            {options.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {clients.length === 0 && (
            <div className="mt-2 text-[12px] leading-relaxed" style={{ color: "var(--faint)" }}>
              Aucun client pour l’instant. Créez-le ici pour continuer le devis sans quitter l’éditeur.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Description qui s'agrandit avec le texte : rien n'est coupé, et une ligne
// sans description reste sur une seule hauteur.
function AutoTextarea({ value, className, style, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight exclut les bordures : on les ajoute pour ne rien couper.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);
  return <textarea ref={ref} value={value} rows={1} className={className} style={{ ...style, overflow: "hidden" }} {...props} />;
}

// Ligne de prestation compacte : titre pleine largeur avec le total, puis
// quantité, unité, prix (et TVA) sur une seule rangée, description dessous.
// Le titre garde toute la place : c'est ce qui identifie la prestation.
// Saisie rapide : en tapant le titre, les prestations déjà facturées qui
// correspondent sont proposées (Entrée ou clic reprend titre, unité, prix et
// description). Entrée dans le prix passe à la ligne suivante.
export function ArticleCard({ line, index, onUpdate, onRemove, onDuplicate, dragHandlers, isDragging, isDragOver, vatOptions, currency, suggestions = null, onPick = null, onNext = null }) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const query = (line.label || "").trim().toLowerCase();
  const matches = focused && onPick && Array.isArray(suggestions) && query.length >= 2
    ? suggestions
      .filter(s => !s.hidden && s.label && s.label.toLowerCase().includes(query) && s.label.toLowerCase() !== query)
      .sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0))
      .slice(0, 5)
    : [];
  const onTitleKey = (e) => {
    if (matches.length) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => (a + 1) % matches.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => (a - 1 + matches.length) % matches.length); return; }
      if (e.key === "Enter") { e.preventDefault(); onPick(matches[Math.min(active, matches.length - 1)]); setFocused(false); return; }
      if (e.key === "Escape") { setFocused(false); return; }
    }
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.closest(".otb-line-card")?.querySelector(".otb-line__field--qty input")?.focus();
    }
  };
  const lineTotal = computeLineTotal(line);
  const hasVat = vatOptions && vatOptions.length > 0;
  const { draggable, onDragStart, onDragEnd, ...dropHandlers } = dragHandlers || {};
  const n = index + 1;

  return (
    <div
      {...dropHandlers}
      className="article-card otb-line-card"
      data-drag-over={isDragOver ? "true" : undefined}
      style={{ opacity: isDragging ? 0.4 : 1 }}
    >
      <div className="otb-line">
        <span
          draggable={draggable}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          className="otb-line__grip"
          aria-label="Déplacer la ligne"
          title="Glisser pour réordonner"
        >
          <GripVertical size={14} aria-hidden="true" />
          <span className="otb-line__num">{n}</span>
        </span>
        <input
          value={line.label}
          onChange={e => onUpdate("label", e.target.value)}
          placeholder="Titre de la prestation"
          maxLength={TEXT_LIMITS.lineLabel}
          aria-label={`Titre de la ligne ${n}`}
          className="otb-line__input otb-line__title"
          onFocus={() => { setFocused(true); setActive(0); }}
          onBlur={() => setFocused(false)}
          onKeyDown={onTitleKey}
          role={onPick ? "combobox" : undefined}
          aria-expanded={onPick ? matches.length > 0 : undefined}
          aria-autocomplete={onPick ? "list" : undefined}
          autoComplete="off"
        />
        {matches.length > 0 && (
          <div className="otb-line-suggest" role="listbox" aria-label="Prestations déjà facturées">
            <div className="otb-line-suggest__h">Déjà facturé</div>
            {matches.map((s, i) => (
              <button
                type="button"
                key={s.id || s.label}
                role="option"
                aria-selected={i === active}
                className="otb-line-suggest__item"
                onMouseDown={(e) => { e.preventDefault(); onPick(s); setFocused(false); }}
                onMouseEnter={() => setActive(i)}
              >
                <span className="otb-line-suggest__label">{s.label}</span>
                <span className="otb-line-suggest__price">{money(Number(s.lastPrice) || 0, currency)}</span>
                {i === active && <kbd className="otb-kbd">↵</kbd>}
              </button>
            ))}
          </div>
        )}
        <span className="otb-line__total">{money(lineTotal, currency)}</span>
        <span className="otb-line__actions">
          <button type="button" onClick={onDuplicate} aria-label={`Dupliquer la ligne ${n}`} title="Dupliquer" className="otb-line__icon"><Copy size={13} /></button>
          <button type="button" onClick={onRemove} aria-label={`Supprimer la ligne ${n}`} title="Supprimer" className="otb-line__icon otb-line__icon--danger"><Trash2 size={13} /></button>
        </span>
      </div>
      <div className="otb-line__fields">
        <label className="otb-line__field otb-line__field--qty">
          <span className="otb-line__lbl">Qté</span>
          <input type="number" min="0.01" max={MAX_LINE_QUANTITY} step="0.01" value={line.qty} onChange={e => onUpdate("qty", e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.closest(".otb-line-card")?.querySelector(".otb-line__field--price input")?.focus(); } }}
            aria-label={`Quantité de la ligne ${n}`} className="otb-line__input otb-line__num-input" />
        </label>
        <label className="otb-line__field otb-line__field--unit">
          <span className="otb-line__lbl">Unité</span>
          <select value={line.unit || "flat"} onChange={e => onUpdate("unit", e.target.value)}
            aria-label={`Unité de la ligne ${n}`} className="otb-line__input">
            {UNIT_OPTIONS.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
        </label>
        <label className="otb-line__field otb-line__field--price">
          <span className="otb-line__lbl">Prix unitaire</span>
          <input type="number" min="0" max={MAX_LINE_UNIT_PRICE} step="0.01" value={line.price} onChange={e => onUpdate("price", e.target.value)}
            onKeyDown={onNext ? (e) => { if (e.key === "Enter") { e.preventDefault(); onNext(); } } : undefined}
            aria-label={`Prix unitaire de la ligne ${n}`} className="otb-line__input otb-line__num-input" />
        </label>
        {hasVat && (
          <label className="otb-line__field otb-line__field--vat">
            <span className="otb-line__lbl">TVA</span>
            <select value={line.vatRateCode || vatOptions[0].code} onChange={e => onUpdate("vatRateCode", e.target.value)}
              aria-label={`Taux de TVA de la ligne ${n}`} className="otb-line__input">
              {vatOptions.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
            </select>
          </label>
        )}
      </div>
      <AutoTextarea
        value={line.description || ""}
        onChange={e => onUpdate("description", e.target.value)}
        placeholder="Description (optionnel) — une ligne par point pour une liste à puces"
        maxLength={TEXT_LIMITS.lineDescription}
        aria-label={`Description de la ligne ${n}`}
        className="otb-line__input otb-line__desc"
      />
    </div>
  );
}

export function FinancialSummary({ total, breakdown, currency }) {
  // Assujetti (TVA due) : ventilation HT / TVA par taux / TTC.
  if (breakdown && !breakdown.exempt) {
    return (
      <div className="rounded-xl p-4 mt-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Total HT</span>
          <span className="text-sm font-semibold font-mono" style={{ color: "var(--text)" }}>{money(breakdown.net, currency)}</span>
        </div>
        {breakdown.byRate.map((r, i) => (
          <div key={i} className="flex justify-between items-center text-[12px] mb-0.5" style={{ color: "var(--faint)" }}>
            <span>{r.label}</span>
            <span className="font-mono">{money(r.amount, currency)}</span>
          </div>
        ))}
        <div className="flex justify-between items-center mt-1.5 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
          <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Total TTC</span>
          <span className="text-lg font-bold font-mono" style={{ color: "var(--accent)" }}>{money(breakdown.total, currency)}</span>
        </div>
      </div>
    );
  }
  // Franchise (défaut) : HT = TTC, mention d'exonération.
  return (
    <div className="rounded-xl p-4 mt-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <div className="flex justify-between items-center mb-2">
        <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Total HT</span>
        <span className="text-lg font-bold font-mono" style={{ color: "var(--accent)" }}>{money(total, currency)}</span>
      </div>
      <div className="flex justify-between items-center text-[12px]" style={{ color: "var(--faint)" }}>
        <span>TVA non applicable</span>
      </div>
      <div className="flex justify-between items-center mt-1 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
        <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Total TTC</span>
        <span className="text-sm font-bold font-mono" style={{ color: "var(--text)" }}>{money(total, currency)}</span>
      </div>
    </div>
  );
}

export function DocPreview({ type, params, disabled }) {
  // Dès la création, le gabarit est rendu : sans ligne, le PDF affiche une
  // invitation à ajouter des éléments (cf. pdf-service, tableau des lignes).
  const serialized = !disabled && params ? JSON.stringify({ type, ...params }) : null;

  return (
    <div className="flex-1 flex flex-col items-center justify-start p-4 lg:p-6 overflow-y-auto" style={{ background: "var(--surface2)" }}>
      <div className="w-full max-w-[720px]">
        <PdfCanvasPreview
          getBlob={({ signal }) => renderPreviewBlob(type, params, { signal })}
          serialized={serialized}
          debounce={700}
          className="rounded-lg"
          style={{ background: "var(--bg-app-2)", aspectRatio: "210/297" }}
          placeholder={
            <div className="text-center px-6">
              <div className="text-sm" style={{ color: "var(--faint)" }}>Corrigez la date de validité pour voir l'aperçu.</div>
            </div>
          }
        />
      </div>
    </div>
  );
}

export function useArticleDrag(lines, setLines) {
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  const getDragHandlers = (idx) => ({
    draggable: true,
    onDragStart: (e) => { setDragIdx(idx); e.dataTransfer.effectAllowed = "move"; },
    onDragOver: (e) => { e.preventDefault(); setDragOverIdx(idx); },
    onDrop: (e) => {
      e.preventDefault();
      if (dragIdx !== null && dragIdx !== idx) {
        const next = [...lines];
        const [moved] = next.splice(dragIdx, 1);
        next.splice(idx, 0, moved);
        setLines(next);
      }
      setDragIdx(null);
      setDragOverIdx(null);
    },
    onDragEnd: () => { setDragIdx(null); setDragOverIdx(null); },
  });

  return { dragIdx, dragOverIdx, getDragHandlers };
}

// Document figé (devis accepté/refusé, facture émise) : tout le formulaire
// passe en lecture seule d'un coup, sans dupliquer la logique champ par champ.
export function EditorFieldset({ locked, children }) {
  return (
    <fieldset disabled={locked} className="otb-editor-fieldset space-y-4" data-locked={locked ? "true" : undefined}>
      {children}
    </fieldset>
  );
}

// Bandeau d'état en tête de formulaire (document figé, prochaine étape).
export function EditorNotice({ title, children, action }) {
  return (
    <div role="status" className="rounded-xl px-4 py-3 text-[13px] flex flex-wrap items-center gap-3"
      style={{ background: "var(--chip-bg)", border: "1px solid var(--chip-border)", color: "var(--text-body)" }}>
      <span style={{ flex: 1, minWidth: 220 }}>
        <strong style={{ color: "var(--text-strong)" }}>{title}</strong>
        {children ? <>{" — "}{children}</> : null}
      </span>
      {action}
    </div>
  );
}

// Brouillon créé dans une autre devise que celle du compte : proposer d'en
// changer, puis d'y revenir (audit de décembre 2026, MET-04). Changer de
// devise ne convertit aucun montant.
export function DraftCurrencyNotice({ original, current, account, onChange }) {
  if (!original || original === account) return null;
  const switched = current === account;
  return (
    <EditorNotice
      title={switched ? `Brouillon passé en ${account}` : `Brouillon en ${current}`}
      action={(
        <Btn size="sm" variant="soft" onClick={() => onChange(switched ? original : account)}>
          {switched ? `Revenir à ${original}` : `Passer en ${account}`}
        </Btn>
      )}
    >
      {switched
        ? "les montants n'ont pas été convertis."
        : `le compte facture en ${account}. Changer de devise ne convertit pas les montants.`}
    </EditorNotice>
  );
}

