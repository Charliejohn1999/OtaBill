import React, { useState, useEffect } from "react";
import { Save, Loader2, Palette, ArrowRight, LogOut } from "lucide-react";
import { Btn, Card, Switch } from "../components/primitives";
import { api } from "../utils/api";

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

export function Settings({ user, onUserUpdate, onLogout, toast, go }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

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
        autoRemind: Boolean(user.autoRemind),
        remindAfterDays: user.remindAfterDays || 7,
      });
      setDirty(false);
    }
  }, [user]);

  const set = (key) => (val) => {
    setForm(prev => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      delete payload.email;
      payload.autoRemind = Boolean(form.autoRemind);
      payload.remindAfterDays = Math.min(90, Math.max(1, parseInt(form.remindAfterDays, 10) || 7));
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

        <Section
          title="Relances automatiques"
          description="OtaBill relance par email les factures en retard, jusqu'à trois fois."
        >
          <div className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
            <div>
              <div className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Activer les relances automatiques</div>
              <div className="text-[11px]" style={{ color: "var(--faint)" }}>
                {user?.emailFeaturesEnabled
                  ? "Le client reçoit un email avec le lien de la facture."
                  : "Nécessite un serveur d'email configuré (SMTP) sur l'instance."}
              </div>
            </div>
            <Switch
              checked={Boolean(form.autoRemind)}
              onChange={user?.emailFeaturesEnabled ? set("autoRemind") : () => {}}
            />
          </div>
          <Field
            label="Délai entre deux relances (jours)"
            value={String(form.remindAfterDays ?? 7)}
            onChange={set("remindAfterDays")}
            placeholder="7"
            type="number"
            half
          />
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

      <Card>
        <div className="flex items-center gap-3">
          <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
            <Palette size={18} />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Apparence des documents PDF</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>Thème, couleurs, décorations, sections — avec preview PDF en temps réel.</p>
          </div>
          {go && (
            <button
              onClick={() => go("apparence")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}
            >
              Personnaliser <ArrowRight size={14} />
            </button>
          )}
        </div>
      </Card>

      {onLogout && (
        <Card>
          <div className="flex items-center gap-3">
            <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}>
              <LogOut size={18} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Déconnexion</h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--faint)" }}>Mettre fin à votre session sur cet appareil.</p>
            </div>
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}
            >
              Se déconnecter
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
