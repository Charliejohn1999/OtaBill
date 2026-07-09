import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Palette, Image, Award, Layout, Columns3, Sparkles, Settings2,
  Download, RotateCcw, Loader2, AlertCircle, FileText, ReceiptText,
  Eye, EyeOff, Upload, X, Plus
} from "lucide-react";
import { Card, Btn, Switch } from "../components/primitives";
import { renderPreviewBlob } from "../utils/pdfRender";
import { triggerDownload } from "../utils/serverPdf";
import { PdfCanvasPreview } from "../components/PdfCanvasPreview";
import { DEFAULT_DOCUMENT_SETTINGS } from "../utils/documentSettings";

const TABS = [
  { id: "couleur", icon: Palette, label: "Couleur" },
  { id: "logo", icon: Image, label: "Logo" },
  { id: "footer-logos", icon: Award, label: "Badges" },
  { id: "decoration", icon: Sparkles, label: "Déco" },
  { id: "avance", icon: Settings2, label: "Avancé" },
];

const COLOR_SWATCHES = ["#1A73E8", "#2563EB", "#5B57E0", "#0F766E", "#C2410C", "#7C3AED", "#111827", "#DB2777"];
const SECONDARY_SWATCHES = ["#6E6A63", "#64748B", "#374151", "#78716C", "#334155"];

const SAMPLE_CLIENT = { name: "CPTS Montreuil", contact: "Marie Dupont", email: "marie@cpts-montreuil.fr", phone: "06 12 34 56 78", city: "Montreuil" };
const SAMPLE_LINES = [
  { label: "Atelier de cadrage", description: "Définition des objectifs et périmètre", unit: "forfait", qty: 1, price: 600 },
  { label: "Design pages clés", description: "Maquettes haute-fidélité", unit: "jour", qty: 3, price: 400 },
  { label: "Intégration web", description: "Développement responsive", unit: "forfait", qty: 1, price: 1700 },
];

function buildSampleParams(type, settings) {
  const base = { client: SAMPLE_CLIENT, lines: SAMPLE_LINES, pdfSettings: settings };
  if (type === "devis") {
    return { ...base, docId: "D-2026-0042", date: new Date().toLocaleDateString("fr-FR"), total: 3900, payment: "Acompte de 30% à la commande, solde à la livraison.", legal: settings.vatMention || "TVA non applicable, art. 293 B du CGI" };
  }
  return { ...base, docId: "F-2026-0018", date: new Date().toLocaleDateString("fr-FR"), amount: 3900, status: "impayé", fromDevis: "D-2026-0042", payment: "Paiement à réception par virement bancaire.", legal: settings.vatMention || "TVA non applicable, art. 293 B du CGI" };
}

function ToggleLine({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-3" style={{ background: "var(--surface2)" }}>
      <button type="button" onClick={() => onChange(!checked)} className="text-left flex items-center gap-2.5 min-w-0">
        {checked ? <Eye size={14} className="shrink-0" style={{ color: "var(--accent)" }} /> : <EyeOff size={14} className="shrink-0" style={{ color: "var(--faint)" }} />}
        <div className="min-w-0">
          <div className="text-sm font-medium" style={{ color: "var(--text)" }}>{label}</div>
          {description && <div className="text-[11px] mt-0.5" style={{ color: "var(--faint)" }}>{description}</div>}
        </div>
      </button>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold" style={{ color: "var(--muted)" }}>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function ImageUploader({ value, onChange, label, hint }) {
  const fileRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div>
      <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>{label}</div>
      {value ? (
        <div className="relative inline-block">
          <img src={value} alt="Logo" className="max-h-16 max-w-[200px] rounded-lg" style={{ border: "1px solid var(--border)" }} />
          <button type="button" onClick={() => onChange("")} className="absolute -top-2 -right-2 w-5 h-5 rounded-full grid place-items-center" style={{ background: "var(--red)", color: "#fff" }}>
            <X size={10} />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-xl px-4 py-3 transition-colors" style={{ background: "var(--surface2)", border: "1.5px dashed var(--border)", color: "var(--muted)" }}>
          <Upload size={16} />
          <span className="text-sm">Charger une image</span>
        </button>
      )}
      {hint && <p className="text-[11px] mt-1.5" style={{ color: "var(--faint)" }}>{hint}</p>}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={handleFile} className="hidden" />
    </div>
  );
}

