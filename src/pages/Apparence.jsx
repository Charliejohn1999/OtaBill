import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Palette, Type, Eye, EyeOff, Sparkles, Download, RotateCcw,
  Loader2, AlertCircle, FileText, ReceiptText, Image, Rows3
} from "lucide-react";
import { Card, Btn, Switch } from "../components/primitives";
import { previewDevisPdf, previewFacturePdf, generateDevisPdf, generateFacturePdf } from "../utils/generatePdf";
import { DEFAULT_DOCUMENT_SETTINGS } from "../utils/documentSettings";

const THEMES = [
  {
    value: "modern",
    label: "Moderne",
    description: "Couleur assumée, rythme clair et mise en page aérée.",
    preview: { stripe: true, tableStyle: "striped", decoration: "none" },
  },
  {
    value: "elegant",
    label: "Élégant",
    description: "Typographie raffinée, tons sobres, détails soignés.",
    preview: { stripe: true, tableStyle: "simple", decoration: "geometric" },
  },
  {
    value: "minimal",
    label: "Minimaliste",
    description: "Sobre, beaucoup d'espace blanc, essentiel uniquement.",
    preview: { stripe: false, tableStyle: "simple", decoration: "none" },
  },
];

const DECORATIONS = [
  { value: "none", label: "Aucun", description: "Pas de décoration" },
  { value: "geometric", label: "Géométrique", description: "Cercles discrets dans les coins" },
  { value: "sidebar", label: "Bande latérale", description: "Liseré vertical sur le bord gauche" },
  { value: "abstract", label: "Formes abstraites", description: "Ellipses légères en arrière-plan" },
  { value: "header-deco", label: "En-tête décoratif", description: "Double bande colorée en haut" },
  { value: "footer-deco", label: "Pied de page décoratif", description: "Bandes en bas de page" },
];

const COLOR_SWATCHES = ["#5B57E0", "#2563EB", "#0F766E", "#C2410C", "#7C3AED", "#111827"];
const SECONDARY_SWATCHES = ["#6E6A63", "#64748B", "#374151", "#78716C", "#334155"];

const SAMPLE_CLIENT = {
  name: "CPTS Montreuil",
  contact: "Marie Dupont",
  email: "marie@cpts-montreuil.fr",
  phone: "06 12 34 56 78",
  city: "Montreuil",
};

const SAMPLE_LINES = [
  { label: "Atelier de cadrage", description: "Définition des objectifs et périmètre", qty: 1, price: 600 },
  { label: "Design pages clés", description: "Maquettes haute-fidélité", qty: 3, price: 400 },
  { label: "Intégration web", description: "Développement responsive", qty: 1, price: 1700 },
];

function buildSampleParams(type, settings) {
  const base = {
    client: SAMPLE_CLIENT,
    lines: SAMPLE_LINES,
    pdfSettings: settings,
  };
  if (type === "devis") {
    return {
      ...base,
      docId: "D-2026-0042",
      date: new Date().toLocaleDateString("fr-FR"),
      total: 3900,
      payment: "Acompte de 30% à la commande, solde à la livraison.",
      legal: settings.vatMention || "TVA non applicable, art. 293 B du CGI",
    };
  }
  return {
    ...base,
    docId: "F-2026-0018",
    date: new Date().toLocaleDateString("fr-FR"),
    amount: 3900,
    status: "impayé",
    fromDevis: "D-2026-0042",
    payment: "Paiement à réception par virement bancaire.",
    legal: settings.vatMention || "TVA non applicable, art. 293 B du CGI",
  };
}

function SectionHeader({ icon: Icon, title, description }) {
  return (
    <div className="flex items-start gap-2.5 mb-3">
      <div className="grid place-items-center w-8 h-8 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
        <Icon size={15} />
      </div>
      <div>
        <h4 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{title}</h4>
        {description && <p className="text-[11px] mt-0.5" style={{ color: "var(--faint)" }}>{description}</p>}
      </div>
    </div>
  );
}

