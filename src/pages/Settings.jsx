import React, { useState, useEffect } from "react";
import { Save, Loader2 } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { PdfDocumentsSection } from "../components/PdfDocumentsSection";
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

function Section({ title, description, children }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{title}</h3>
          {description && <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>{description}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </Card>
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

  const setDoc = (key, val) => {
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
    <div className="max-w-6xl mx-auto p-6 pb-24 flex flex-col gap-5" style={{ animation: "slideUp .25s ease" }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text)", fontFamily: "var(--display)" }}>Paramètres</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>
            Profil, coordonnées et design de vos documents.
          </p>
        </div>
        <Btn onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          Enregistrer
        </Btn>
      </div>

      <div className="grid xl:grid-cols-2 gap-5">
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
      </div>

      <Section title="Préférences générales" description="Devise et mentions héritées.">
        <TextArea label="Mentions légales historiques" value={form.legalMentions} onChange={set("legalMentions")} placeholder="TVA non applicable, art. 293 B du CGI." help="Conservé pour les anciens documents. La section PDF & Documents pilote l'affichage moderne." />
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

      <PdfDocumentsSection
        settings={docForm}
        setDoc={setDoc}
        onSave={saveDocumentSettings}
        dirty={docDirty}
        saving={docSaving || !onDocumentSettingsUpdate}
        user={user}
      />
    </div>
  );
}