function MultiImageUploader({ value, onChange, label, hint, max = 5 }) {
  const fileRef = useRef(null);
  let images = [];
  try { images = value ? JSON.parse(value) : []; } catch { images = []; }
  if (!Array.isArray(images)) images = [];

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/") || file.size > 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => onChange(JSON.stringify([...images, reader.result]));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const remove = (idx) => {
    const next = images.filter((_, i) => i !== idx);
    onChange(next.length ? JSON.stringify(next) : "");
  };

  return (
    <div>
      <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>{label}</div>
      <div className="flex flex-wrap gap-2">
        {images.map((src, i) => (
          <div key={i} className="relative">
            <img src={src} alt={`Badge ${i + 1}`} className="h-12 rounded-lg" style={{ border: "1px solid var(--border)" }} />
            <button type="button" onClick={() => remove(i)} className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full grid place-items-center" style={{ background: "var(--red)", color: "#fff" }}>
              <X size={8} />
            </button>
          </div>
        ))}
        {images.length < max && (
          <button type="button" onClick={() => fileRef.current?.click()} className="w-12 h-12 rounded-lg grid place-items-center transition-colors" style={{ background: "var(--surface2)", border: "1.5px dashed var(--border)", color: "var(--faint)" }}>
            <Plus size={16} />
          </button>
        )}
      </div>
      {hint && <p className="text-[11px] mt-1.5" style={{ color: "var(--faint)" }}>{hint}</p>}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={handleFile} className="hidden" />
    </div>
  );
}

function LivePdfPreview({ type, settings }) {
  const serialized = JSON.stringify({ type, ...settings });
  const debounce = 700;
  return (
    <PdfCanvasPreview
      getBlob={({ signal }) => renderPreviewBlob(type, buildSampleParams(type, settings), { signal })}
      serialized={serialized}
      debounce={debounce}
      className="rounded-xl"
      style={{ background: "#e9edf2", aspectRatio: "210/297", minHeight: 400 }}
    />
  );
}

function TabCouleur({ settings, set }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-[12px] font-semibold mb-2.5" style={{ color: "var(--muted)" }}>Couleur principale</div>
        <div className="flex flex-wrap items-center gap-2">
          {COLOR_SWATCHES.map(color => (
            <button key={color} type="button" onClick={() => set("primaryColor", color)} className="w-9 h-9 rounded-lg transition-transform hover:scale-110" style={{ background: color, border: settings.primaryColor === color ? "3px solid var(--text)" : "1px solid var(--border)", boxShadow: settings.primaryColor === color ? "0 0 0 2px var(--bg)" : "none" }} />
          ))}
          <label className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <span className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>Custom</span>
            <input type="color" value={settings.primaryColor || "#5B57E0"} onChange={e => set("primaryColor", e.target.value)} className="w-6 h-6 bg-transparent cursor-pointer" />
          </label>
        </div>
      </div>
      <div>
        <div className="text-[12px] font-semibold mb-2.5" style={{ color: "var(--muted)" }}>Couleur secondaire</div>
        <div className="flex flex-wrap items-center gap-2">
          {SECONDARY_SWATCHES.map(color => (
            <button key={color} type="button" onClick={() => set("secondaryColor", color)} className="w-9 h-9 rounded-lg transition-transform hover:scale-110" style={{ background: color, border: settings.secondaryColor === color ? "3px solid var(--text)" : "1px solid var(--border)", boxShadow: settings.secondaryColor === color ? "0 0 0 2px var(--bg)" : "none" }} />
          ))}
          <label className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <span className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>Custom</span>
            <input type="color" value={settings.secondaryColor || "#6E6A63"} onChange={e => set("secondaryColor", e.target.value)} className="w-6 h-6 bg-transparent cursor-pointer" />
          </label>
        </div>
      </div>
    </div>
  );
}

function TabLogo({ settings, set }) {
  return (
    <div className="flex flex-col gap-4">
      <ToggleLine label="Afficher le logo" description="Un monogramme automatique est utilisé si aucun logo n'est chargé." checked={settings.showLogo} onChange={v => set("showLogo", v)} />
      {settings.showLogo && (
        <ImageUploader value={settings.logoImage} onChange={v => set("logoImage", v)} label="Logo personnalisé" hint="PNG, JPG ou SVG — max 2 Mo. Idéalement sur fond transparent." />
      )}
    </div>
  );
}

function TabFooterLogos({ settings, set }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12px]" style={{ color: "var(--muted)" }}>
        Ajoutez des logos de certification (Qualiopi, RGE, OPQCM…) affichés en pied de page de vos documents.
      </p>
      <MultiImageUploader value={settings.footerLogos} onChange={v => set("footerLogos", v)} label="Logos / badges" hint="PNG ou SVG transparent recommandé — max 1 Mo chacun, 5 logos max." max={5} />
    </div>
  );
}

function TabDecoration({ settings, set }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] mb-1" style={{ color: "var(--muted)" }}>
        Motifs décoratifs dans les coins du document, et colonne « numéro » du tableau.
      </p>
      <ToggleLine label="Décorations" description="Motifs graphiques dans les coins" checked={settings.showDecorations !== false} onChange={v => set("showDecorations", v)} />
      <ToggleLine label="Colonne numéro (#)" description="Numéro de ligne dans le tableau" checked={settings.showColumnNumber !== false} onChange={v => set("showColumnNumber", v)} />
    </div>
  );
}

