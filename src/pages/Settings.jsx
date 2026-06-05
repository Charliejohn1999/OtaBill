import React, { useState, useEffect } from "react";
import { Save, Loader2 } from "lucide-react";
import { Btn, Card } from "../components/primitives";
import { api } from "../utils/api";
import { normalizeDocumentSettings } from "../utils/documentSettings";

function Field({ label, value, onChange, placeholder, type = "text", half }) {
  return (
    <label className={half ? "flex-1 min-w-[200px]" : "w-full"} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>{label}</span>
      <input
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="px-3 py-2 rounded-lg text-sm outline-none"
        style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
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
        className="px-3 py-2 rounded-lg text-sm outline-none resize-none"
        style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
      />
      {help && <span className="text-[11px]" style={{ color: "var(--muted)" }}>{help}</span>}
    </label>
  );
}

function Section({ title, children }) {
  return (
    <Card>
      <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>{title}</h3>
      <div className="flex flex-wrap gap-3">{children}</div>
    </Card>
  );
}

function Toggle({ label, checked, onChange, help, half }) {
  return (
    <div className={half ? "flex-1 min-w-[220px]" : "w-full"}>
      <button
        type="button"
        aria-pressed={checked}
        onClick={() => onChange(!checked)}
        className="w-full px-3 py-2 rounded-lg text-left transition"
        style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">{label}</span>
          <span
            className="relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition"
            style={{ background: checked ? "var(--primary)" : "var(--border)" }}
          >
            <span
              className="inline-block h-5 w-5 rounded-full bg-white shadow transition"
              style={{ transform: checked ? "translateX(21px)" : "translateX(2px)" }}
            />
          </span>
        </span>
      </button>
      {help && <p className="text-[11px] mt-1 px-1" style={{ color: "var(--muted)" }}>{help}</p>}
    </div>
  );
}

