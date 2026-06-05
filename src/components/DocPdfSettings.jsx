import React, { useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { Card, Switch } from "./primitives";
import { normalizeDocumentSettings } from "../utils/documentSettings";

function ToggleRow({ label, checked, onChange, help }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl" style={{ background: "var(--surface2)" }}>
      <div className="flex-1 min-w-0">
        <button type="button" onClick={() => onChange(!checked)} className="text-[13px] font-medium text-left" style={{ color: "var(--text)" }}>
          {label}
        </button>
        {help && <p className="text-[11px] mt-0.5" style={{ color: "var(--faint)" }}>{help}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function GroupLabel({ children }) {
  return (
    <div className="flex items-center gap-2 mt-2 mb-1">
      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--faint)" }}>{children}</span>
      <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
    </div>
  );
}

export function DocPdfSettings({ settings, onChange, globalSettings, docType }) {
  const [open, setOpen] = useState(false);
  const s = normalizeDocumentSettings(settings);

  const set = (key) => (val) => {
    onChange({ ...s, [key]: val });
  };

  const resetToDefaults = () => {
    onChange(normalizeDocumentSettings(globalSettings));
  };

  const isDevis = docType === "devis";
  const isFacture = docType === "facture";

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2"
      >
        <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
          Options PDF du document
        </div>
        {open ? <ChevronDown size={14} style={{ color: "var(--faint)" }} /> : <ChevronRight size={14} style={{ color: "var(--faint)" }} />}
      </button>

      {open && (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-[11px] mb-1" style={{ color: "var(--faint)" }}>
            Ces options s'appliquent uniquement à ce document.
          </p>

          <GroupLabel>Affichage général</GroupLabel>
          <ToggleRow label="Afficher le titre" checked={s.showDocumentTitle} onChange={set("showDocumentTitle")} />
          <ToggleRow label="Afficher les notes d'en-tête" checked={!!s.headerNotes} onChange={(v) => set("headerNotes")(v ? (globalSettings?.headerNotes || " ") : "")} help="Utilise les notes configurées dans les paramètres globaux." />
          <ToggleRow label="Afficher les notes de pied de page" checked={!!s.footerNotes} onChange={(v) => set("footerNotes")(v ? (globalSettings?.footerNotes || " ") : "")} />

          <GroupLabel>Mentions légales</GroupLabel>
          <ToggleRow label="Mention de TVA" checked={s.showVatMention} onChange={set("showVatMention")} />
          <ToggleRow label="Conditions générales" checked={!!s.termsAndConditions} onChange={(v) => set("termsAndConditions")(v ? (globalSettings?.termsAndConditions || " ") : "")} />
          <ToggleRow label="Mention médiateur" checked={!!s.mediatorMention} onChange={(v) => set("mediatorMention")(v ? (globalSettings?.mediatorMention || " ") : "")} />
          <ToggleRow label="Mention AGA" checked={s.showAgaMention} onChange={set("showAgaMention")} />

          {isDevis && (
            <>
              <GroupLabel>Devis</GroupLabel>
              <ToggleRow label="Bon pour accord" checked={s.showApprovalMention} onChange={set("showApprovalMention")} />
            </>
          )}

          {isFacture && (
            <>
              <GroupLabel>Facture</GroupLabel>
              <ToggleRow label="Référence du devis source" checked={s.showSourceQuoteRef} onChange={set("showSourceQuoteRef")} help="Affiche le numéro du devis d'origine." />
            </>
          )}

          <GroupLabel>Coordonnées émetteur</GroupLabel>
          <ToggleRow label="Email" checked={s.showEmail} onChange={set("showEmail")} />
          <ToggleRow label="Téléphone" checked={s.showPhone} onChange={set("showPhone")} />
          <ToggleRow label="Adresse" checked={s.showAddress} onChange={set("showAddress")} />
          <ToggleRow label="SIRET" checked={s.showSiret} onChange={set("showSiret")} />
          <ToggleRow label="N° TVA" checked={s.showVatNumber} onChange={set("showVatNumber")} />

          <GroupLabel>Coordonnées bancaires</GroupLabel>
          {isDevis && (
            <>
              <ToggleRow label="IBAN" checked={s.showIbanOnQuotes} onChange={set("showIbanOnQuotes")} />
              <ToggleRow label="BIC" checked={s.showBicOnQuotes} onChange={set("showBicOnQuotes")} />
            </>
          )}
          {isFacture && (
            <>
              <ToggleRow label="IBAN" checked={s.showIbanOnInvoices} onChange={set("showIbanOnInvoices")} />
              <ToggleRow label="BIC" checked={s.showBicOnInvoices} onChange={set("showBicOnInvoices")} />
            </>
          )}

          <div className="mt-2">
            <button
              type="button"
              onClick={resetToDefaults}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
              style={{ color: "var(--accent-text)", background: "var(--accent-soft)" }}
            >
              <RotateCcw size={12} /> Réinitialiser avec les paramètres par défaut
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