function ToggleLine({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
      <button type="button" onClick={() => onChange(!checked)} className="text-sm font-medium text-left flex items-center gap-2" style={{ color: "var(--text)" }}>
        {checked ? <Eye size={14} style={{ color: "var(--accent)" }} /> : <EyeOff size={14} style={{ color: "var(--faint)" }} />}
        {label}
      </button>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function ThemeCard({ theme, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-xl p-3.5 text-left transition-all"
      style={{
        border: `2px solid ${selected ? "var(--accent)" : "var(--border)"}`,
        background: selected ? "var(--accent-soft)" : "var(--surface2)",
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-sm font-bold" style={{ color: selected ? "var(--accent-text)" : "var(--text)" }}>{theme.label}</span>
        {selected && (
          <span className="w-5 h-5 rounded-full grid place-items-center" style={{ background: "var(--accent)", color: "#fff" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
        )}
      </div>
      <p className="text-[11px] leading-snug" style={{ color: selected ? "var(--accent-text)" : "var(--muted)" }}>{theme.description}</p>
    </button>
  );
}

function DecorationCard({ deco, selected, onSelect, accentColor }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-lg p-2.5 text-left transition-all flex items-center gap-2.5"
      style={{
        border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
        background: selected ? "var(--accent-soft)" : "var(--surface2)",
      }}
    >
      <div className="w-8 h-10 rounded bg-white shrink-0 relative overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {deco.value === "geometric" && (
          <>
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full opacity-20" style={{ background: accentColor }} />
            <div className="absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full opacity-15" style={{ background: accentColor }} />
          </>
        )}
        {deco.value === "sidebar" && <div className="absolute left-0 top-0 w-1 h-full" style={{ background: accentColor }} />}
        {deco.value === "abstract" && <div className="absolute -top-1 -right-2 w-6 h-4 rounded-full opacity-15" style={{ background: accentColor }} />}
        {deco.value === "header-deco" && (
          <>
            <div className="absolute top-0 left-0 w-full h-0.5" style={{ background: accentColor }} />
            <div className="absolute top-0.5 left-0 w-full h-[1px] opacity-30" style={{ background: accentColor }} />
          </>
        )}
        {deco.value === "footer-deco" && (
          <>
            <div className="absolute bottom-0 left-0 w-full h-0.5" style={{ background: accentColor }} />
            <div className="absolute bottom-0.5 left-0 w-full h-[1px] opacity-30" style={{ background: accentColor }} />
          </>
        )}
      </div>
      <div className="min-w-0">
        <div className="text-[12px] font-semibold" style={{ color: selected ? "var(--accent-text)" : "var(--text)" }}>{deco.label}</div>
        <div className="text-[10px]" style={{ color: "var(--muted)" }}>{deco.description}</div>
      </div>
    </button>
  );
}

function LivePdfPreview({ type, settings }) {
  const [url, setUrl] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(false);
  const prevUrlRef = useRef(null);
  const serialized = JSON.stringify({ type, ...settings });

  useEffect(() => {
    setGenerating(true);
    setError(false);
    const timer = setTimeout(() => {
      try {
        const params = buildSampleParams(type, settings);
        const fn = type === "devis" ? previewDevisPdf : previewFacturePdf;
        const newUrl = fn(params);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = newUrl;
        setUrl(newUrl);
        setError(false);
      } catch (e) {
        console.error("[LivePdfPreview] PDF generation failed:", e);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
        setUrl(null);
        setError(true);
      }
      setGenerating(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [serialized, type]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  return (
    <div className="relative rounded-xl overflow-hidden" style={{ background: "#525659", aspectRatio: "210/297", minHeight: 400 }}>
      {generating && (
        <div className="absolute inset-0 grid place-items-center z-10" style={{ background: "rgba(82,86,89,.6)" }}>
          <div className="flex flex-col items-center gap-1.5">
            <Loader2 size={20} className="animate-spin" style={{ color: "white" }} />
            <span className="text-[10px] text-white/60">Mise à jour…</span>
          </div>
        </div>
      )}
      {error && !generating && (
        <div className="absolute inset-0 grid place-items-center z-10" style={{ background: "#525659" }}>
          <div className="flex flex-col items-center gap-1.5">
            <AlertCircle size={20} style={{ color: "#ef4444" }} />
            <span className="text-[10px] text-white/50">Erreur de rendu</span>
          </div>
        </div>
      )}
      {url && <iframe src={url} className="w-full h-full border-0" title="Aperçu PDF" style={{ minHeight: 400 }} />}
    </div>
  );
}

export function Apparence({ user, documentSettings, onDocumentSettingsUpdate, toast }) {
  const [settings, setSettings] = useState(() => ({ ...documentSettings }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewType, setPreviewType] = useState("devis");

  useEffect(() => {
    if (!dirty) {
      setSettings({ ...documentSettings });
    }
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

  const handleDownloadSample = () => {
    const params = buildSampleParams(previewType, settings);
    if (previewType === "devis") generateDevisPdf(params);
    else generateFacturePdf(params);
    toast("PDF exemple téléchargé");
  };

  return (
    <div className="p-5 md:p-8 max-w-[1400px] mx-auto w-full">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-bold" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Apparence des documents</h2>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Personnalisez l'apparence de vos devis et factures PDF. La preview affiche le vrai rendu.</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn variant="ghost" size="sm" icon={RotateCcw} onClick={handleReset}>Réinitialiser</Btn>
          <Btn variant="soft" size="sm" icon={Download} onClick={handleDownloadSample}>Télécharger exemple</Btn>
          <Btn size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Btn>
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
        {/* Left: Settings panels */}
        <div className="flex flex-col gap-5">

          {/* A. Theme */}
          <Card>
            <SectionHeader icon={Palette} title="Thème" description="Chaque thème modifie la mise en page, pas seulement les couleurs." />
            <div className="grid sm:grid-cols-3 gap-2.5">
              {THEMES.map(theme => (
                <ThemeCard key={theme.value} theme={theme} selected={settings.pdfTheme === theme.value} onSelect={() => set("pdfTheme", theme.value)} />
              ))}
            </div>
          </Card>

          {/* B. Identity */}
          <Card>
            <SectionHeader icon={Image} title="Identité visuelle" description="Logo, couleurs principales et secondaires de vos documents." />

            <div className="mb-4">
              <ToggleLine label="Afficher le logo / monogramme" checked={settings.showLogo} onChange={v => set("showLogo", v)} />
              <p className="text-[11px] mt-1 ml-1" style={{ color: "var(--faint)" }}>Le monogramme utilise les initiales de votre entreprise.</p>
            </div>

            <div className="mb-4">
              <label className="text-[12px] font-semibold block mb-2" style={{ color: "var(--muted)" }}>Couleur principale</label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_SWATCHES.map(color => (
                  <button key={color} type="button" onClick={() => set("primaryColor", color)} className="w-8 h-8 rounded-lg transition-transform hover:scale-110"
                    style={{ background: color, border: settings.primaryColor === color ? "3px solid var(--text)" : "1px solid var(--border)", boxShadow: settings.primaryColor === color ? "0 0 0 2px var(--bg)" : "none" }} />
                ))}
                <label className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <span className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>Custom</span>
                  <input type="color" value={settings.primaryColor || "#5B57E0"} onChange={e => set("primaryColor", e.target.value)} className="w-6 h-6 bg-transparent cursor-pointer" />
                </label>
              </div>
            </div>

            <div>
              <label className="text-[12px] font-semibold block mb-2" style={{ color: "var(--muted)" }}>Couleur secondaire</label>
              <div className="flex flex-wrap items-center gap-2">
                {SECONDARY_SWATCHES.map(color => (
                  <button key={color} type="button" onClick={() => set("secondaryColor", color)} className="w-8 h-8 rounded-lg transition-transform hover:scale-110"
                    style={{ background: color, border: settings.secondaryColor === color ? "3px solid var(--text)" : "1px solid var(--border)", boxShadow: settings.secondaryColor === color ? "0 0 0 2px var(--bg)" : "none" }} />
                ))}
                <label className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                  <span className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>Custom</span>
                  <input type="color" value={settings.secondaryColor || "#6E6A63"} onChange={e => set("secondaryColor", e.target.value)} className="w-6 h-6 bg-transparent cursor-pointer" />
                </label>
              </div>
            </div>
          </Card>

          {/* C. Typography & Layout */}
          <Card>
            <SectionHeader icon={Type} title="Typographie et mise en page" description="Police, marges et style du tableau de prestations." />
            <div className="grid sm:grid-cols-3 gap-3">
              <SelectField label="Typographie" value={settings.pdfTypography} onChange={v => set("pdfTypography", v)}
                options={[["sans", "Sans-serif"], ["serif", "Serif"], ["mono", "Monospace"]]} />
              <SelectField label="Marges" value={settings.pdfMargin} onChange={v => set("pdfMargin", v)}
                options={[["compact", "Compact"], ["comfortable", "Confort"], ["spacious", "Aéré"]]} />
              <SelectField label="Style tableau" value={settings.tableStyle} onChange={v => set("tableStyle", v)}
                options={[["simple", "Simple"], ["striped", "Lignes alternées"], ["bordered", "Encadré"]]} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <SelectField label="Style footer" value={settings.footerStyle} onChange={v => set("footerStyle", v)}
                options={[["discreet", "Discret"], ["band", "Bandeau"], ["signature", "Signature"]]} />
            </div>
          </Card>

          {/* D. Sections */}
          <Card>
            <SectionHeader icon={Rows3} title="Sections activables" description="Choisissez les blocs visibles dans vos documents." />
            <div className="grid sm:grid-cols-2 gap-2">
              <ToggleLine label="Logo" checked={settings.showLogo} onChange={v => set("showLogo", v)} />
              <ToggleLine label="Titre du document" checked={settings.showDocumentTitle} onChange={v => set("showDocumentTitle", v)} />
              <ToggleLine label="Infos entreprise" checked={settings.showCompanyInfo} onChange={v => set("showCompanyInfo", v)} />
              <ToggleLine label="Infos client" checked={settings.showClientInfo} onChange={v => set("showClientInfo", v)} />
              <ToggleLine label="Notes" checked={settings.showNotes} onChange={v => set("showNotes", v)} />
              <ToggleLine label="Conditions de paiement" checked={settings.showPaymentTerms} onChange={v => set("showPaymentTerms", v)} />
              <ToggleLine label="Mentions légales" checked={settings.showLegalMentions} onChange={v => set("showLegalMentions", v)} />
              <ToggleLine label="Signature (devis)" checked={settings.showApprovalMention} onChange={v => set("showApprovalMention", v)} />
              <ToggleLine label="Pied de page" checked={settings.showFooter} onChange={v => set("showFooter", v)} />
              <ToggleLine label="Décorations" checked={settings.showDecorations} onChange={v => set("showDecorations", v)} />
            </div>
          </Card>

          {/* E. Decoration */}
          <Card>
            <SectionHeader icon={Sparkles} title="Décoration" description="Motifs professionnels et discrets pour embellir vos documents." />
            <div className="grid sm:grid-cols-2 gap-2">
              {DECORATIONS.map(deco => (
                <DecorationCard
                  key={deco.value}
                  deco={deco}
                  selected={settings.decorationStyle === deco.value}
                  onSelect={() => set("decorationStyle", deco.value)}
                  accentColor={settings.primaryColor || "#5B57E0"}
                />
              ))}
            </div>
          </Card>
        </div>

        {/* Right: Live PDF preview */}
        <div className="xl:sticky xl:top-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--faint)" }}>Preview PDF</span>
            <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              <button
                onClick={() => setPreviewType("devis")}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                style={{
                  background: previewType === "devis" ? "var(--accent-soft)" : "var(--surface2)",
                  color: previewType === "devis" ? "var(--accent-text)" : "var(--muted)",
                }}
              >
                <FileText size={12} /> Devis
              </button>
              <button
                onClick={() => setPreviewType("facture")}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                style={{
                  background: previewType === "facture" ? "var(--accent-soft)" : "var(--surface2)",
                  color: previewType === "facture" ? "var(--accent-text)" : "var(--muted)",
                  borderLeft: "1px solid var(--border)",
                }}
              >
                <ReceiptText size={12} /> Facture
              </button>
            </div>
          </div>

          <div className="rounded-2xl p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)", boxShadow: "0 8px 32px rgba(0,0,0,.08)" }}>
            <LivePdfPreview type={previewType} settings={settings} />
          </div>

          <div className="flex gap-2">
            <Btn variant="soft" size="sm" icon={Download} onClick={handleDownloadSample} style={{ flex: 1 }}>
              Télécharger cet exemple
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold" style={{ color: "var(--muted)" }}>{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="px-3 py-2.5 rounded-xl text-sm outline-none"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
      >
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