function MiniGroup({ title, children }) {
  return (
    <div className="w-full pt-2">
      <h4 className="text-xs font-semibold mb-2" style={{ color: "var(--muted)" }}>{title}</h4>
      <div className="flex flex-wrap gap-3">{children}</div>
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
          <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Paramètres société</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
            Ces informations servent à préparer vos devis, factures et PDF.
          </p>
        </div>
        <Btn onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          Enregistrer
        </Btn>
      </div>

      <Section title="Identité">
        <Field label="Nom complet" value={form.name} onChange={set("name")} placeholder="Jean Dupont" half />
        <Field label="Initiales" value={form.initials} onChange={set("initials")} placeholder="JD" half />
        <Field label="Nom de l'entreprise" value={form.company} onChange={set("company")} placeholder="Ma Société" />
      </Section>

      <Section title="Coordonnées">
        <Field label="Email" value={form.email} onChange={() => {}} placeholder="email@exemple.fr" half />
        <Field label="Téléphone" value={form.phone} onChange={set("phone")} placeholder="06 12 34 56 78" half />
        <Field label="Adresse" value={form.address} onChange={set("address")} placeholder="42 rue de la Paix" />
        <Field label="Code postal" value={form.postalCode} onChange={set("postalCode")} placeholder="75001" half />
        <Field label="Ville" value={form.city} onChange={set("city")} placeholder="Paris" half />
        <Field label="Pays" value={form.country} onChange={set("country")} placeholder="France" half />
      </Section>

      <Section title="Informations légales">
        <Field label="SIRET" value={form.siret} onChange={set("siret")} placeholder="123 456 789 00012" half />
        <Field label="N° TVA intracommunautaire" value={form.vatNumber} onChange={set("vatNumber")} placeholder="FR 12 345678901" half />
      </Section>

      <Section title="Paiement">
        <Field label="Banque" value={form.bankName} onChange={set("bankName")} placeholder="BNP Paribas" />
        <Field label="IBAN" value={form.iban} onChange={set("iban")} placeholder="FR76 3000 4009 6400 0007 6591 344" half />
        <Field label="BIC" value={form.bic} onChange={set("bic")} placeholder="BNPAFRPPXXX" half />
        <TextArea label="Conditions de paiement par défaut" value={form.paymentTerms} onChange={set("paymentTerms")} placeholder="Paiement à réception par virement bancaire." />
      </Section>

      <Section title="Préférences générales">
        <TextArea label="Mentions légales historiques" value={form.legalMentions} onChange={set("legalMentions")} placeholder="TVA non applicable, art. 293 B du CGI." help="Conservé pour les anciens documents. Les nouveaux réglages PDF ci-dessous pilotent l'affichage." />
        <div className="flex-1 min-w-[200px]">
          <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>Devise par défaut</span>
          <select
            value={form.defaultCurrency || "EUR"}
            onChange={e => { set("defaultCurrency")(e.target.value); }}
            className="mt-1 w-full px-3 py-2 rounded-lg text-sm outline-none"
            style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
          >
            <option value="EUR">EUR (€)</option>
            <option value="CHF">CHF (Fr.)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>
      </Section>

      <Section title="Documents & PDF">
        <MiniGroup title="Affichage du document">
          <Toggle label="Afficher le titre" checked={docForm.showDocumentTitle} onChange={setDoc("showDocumentTitle")} half />
          <Toggle label="Afficher la référence devis sur les factures" checked={docForm.showSourceQuoteRef} onChange={setDoc("showSourceQuoteRef")} help="Uniquement quand la facture vient d'un devis." half />
          <TextArea label="Notes d'entête" value={docForm.headerNotes} onChange={setDoc("headerNotes")} placeholder="Message court à afficher au-dessus des lignes." rows={2} />
        </MiniGroup>

        <MiniGroup title="Mentions et textes">
          <Toggle label="Afficher la mention de TVA" checked={docForm.showVatMention} onChange={setDoc("showVatMention")} half />
          <TextArea label="Mention de TVA" value={docForm.vatMention} onChange={setDoc("vatMention")} placeholder="TVA non applicable, art. 293 B du CGI" rows={2} />
          <Toggle label="Afficher Bon pour accord sur les devis" checked={docForm.showApprovalMention} onChange={setDoc("showApprovalMention")} help="Jamais affiché sur les factures." half />
          <TextArea label="Texte Bon pour accord" value={docForm.approvalMention} onChange={setDoc("approvalMention")} placeholder="Bon pour accord" rows={2} />
          <Toggle label="Afficher la mention AGA" checked={docForm.showAgaMention} onChange={setDoc("showAgaMention")} half />
          <TextArea label="Mention AGA" value={docForm.agaMention} onChange={setDoc("agaMention")} placeholder="Membre d'une association agréée..." rows={2} />
          <TextArea label="Conditions générales de vente" value={docForm.termsAndConditions} onChange={setDoc("termsAndConditions")} placeholder="Conditions applicables aux devis et factures." />
          <TextArea label="Mention médiateur" value={docForm.mediatorMention} onChange={setDoc("mediatorMention")} placeholder="Coordonnées du médiateur de la consommation." rows={2} />
          <TextArea label="Notes de pied de page" value={docForm.footerNotes} onChange={setDoc("footerNotes")} placeholder="Note complémentaire affichée en bas du contenu." rows={2} />
        </MiniGroup>

        <MiniGroup title="Coordonnées visibles">
          <Toggle label="Email" checked={docForm.showEmail} onChange={setDoc("showEmail")} half />
          <Toggle label="Téléphone" checked={docForm.showPhone} onChange={setDoc("showPhone")} half />
          <Toggle label="Adresse" checked={docForm.showAddress} onChange={setDoc("showAddress")} half />
          <Toggle label="SIRET" checked={docForm.showSiret} onChange={setDoc("showSiret")} half />
          <Toggle label="TVA intracommunautaire" checked={docForm.showVatNumber} onChange={setDoc("showVatNumber")} half />
          <Toggle label="IBAN autorisé" checked={docForm.showIban} onChange={setDoc("showIban")} half />
          <Toggle label="BIC autorisé" checked={docForm.showBic} onChange={setDoc("showBic")} half />
        </MiniGroup>

        <MiniGroup title="Coordonnées bancaires par document">
          <Toggle label="IBAN sur les devis" checked={docForm.showIbanOnQuotes} onChange={setDoc("showIbanOnQuotes")} half />
          <Toggle label="IBAN sur les factures" checked={docForm.showIbanOnInvoices} onChange={setDoc("showIbanOnInvoices")} half />
          <Toggle label="BIC sur les devis" checked={docForm.showBicOnQuotes} onChange={setDoc("showBicOnQuotes")} half />
          <Toggle label="BIC sur les factures" checked={docForm.showBicOnInvoices} onChange={setDoc("showBicOnInvoices")} half />
        </MiniGroup>

        <MiniGroup title="Pied de page">
          <Toggle label="Afficher le pied de page OtaBill" checked={docForm.showFooter} onChange={setDoc("showFooter")} help="Désactivé, aucun branding n'est ajouté au PDF." half />
          <TextArea label="Texte du pied de page" value={docForm.footerText} onChange={setDoc("footerText")} placeholder="Document généré avec OtaBill" rows={2} />
        </MiniGroup>

        <div className="w-full flex justify-end pt-2">
          <Btn onClick={saveDocumentSettings} disabled={!docDirty || docSaving || !onDocumentSettingsUpdate}>
            {docSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Enregistrer les réglages PDF
          </Btn>
        </div>
      </Section>
    </div>
  );
}
