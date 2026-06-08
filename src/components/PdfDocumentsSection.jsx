import React from "react";
import { FileText, Palette, Type, PanelBottom, Rows3, Image, LayoutTemplate, Save, Sparkles } from "lucide-react";
import { Btn, Card, Switch } from "./primitives";

const THEMES = [
  { value: "minimal", label: "Minimal", description: "Sobre et épuré, maximum d'espace blanc." },
  { value: "modern", label: "Business", description: "Mise en page professionnelle, couleurs équilibrées." },
  { value: "professional", label: "Professionnel", description: "Dense, structuré, rassurant pour les clients B2B." },
  { value: "premium", label: "Premium", description: "En-têtes sombres, bordures marquées, rendu haut de gamme." },
];

const COLOR_SWATCHES = ["#5B57E0", "#2563EB", "#0F766E", "#C2410C", "#BE123C", "#111827"];

const TYPOGRAPHY_OPTIONS = [
  ["sans", "Sans moderne"],
  ["serif", "Serif premium"],
  ["mono", "Mono technique"],
];

const MARGIN_OPTIONS = [
  ["compact", "Compact"],
  ["comfortable", "Confort"],
  ["spacious", "Aéré"],
];

const TABLE_OPTIONS = [
  ["simple", "Simple"],
  ["striped", "Lignes alternées"],
  ["bordered", "Encadré"],
];

const FOOTER_OPTIONS = [
  ["discreet", "Discret"],
  ["band", "Bandeau"],
  ["signature", "Signature"],
];

function clampText(value, fallback) {
  const text = String(value || "").trim();
  return text || fallback;
}

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="flex items-start gap-2 mb-3">
      <div className="grid place-items-center w-8 h-8 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
        <Icon size={15} />
      </div>
      <div>
        <h4 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{title}</h4>
        {description && <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>{description}</p>}
      </div>
    </div>
  );
}