function TabAvance({ settings, set }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-[12px] font-bold mb-2.5" style={{ color: "var(--text)" }}>Sections visibles</div>
        <div className="grid sm:grid-cols-2 gap-2">
          <ToggleLine label="Infos entreprise" checked={settings.showCompanyInfo !== false} onChange={v => set("showCompanyInfo", v)} />
          <ToggleLine label="Infos client" checked={settings.showClientInfo !== false} onChange={v => set("showClientInfo", v)} />
          <ToggleLine label="Conditions de paiement" checked={settings.showPaymentTerms !== false} onChange={v => set("showPaymentTerms", v)} />
          <ToggleLine label="Signature « Bon pour accord » (devis)" checked={settings.showApprovalMention !== false} onChange={v => set("showApprovalMention", v)} />
          <ToggleLine label="Pied de page" checked={settings.showFooter !== false} onChange={v => set("showFooter", v)} />
        </div>
      </div>
    </div>
  );
}

const TAB_COMPONENTS = {
  couleur: TabCouleur,
  logo: TabLogo,
  "footer-logos": TabFooterLogos,
  decoration: TabDecoration,
  avance: TabAvance,
};

export function Apparence({ user, documentSettings, onDocumentSettingsUpdate, toast }) {
  const [settings, setSettings] = useState(() => ({ ...documentSettings }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("couleur");
  const [previewType, setPreviewType] = useState("devis");

  useEffect(() => {
    if (!dirty) setSettings({ ...documentSettings });
  }, [documentSettings]);

  const set = useCallback((key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setDirty(true);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await onDocumentSettingsUpdate(settings);
      if (updated) setSettings({ ...updated });
      setDirty(false);
      toast("Apparence enregistrée");
    } catch {
      toast("Erreur : impossible d'enregistrer");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const resetSettings = {
      ...DEFAULT_DOCUMENT_SETTINGS,
      vatMention: settings.vatMention,
      termsAndConditions: settings.termsAndConditions,
      headerNotes: settings.headerNotes,
      footerNotes: settings.footerNotes,
      footerText: settings.footerText,
      approvalMention: settings.approvalMention,
      agaMention: settings.agaMention,
      mediatorMention: settings.mediatorMention,
    };
    setSettings(resetSettings);
    setDirty(true);
    toast("Apparence réinitialisée");
  };

  const handleDownloadSample = async () => {
    try {
      const blob = await renderPreviewBlob(previewType, buildSampleParams(previewType, settings));
      triggerDownload(blob, `exemple-${previewType}.pdf`);
      toast("PDF exemple téléchargé");
    } catch (e) {
      console.error("[Apparence] sample download failed:", e);
      toast("Erreur : génération du PDF exemple impossible");
    }
  };

  // Thème unique (WeasyPrint) : toute la personnalisation s'applique au PDF.
  const visibleTabs = TABS;
  const TabContent = TAB_COMPONENTS[activeTab];

  return (
    <div className="p-5 pb-24 md:p-8 max-w-[1400px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-bold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Apparence des documents</h2>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Personnalisez l'apparence de vos devis et factures. La preview affiche le vrai rendu.</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn variant="ghost" size="sm" icon={RotateCcw} onClick={handleReset}>Réinitialiser</Btn>
          <Btn size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Btn>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">

        {/* Left panel: tab content + tab bar */}
        <Card className="flex flex-col" pad={false}>
          <div className="p-5 pb-4 flex-1 min-h-[420px] overflow-y-auto">
            {TabContent && <TabContent settings={settings} set={set} />}
          </div>

          {/* Icon tab bar */}
          <div className="flex items-center justify-around border-t px-2 py-2" style={{ borderColor: "var(--border)", background: "var(--surface2)" }}>
            {visibleTabs.map(tab => {
              const active = activeTab === tab.id;
              return (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg transition-colors" style={{ color: active ? "var(--accent)" : "var(--muted)", background: active ? "var(--accent-soft)" : "transparent" }}>
                  <tab.icon size={18} />
                  <span className="text-[10px] font-semibold">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right panel: Live PDF preview */}
        <div className="xl:sticky xl:top-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--faint)" }}>Preview PDF</span>
            <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              <button onClick={() => setPreviewType("devis")} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors" style={{ background: previewType === "devis" ? "var(--accent-soft)" : "var(--surface2)", color: previewType === "devis" ? "var(--accent-text)" : "var(--muted)" }}>
                <FileText size={12} /> Devis
              </button>
              <button onClick={() => setPreviewType("facture")} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors" style={{ background: previewType === "facture" ? "var(--accent-soft)" : "var(--surface2)", color: previewType === "facture" ? "var(--accent-text)" : "var(--muted)", borderLeft: "1px solid var(--border)" }}>
                <ReceiptText size={12} /> Facture
              </button>
            </div>
          </div>

          <div className="rounded-2xl p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)", boxShadow: "0 8px 32px rgba(0,0,0,.08)" }}>
            <LivePdfPreview type={previewType} settings={settings} />
          </div>

          <Btn variant="soft" size="sm" icon={Download} onClick={handleDownloadSample} style={{ width: "100%" }}>
            Télécharger cet exemple
          </Btn>
        </div>
      </div>
    </div>
  );
}
