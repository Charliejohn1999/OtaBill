import React, { useState, useEffect } from "react";
import { Save, Loader2 } from "lucide-react";
import { Btn, Card, Switch } from "../components/primitives";
import { api } from "../utils/api";
import { normalizeDocumentSettings } from "../utils/documentSettings";

function Field({ label, value, onChange, placeholder, type = "text", half, disabled }) {
  return (
    <label className={half ? "flex-1 min-w-[200px]" : "w-full"} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>{label}</span>
      <input
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="px-3 py-2.5 rounded-xl text-sm outline-none"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: disabled ? "var(--faint)" : "var(--text)", opacity: disabled ? 0.6 : 1 }}
      />
    </label>
  );
}

function TextArea({ label, value, onChange, placeholder, rows = 3, help }) {
  return (
    <label className="w-full" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>{label}</span>
      <textarea
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
      />
      {help && <span className="text-[11px]" style={{ color: "var(--faint)" }}>{help}</span>}
    </label>
  );
}

function Section({ title, description, children, action }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{title}</h3>
          {description && <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>{description}</p>}
        </div>
        {action}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </Card>
  );
}

function ToggleRow({ label, checked, onChange, help }) {
  return (
    <div className="w-full flex items-center justify-between gap-4 py-2.5 px-3 rounded-xl" style={{ background: "var(--surface2)" }}>
      <div className="flex-1 min-w-0">
        <button type="button" onClick={() => onChange(!checked)} className="text-sm font-medium text-left" style={{ color: "var(--text)" }}>
          {label}
        </button>
        {help && <p className="text-[11px] mt-0.5" style={{ color: "var(--faint)" }}>{help}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function ToggleRowHalf({ label, checked, onChange }) {
  return (
    <div className="flex-1 min-w-[220px] flex items-center justify-between gap-4 py-2.5 px-3 rounded-xl" style={{ background: "var(--surface2)" }}>
      <button type="button" onClick={() => onChange(!checked)} className="text-sm font-medium text-left flex-1 min-w-0" style={{ color: "var(--text)" }}>
        {label}
      </button>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function MiniGroup({ title, children }) {
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-2 mt-1">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--faint)" }}>{title}</h4>
        <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}

export function Settings({ user, documentSettings, onDocumentSettingsUpdate, onUserUpdate, toast }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [docForm, setDocForm] = useState(normalizeDocumentSettings(documentSettings));
  const [docSaving, setDocSaving] = useState(false);
  const [docDirty, setDocDirty] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || "",
        initials: user.initials || "",
        company: user.company || "",
        email: user.email || "",
        address: user.address || "",
        postalCode: user.postalCode || "",
        city: user.city || "",
        country: user.country || "",
        phone: user.phone || "",
        siret: user.siret || "",
        vatNumber: user.vatNumber || "",
        bankName: user.bankName || "",
        iban: user.iban || "",
        bic: user.bic || "",
        paymentTerms: user.paymentTerms || "",
        legalMentions: user.legalMentions || "",
        defaultCurrency: user.defaultCurrency || "EUR",
      });
      setDirty(false);
    }
  }, [user]);

  useEffect(() => {
    setDocForm(normalizeDocumentSettings(documentSettings));
    setDocDirty(false);
  }, [documentSettings]);

  const set = (key) => (val) => {
    setForm(prev => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const setDoc = (key) => (val) => {
    setDocForm(prev => normalizeDocumentSettings({ ...prev, [key]: val }));
    setDocDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      delete payload.email;
      const updated = await api.auth.updateProfile(payload);
      onUserUpdate(updated);
      setDirty(false);
      toast("Paramètres enregistrés");
    } catch (err) {
      toast("Erreur : " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveDocumentSettings = async () => {
    setDocSaving(true);
    try {
      const updated = await onDocumentSettingsUpdate(normalizeDocumentSettings(docForm));
      setDocForm(normalizeDocumentSettings(updated));
      setDocDirty(false);
      toast("Réglages PDF enregistrés");
    } catch (err) {
      toast("Erreur PDF : " + err.message);
    } finally {
      setDocSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 pb-24 flex flex-col gap-5" style={{ animation: "slideUp .25s ease" }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text)", fontFamily: "var(--display)" }}>Paramètres</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>
            Ces informations apparaissent sur vos devis, factures et PDF.
          </p>
        </div>
        <Btn onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          Enregistrer
        </Btn>
      </div>

      <Section title="Identité" description="Nom et entreprise affichés sur vos documents.">
        <Field label="Nom complet" value={form.name} onChange={set("name")} placeholder="Jean Dupont" half />
        <Field label="Initiales" value={form.initials} onChange={set("initials")} placeholder="JD" half />
        <Field label="Nom de l'entreprise" value={form.company} onChange={set("company")} placeholder="Ma Société" />
      </Section>

      <Section title="Coordonnées" description="Adresse et contact.">
        <Field label="Email" value={form.email} onChange={() => {}} placeholder="email@exemple.fr" half disabled />
        <Field label="Téléphone" value={form.phone} onChange={set("phone")} placeholder="06 12 34 56 78" half />
        <Field label="Adresse" value={form.address} onChange={set("address")} placeholder="42 rue de la Paix" />
        <Field label="Code postal" value={form.postalCode} onChange={set("postalCode")} placeholder="75001" half />
        <Field label="Ville" value={form.city} onChange={set("city")} placeholder="Paris" half />
        <Field label="Pays" value={form.country} onChange={set("country")} placeholder="France" half />
      </Section>

      <Section title="Informations légales" description="Numéros d'identification.">
        <Field label="SIRET" value={form.siret} onChange={set("siret")} placeholder="123 456 789 00012" half />
        <Field label="N° TVA intracommunautaire" value={form.vatNumber} onChange={set("vatNumber")} placeholder="FR 12 345678901" half />
      </Section>

      <Section title="Paiement" description="Coordonnées bancaires et conditions par défaut.">
        <Field label="Banque" value={form.bankName} onChange={set("bankName")} placeholder="BNP Paribas" />
        <Field label="IBAN" value={form.iban} onChange={set("iban")} placeholder="FR76 3000 4009 6400 0007 6591 344" half />
        <Field label="BIC" value={form.bic} onChange={set("bic")} placeholder="BNPAFRPPXXX" half />
        <TextArea label="Conditions de paiement par défaut" value={form.paymentTerms} onChange={set("paymentTerms")} placeholder="Paiement à réception par virement bancaire." />
      </Section>

      <Section title="Préférences générales" description="Devise et mentions héritées.">
        <TextArea label="Mentions légales historiques" value={form.legalMentions} onChange={set("legalMentions")} placeholder="TVA non applicable, art. 293 B du CGI." help="Conservé pour les anciens documents. Les réglages PDF ci-dessous pilotent l'affichage." />
        <div className="flex-1 min-w-[200px]">
          <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>Devise par défaut</span>
          <select
            value={form.defaultCurrency || "EUR"}
            onChange={e => { set("defaultCurrency")(e.target.value); }}
            className="mt-1 w-full px-3 py-2.5 rounded-xl text-sm outline-none"
            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
          >
            <option value="EUR">EUR (€)</option>
            <option value="CHF">CHF (Fr.)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>
      </Section>

      <Section
        title="Documents & PDF"
        description="Options d'affichage pour les devis et factures générés."
        action={
          <Btn size="sm" onClick={saveDocumentSettings} disabled={!docDirty || docSaving || !onDocumentSettingsUpdate}>
            {docSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Enregistrer PDF
          </Btn>
        }
      >
        <MiniGroup title="Affichage général">
          <ToggleRow label="Afficher le titre du document" checked={docForm.showDocumentTitle} onChange={setDoc("showDocumentTitle")} />
          <ToggleRow label="Référence devis sur les factures" checked={docForm.showSourceQuoteRef} onChange={setDoc("showSourceQuoteRef")} help="Uniquement quand la facture provient d'un devis." />
          <TextArea label="Notes d'en-tête" value={docForm.headerNotes} onChange={setDoc("headerNotes")} placeholder="Message court au-dessus des lignes." rows={2} />
        </MiniGroup>

        <MiniGroup title="Mentions et textes">
          <ToggleRow label="Mention de TVA" checked={docForm.showVatMention} onChange={setDoc("showVatMention")} />
          <TextArea label="Texte mention TVA" value={docForm.vatMention} onChange={setDoc("vatMention")} placeholder="TVA non applicable, art. 293 B du CGI" rows={2} />
          <ToggleRow label="Bon pour accord (devis uniquement)" checked={docForm.showApprovalMention} onChange={setDoc("showApprovalMention")} />
          <TextArea label="Texte bon pour accord" value={docForm.approvalMention} onChange={setDoc("approvalMention")} placeholder="Bon pour accord" rows={2} />
          <ToggleRow label="Mention AGA" checked={docForm.showAgaMention} onChange={setDoc("showAgaMention")} />
          <TextArea label="Texte AGA" value={docForm.agaMention} onChange={setDoc("agaMention")} placeholder="Membre d'une association agréée..." rows={2} />
          <TextArea label="Conditions générales de vente" value={docForm.termsAndConditions} onChange={setDoc("termsAndConditions")} placeholder="Conditions applicables aux devis et factures." />
          <TextArea label="Mention médiateur" value={docForm.mediatorMention} onChange={setDoc("mediatorMention")} placeholder="Coordonnées du médiateur de la consommation." rows={2} />
          <TextArea label="Notes de pied de contenu" value={docForm.footerNotes} onChange={setDoc("footerNotes")} placeholder="Note complémentaire affichée en bas du contenu." rows={2} />
        </MiniGroup>

        <MiniGroup title="Coordonnées visibles">
          <div className="flex flex-wrap gap-2">
            <ToggleRowHalf label="Email" checked={docForm.showEmail} onChange={setDoc("showEmail")} />
            <ToggleRowHalf label="Téléphone" checked={docForm.showPhone} onChange={setDoc("showPhone")} />
            <ToggleRowHalf label="Adresse" checked={docForm.showAddress} onChange={setDoc("showAddress")} />
            <ToggleRowHalf label="SIRET" checked={docForm.showSiret} onChange={setDoc("showSiret")} />
            <ToggleRowHalf label="TVA intracommunautaire" checked={docForm.showVatNumber} onChange={setDoc("showVatNumber")} />
            <ToggleRowHalf label="IBAN autorisé" checked={docForm.showIban} onChange={setDoc("showIban")} />
            <ToggleRowHalf label="BIC autorisé" checked={docForm.showBic} onChange={setDoc("showBic")} />
          </div>
        </MiniGroup>

        <MiniGroup title="Coordonnées bancaires par document">
          <div className="flex flex-wrap gap-2">
            <ToggleRowHalf label="IBAN sur les devis" checked={docForm.showIbanOnQuotes} onChange={setDoc("showIbanOnQuotes")} />
            <ToggleRowHalf label="IBAN sur les factures" checked={docForm.showIbanOnInvoices} onChange={setDoc("showIbanOnInvoices")} />
            <ToggleRowHalf label="BIC sur les devis" checked={docForm.showBicOnQuotes} onChange={setDoc("showBicOnQuotes")} />
            <ToggleRowHalf label="BIC sur les factures" checked={docForm.showBicOnInvoices} onChange={setDoc("showBicOnInvoices")} />
          </div>
        </MiniGroup>

        <MiniGroup title="Pied de page">
          <ToggleRow label="Pied de page OtaBill" checked={docForm.showFooter} onChange={setDoc("showFooter")} help="Désactivé, aucun branding n'est ajouté au PDF." />
          <TextArea label="Texte du pied de page" value={docForm.footerText} onChange={setDoc("footerText")} placeholder="Document généré avec OtaBill" rows={2} />
        </MiniGroup>
      </Section>
    </div>
  );
}
