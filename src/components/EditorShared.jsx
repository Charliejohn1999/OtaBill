import React, { useState, useEffect, useRef } from "react";
import {
  ChevronLeft, X, Eye, GripVertical, Trash2, Copy, Plus,
  Loader2, AlertCircle, ChevronDown, Pen, Check
} from "lucide-react";
import { Btn, Badge } from "./primitives";
import { money } from "../utils";
import { api } from "../utils/api";
import { isAssujetti } from "../utils/vat";
import { UNIT_OPTIONS } from "../utils/units";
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
export function EditorTopBar({ title, onBack, onSave, onPreview, saving, lastSaved, saveState = "saved", saveError = "", onRetry, badge, extraActions, primaryAction, menuActions = [] }) {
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
                    {clients.map(c => (
                      <button key={c.id} role="option" aria-selected={c.id === clientId} onClick={() => { onChangeClient(c.id); setOpen(false); }}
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
          <select value={clientId} onChange={e => onChangeClient(e.target.value)} aria-label="Sélectionner un client"
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
            <option value="">Sélectionner un client</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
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

// Champs (labels au-dessus, contrôle en dessous) : lisibilité et confort
// d'édition, cohérents desktop et mobile. La saisie reste rapide : un titre
// large, une description confortable, puis quantité / unité / prix / TVA.
function Field({ label, children, className = "" }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>{label}</span>
      {children}
    </label>
  );
}

export function ArticleCard({ line, index, onUpdate, onRemove, onDuplicate, dragHandlers, isDragging, isDragOver, vatOptions, currency }) {
  const lineTotal = (Number(line.qty) || 0) * (Number(line.price) || 0);
  const ctrl = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };
  const hasVat = vatOptions && vatOptions.length > 0;
  const { draggable, onDragStart, onDragEnd, ...dropHandlers } = dragHandlers || {};

  return (
    <div
      {...dropHandlers}
      className="article-card rounded-2xl p-3.5 transition-all"
      style={{
        background: "var(--surface)",
        border: `1.5px solid ${isDragOver ? "var(--accent)" : "var(--border)"}`,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      {/* En-tête : poignée + numéro à gauche, total + actions à droite */}
      <div className="flex items-center gap-2 mb-2.5">
        <span
          draggable={draggable}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          className="grid place-items-center shrink-0 w-6 h-6 rounded-md"
          style={{ color: "var(--faint)", cursor: "grab" }}
          aria-label="Déplacer la ligne"
          title="Glisser pour réordonner"
        >
          <GripVertical size={15} aria-hidden="true" />
        </span>
        <span className="text-[11px] font-bold w-6 h-6 rounded-md grid place-items-center shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>{index + 1}</span>
        <div className="flex-1" />
        <span className="text-[15px] font-bold font-mono" style={{ color: "var(--text)" }}>{money(lineTotal, currency)}</span>
        <button onClick={onDuplicate} aria-label={`Dupliquer la ligne ${index + 1}`} className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70" style={{ color: "var(--muted)", border: "1px solid var(--border)" }} title="Dupliquer"><Copy size={13} /></button>
        <button onClick={onRemove} aria-label={`Supprimer la ligne ${index + 1}`} className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70" style={{ color: "var(--red)", border: "1px solid var(--border)" }} title="Supprimer"><Trash2 size={13} /></button>
      </div>

      {/* Titre : champ large et lisible */}
      <input
        value={line.label}
        onChange={e => onUpdate("label", e.target.value)}
        placeholder="Titre de la prestation"
        aria-label={`Titre de la ligne ${index + 1}`}
        className="w-full px-3 py-2.5 rounded-xl text-[15px] font-semibold outline-none mb-2"
        style={ctrl}
      />

      {/* Description : confortable, multi-lignes */}
      <textarea
        value={line.description || ""}
        onChange={e => onUpdate("description", e.target.value)}
        placeholder="Description (optionnel) — une ligne par point pour une liste à puces"
        aria-label={`Description de la ligne ${index + 1}`}
        rows={2}
        className="w-full px-3 py-2 rounded-xl text-[13px] outline-none resize-none mb-3 leading-relaxed"
        style={{ ...ctrl, color: "var(--muted)" }}
      />

      {/* Quantité / unité / prix / TVA */}
      <div className={`grid gap-2 ${hasVat ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        <Field label="Quantité">
          <input type="number" min="0.01" step="0.01" value={line.qty} onChange={e => onUpdate("qty", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg text-sm outline-none font-mono" style={ctrl} />
        </Field>
        <Field label="Unité">
          <select value={line.unit || "flat"} onChange={e => onUpdate("unit", e.target.value)}
            aria-label={`Unité de la ligne ${index + 1}`}
            className="w-full px-2.5 py-2 rounded-lg text-sm outline-none" style={ctrl}>
            {UNIT_OPTIONS.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Prix unitaire">
          <input type="number" min="0" step="0.01" value={line.price} onChange={e => onUpdate("price", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg text-sm outline-none font-mono" style={ctrl} />
        </Field>
        {hasVat && (
          <Field label="TVA">
            <select value={line.vatRateCode || vatOptions[0].code} onChange={e => onUpdate("vatRateCode", e.target.value)}
              aria-label={`Taux de TVA de la ligne ${index + 1}`}
              className="w-full px-2.5 py-2 rounded-lg text-sm outline-none" style={ctrl}>
              {vatOptions.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
            </select>
          </Field>
        )}
      </div>
    </div>
  );
}

export function FinancialSummary({ total, validCount, breakdown, currency }) {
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
          style={{ background: "#e9edf2", aspectRatio: "210/297" }}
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