function ToggleLine({ label, help, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
      <div className="min-w-0">
        <button type="button" onClick={() => onChange(!checked)} className="text-sm font-medium text-left" style={{ color: "var(--text)" }}>
          {label}
        </button>
        {help && <p className="text-[11px] mt-0.5" style={{ color: "var(--faint)" }}>{help}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function TextAreaControl({ label, value, onChange, placeholder, rows = 3 }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold" style={{ color: "var(--muted)" }}>{label}</span>
      <textarea
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
      />
    </label>
  );
}

function SelectControl({ label, value, onChange, options }) {
  return (
    <label className="flex flex-col gap-1.5 min-w-[160px] flex-1">
      <span className="text-[12px] font-semibold" style={{ color: "var(--muted)" }}>{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="px-3 py-2.5 rounded-xl text-sm outline-none"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
      >
        {options.map(([optionValue, labelText]) => <option key={optionValue} value={optionValue}>{labelText}</option>)}
      </select>
    </label>
  );
}

function ThemeCard({ theme, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-xl p-3 text-left transition-all"
      style={{
        border: `1px solid ${selected ? "var(--accent)" : "var(--border)"}`,
        background: selected ? "var(--accent-soft)" : "var(--surface2)",
        color: "var(--text)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{theme.label}</span>
        <span className="w-7 h-7 rounded-lg grid grid-cols-2 gap-0.5 p-1" style={{ background: selected ? "var(--accent)" : "var(--border)" }}>
          <span className="rounded-sm" style={{ background: selected ? "#fff" : "var(--surface)" }} />
          <span className="rounded-sm opacity-70" style={{ background: selected ? "#fff" : "var(--surface)" }} />
          <span className="rounded-sm col-span-2 opacity-80" style={{ background: selected ? "#fff" : "var(--surface)" }} />
        </span>
      </div>
      <p className="text-xs mt-1.5 leading-snug" style={{ color: selected ? "var(--accent-text)" : "var(--muted)" }}>{theme.description}</p>
    </button>
  );
}

function DesignPanel({ settings, setDoc }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <SectionTitle icon={LayoutTemplate} title="Thèmes PDF" description="Une base visuelle prête à étendre plus tard en templates personnalisés." />
        <div className="grid sm:grid-cols-2 gap-2">
          {THEMES.map(theme => (
            <ThemeCard key={theme.value} theme={theme} selected={settings.pdfTheme === theme.value} onSelect={() => setDoc("pdfTheme", theme.value)} />
          ))}
        </div>
      </div>

      <div>
        <SectionTitle icon={Palette} title="Couleurs" description="La couleur principale pilote titres, accents et tableau." />
        <div className="flex flex-wrap items-center gap-2">
          {COLOR_SWATCHES.map(color => (
            <button
              key={color}
              type="button"
              title={color}
              onClick={() => setDoc("primaryColor", color)}
              className="w-9 h-9 rounded-xl"
              style={{ background: color, border: settings.primaryColor === color ? "3px solid var(--text)" : "1px solid var(--border)" }}
            />
          ))}
          <label className="inline-flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)" }}>
            <span className="text-xs font-medium">Personnalisée</span>
            <input type="color" value={settings.primaryColor || "#5B57E0"} onChange={e => setDoc("primaryColor", e.target.value)} className="w-8 h-7 bg-transparent" />
          </label>
        </div>
      </div>

      <div>
        <SectionTitle icon={Type} title="Typographie et espace" description="Des réglages simples maintenant, une base pour l’éditeur visuel plus tard." />
        <div className="flex flex-wrap gap-3">
          <SelectControl label="Typographie" value={settings.pdfTypography} onChange={value => setDoc("pdfTypography", value)} options={TYPOGRAPHY_OPTIONS} />
          <SelectControl label="Marges" value={settings.pdfMargin} onChange={value => setDoc("pdfMargin", value)} options={MARGIN_OPTIONS} />
        </div>
      </div>

      <div>
        <SectionTitle icon={Rows3} title="Tableau" description="Choisis le rythme visuel des lignes de prestations." />
        <div className="flex flex-wrap gap-3">
          <SelectControl label="Style tableau" value={settings.tableStyle} onChange={value => setDoc("tableStyle", value)} options={TABLE_OPTIONS} />
        </div>
      </div>

      <div>
        <SectionTitle icon={PanelBottom} title="Footer" description="Contrôle le branding et la signature de bas de page." />
        <div className="flex flex-wrap gap-3">
          <SelectControl label="Style footer" value={settings.footerStyle} onChange={value => setDoc("footerStyle", value)} options={FOOTER_OPTIONS} />
        </div>
      </div>

      <div>
        <SectionTitle icon={Image} title="Logo" description="Structure prête pour un upload de logo plus tard." />
        <ToggleLine label="Afficher le logo / monogramme" checked={settings.showLogo} onChange={value => setDoc("showLogo", value)} help="Pour l’instant, le preview utilise les initiales de l’entreprise." />
      </div>
    </div>
  );
}

function ContentPanel({ settings, setDoc }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <SectionTitle icon={FileText} title="Contenu affiché" description="Les informations qui apparaissent dans les devis et factures." />
        <div className="grid md:grid-cols-2 gap-2">
          <ToggleLine label="Titre du document" checked={settings.showDocumentTitle} onChange={value => setDoc("showDocumentTitle", value)} />
          <ToggleLine label="Référence devis sur facture" checked={settings.showSourceQuoteRef} onChange={value => setDoc("showSourceQuoteRef", value)} />
          <ToggleLine label="Email" checked={settings.showEmail} onChange={value => setDoc("showEmail", value)} />
          <ToggleLine label="Téléphone" checked={settings.showPhone} onChange={value => setDoc("showPhone", value)} />
          <ToggleLine label="Adresse" checked={settings.showAddress} onChange={value => setDoc("showAddress", value)} />
          <ToggleLine label="SIRET" checked={settings.showSiret} onChange={value => setDoc("showSiret", value)} />
          <ToggleLine label="TVA intracommunautaire" checked={settings.showVatNumber} onChange={value => setDoc("showVatNumber", value)} />
          <ToggleLine label="Pied de page" checked={settings.showFooter} onChange={value => setDoc("showFooter", value)} />
        </div>
      </div>

      <div>
        <SectionTitle icon={FileText} title="Mentions" description="Textes juridiques et notes réutilisés sur les PDF." />
        <div className="grid gap-3">
          <TextAreaControl label="Notes d’entête" value={settings.headerNotes} onChange={value => setDoc("headerNotes", value)} placeholder="Message court au-dessus des lignes." rows={2} />
          <TextAreaControl label="Conditions générales de vente" value={settings.termsAndConditions} onChange={value => setDoc("termsAndConditions", value)} placeholder="Conditions applicables aux devis et factures." />
          <ToggleLine label="Mention TVA" checked={settings.showVatMention} onChange={value => setDoc("showVatMention", value)} />
          <TextAreaControl label="Texte TVA" value={settings.vatMention} onChange={value => setDoc("vatMention", value)} placeholder="TVA non applicable, art. 293 B du CGI" rows={2} />
          <ToggleLine label="Bon pour accord sur devis" checked={settings.showApprovalMention} onChange={value => setDoc("showApprovalMention", value)} />
          <TextAreaControl label="Texte bon pour accord" value={settings.approvalMention} onChange={value => setDoc("approvalMention", value)} placeholder="Bon pour accord" rows={2} />
          <ToggleLine label="Mention AGA" checked={settings.showAgaMention} onChange={value => setDoc("showAgaMention", value)} />
          <TextAreaControl label="Texte AGA" value={settings.agaMention} onChange={value => setDoc("agaMention", value)} placeholder="Membre d'une association agréée..." rows={2} />
          <TextAreaControl label="Mention médiateur" value={settings.mediatorMention} onChange={value => setDoc("mediatorMention", value)} placeholder="Coordonnées du médiateur de la consommation." rows={2} />
          <TextAreaControl label="Notes de pied de contenu" value={settings.footerNotes} onChange={value => setDoc("footerNotes", value)} placeholder="Note complémentaire affichée en bas du contenu." rows={2} />
          <TextAreaControl label="Texte footer" value={settings.footerText} onChange={value => setDoc("footerText", value)} placeholder="Document généré avec OtaBill" rows={2} />
        </div>
      </div>

      <div>
        <SectionTitle icon={FileText} title="Coordonnées bancaires" description="Sépare les devis des factures pour garder la bonne intention commerciale." />
        <div className="grid md:grid-cols-2 gap-2">
          <ToggleLine label="IBAN autorisé" checked={settings.showIban} onChange={value => setDoc("showIban", value)} />
          <ToggleLine label="BIC autorisé" checked={settings.showBic} onChange={value => setDoc("showBic", value)} />
          <ToggleLine label="IBAN sur devis" checked={settings.showIbanOnQuotes} onChange={value => setDoc("showIbanOnQuotes", value)} />
          <ToggleLine label="IBAN sur factures" checked={settings.showIbanOnInvoices} onChange={value => setDoc("showIbanOnInvoices", value)} />
          <ToggleLine label="BIC sur devis" checked={settings.showBicOnQuotes} onChange={value => setDoc("showBicOnQuotes", value)} />
          <ToggleLine label="BIC sur factures" checked={settings.showBicOnInvoices} onChange={value => setDoc("showBicOnInvoices", value)} />
        </div>
      </div>
    </div>
  );
}

function PreviewLine({ width = "100%", muted }) {
  return <span className="block h-2 rounded-full" style={{ width, background: muted ? "var(--border)" : "currentColor", opacity: muted ? 1 : 0.18 }} />;
}

function PdfPreview({ settings, user }) {
  const color = settings.primaryColor || "#5B57E0";
  const theme = settings.pdfTheme || "modern";
  const pagePadding = settings.pdfMargin === "compact" ? 18 : settings.pdfMargin === "spacious" ? 34 : 26;
  const font = settings.pdfTypography === "serif" ? "Georgia, serif" : settings.pdfTypography === "mono" ? "'JetBrains Mono', monospace" : "var(--body)";
  const company = clampText(user?.company || user?.name, "OtaBill Studio");
  const initials = company.split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase();
  const headerBg = theme === "minimal" ? "transparent" : theme === "premium" ? "linear-gradient(135deg, #111827, #374151)" : color;
  const headerColor = theme === "minimal" ? color : "#fff";
  const tableBg = settings.tableStyle === "bordered" ? "transparent" : settings.tableStyle === "striped" ? "rgba(91, 87, 224, .06)" : "var(--surface2)";

  return (
    <div className="rounded-2xl p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <div className="text-[11px] font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--faint)" }}>Aperçu temps réel</div>
      <div className="mx-auto rounded-xl overflow-hidden" style={{ width: "min(100%, 330px)", aspectRatio: "210 / 297", background: "#fff", color: "#111827", boxShadow: "0 18px 40px rgba(15,23,42,.16)", fontFamily: font }}>
        <div style={{ padding: pagePadding }}>
          <div className="rounded-xl p-4" style={{ background: headerBg, color: headerColor, border: theme === "minimal" ? `1px solid ${color}` : "none" }}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {settings.showLogo && (
                  <div className="grid place-items-center w-9 h-9 rounded-xl text-xs font-bold shrink-0" style={{ background: theme === "minimal" ? `${color}18` : "rgba(255,255,255,.18)", color: headerColor }}>
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{company}</div>
                  <div className="text-[9px] opacity-75">Design PDF {THEMES.find(item => item.value === theme)?.label}</div>
                </div>
              </div>
              <div className="text-right">
                {settings.showDocumentTitle && <div className="text-lg font-bold">Devis</div>}
                <div className="text-[10px] opacity-80">D-2026-0042</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="rounded-lg p-3" style={{ background: "#F8FAFC", border: "1px solid #E5E7EB" }}>
              <div className="text-[8px] font-bold mb-2" style={{ color }}>ÉMETTEUR</div>
              <div className="text-[10px] font-semibold">{company}</div>
              {settings.showEmail && <div className="text-[8px] text-gray-500">contact@otabill.fr</div>}
              {settings.showAddress && <div className="text-[8px] text-gray-500">12 rue des Freelances</div>}
              {settings.showSiret && <div className="text-[8px] text-gray-500">SIRET 123 456 789</div>}
            </div>
            <div className="rounded-lg p-3" style={{ background: "#F8FAFC", border: "1px solid #E5E7EB" }}>
              <div className="text-[8px] font-bold mb-2" style={{ color }}>CLIENT</div>
              <div className="text-[10px] font-semibold">CPTS Montreuil</div>
              <div className="text-[8px] text-gray-500">contact@client.fr</div>
              <div className="text-[8px] text-gray-500">Montreuil</div>
            </div>
          </div>

          {settings.headerNotes && <div className="text-[8px] mt-3 rounded-lg p-2" style={{ background: `${color}10`, color: "#374151" }}>{settings.headerNotes}</div>}

          <div className="mt-4 rounded-lg overflow-hidden" style={{ border: settings.tableStyle === "bordered" ? `1px solid ${color}` : "1px solid #E5E7EB" }}>
            <div className="grid grid-cols-[1fr_48px] text-[8px] font-bold px-3 py-2" style={{ background: color, color: "#fff" }}>
              <span>Désignation</span><span className="text-right">Montant</span>
            </div>
            {["Atelier cadrage", "Design pages clés", "Intégration WordPress"].map((label, index) => (
              <div key={label} className="grid grid-cols-[1fr_48px] gap-2 px-3 py-2 text-[8px]" style={{ background: index % 2 && settings.tableStyle === "striped" ? tableBg : "#fff", borderTop: "1px solid #EEF2F7" }}>
                <span>{label}</span><span className="text-right font-semibold">{index === 2 ? "1 700 €" : index === 1 ? "1 200 €" : "600 €"}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 ml-auto rounded-lg px-3 py-2 text-right" style={{ width: 140, background: color, color: "#fff" }}>
            <div className="text-[8px] opacity-80">Total HT</div>
            <div className="text-sm font-bold">3 500 €</div>
          </div>

          <div className="mt-4 grid gap-1 text-[7px] text-gray-500">
            {settings.showVatMention && <PreviewLine width="90%" muted />}
            {settings.showApprovalMention && <PreviewLine width="65%" muted />}
            {settings.showFooter && <PreviewLine width="75%" muted />}
          </div>
        </div>
        {settings.showFooter && settings.footerStyle === "band" && <div className="h-6 mt-auto" style={{ background: color }} />}
      </div>
    </div>
  );
}

function RoadmapBlock() {
  return (
    <div className="rounded-2xl p-4" style={{ background: "var(--surface2)", border: "1px dashed var(--border)", color: "var(--muted)" }}>
      <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--text)" }}>
        <Sparkles size={15} style={{ color: "var(--accent)" }} /> Architecture extensible
      </div>
      <p className="text-xs mt-1 leading-relaxed">
        Cette section prépare les fondations pour des templates personnalisés, un éditeur visuel et du branding avancé. L’éditeur n’est pas codé ici : on garde des réglages simples et stables.
      </p>
    </div>
  );
}

export function PdfDocumentsSection({ settings, setDoc, onSave, dirty, saving, user }) {
  return (
    <Card>
      <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-3 mb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold mb-2" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
            <FileText size={13} /> PDF & Documents
          </div>
          <h3 className="text-lg font-bold" style={{ color: "var(--text)", fontFamily: "var(--display)" }}>Design et contenu de vos PDF</h3>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: "var(--muted)" }}>
            Pilotez l’apparence et les mentions de vos devis/factures sans toucher au code. Inspiré des outils modernes, mais pensé pour rester simple.
          </p>
        </div>
        <Btn size="sm" onClick={onSave} disabled={!dirty || saving} icon={Save}>Enregistrer PDF</Btn>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5">
        <div className="flex flex-col gap-5">
          <DesignPanel settings={settings} setDoc={setDoc} />
          <ContentPanel settings={settings} setDoc={setDoc} />
          <RoadmapBlock />
        </div>
        <div className="xl:sticky xl:top-20 h-fit">
          <PdfPreview settings={settings} user={user} />
        </div>
      </div>
    </Card>
  );
}
