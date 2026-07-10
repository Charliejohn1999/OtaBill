import React, { useState, useEffect } from "react";
import { Save, Loader2, Palette, ArrowRight, LogOut } from "lucide-react";
import { Btn, Card, Switch } from "../components/primitives";
import { api } from "../utils/api";

const REQUIRED_PROFILE_LABELS = {
  name: "Nom complet",
  initials: "Initiales",
  company: "Nom de l'entreprise",
  email: "Email",
  address: "Adresse",
  postalCode: "Code postal",
  city: "Ville",
  country: "Pays",
  siret: "Numéro d'identification",
  defaultCurrency: "Devise par défaut",
};

const REQUIRED_PROFILE_FIELDS = Object.keys(REQUIRED_PROFILE_LABELS);

function validateProfileForm(form) {
  const errors = {};
  REQUIRED_PROFILE_FIELDS.forEach((key) => {
    if (!String(form[key] || "").trim()) {
      errors[key] = `${REQUIRED_PROFILE_LABELS[key]} est obligatoire.`;
    }
  });
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email).trim())) {
    errors.email = "Adresse e-mail invalide.";
  }
  if (form.siret && String(form.siret).trim().length < 3) {
    errors.siret = "Le numéro d'identification est trop court.";
  }
  return errors;
}

function Field({ label, value, onChange, placeholder, type = "text", half, disabled, required, error, help }) {
  return (
    <label className={half ? "flex-1 min-w-[200px]" : "w-full"} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
        {label}{required && <span aria-hidden="true" style={{ color: "var(--red)", marginLeft: 3 }}>*</span>}
      </span>
      <input
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="px-3 py-2.5 rounded-xl text-sm outline-none"
        aria-invalid={Boolean(error)}
        style={{ background: "var(--surface2)", border: `1px solid ${error ? "var(--red)" : "var(--border)"}`, color: disabled ? "var(--faint)" : "var(--text)", opacity: disabled ? 0.6 : 1 }}
      />
      {help && <span className="text-[11px]" style={{ color: "var(--faint)" }}>{help}</span>}
      {error && <span className="text-[11px] font-medium" style={{ color: "var(--red)" }}>{error}</span>}
    </label>
  );
}

function TextArea({ label, value, onChange, placeholder, rows = 3, help, error }) {
  return (
    <label className="w-full" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>{label}</span>
      <textarea
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
        aria-invalid={Boolean(error)}
        style={{ background: "var(--surface2)", border: `1px solid ${error ? "var(--red)" : "var(--border)"}`, color: "var(--text)" }}
      />
      {help && <span className="text-[11px]" style={{ color: "var(--faint)" }}>{help}</span>}
      {error && <span className="text-[11px] font-medium" style={{ color: "var(--red)" }}>{error}</span>}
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
  const [fieldErrors, setFieldErrors] = useState({});
  const [reminderSummary, setReminderSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.factures.remindersSummary().then((s) => { if (!cancelled) setReminderSummary(s); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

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
        qrIban: user.qrIban || "",
        bic: user.bic || "",
        paymentTerms: user.paymentTerms || "",
        legalMentions: user.legalMentions || "",
        emailSenderName: user.emailSenderName || "",
        emailReplyTo: user.emailReplyTo || "",
        remindersEnabled: user.remindersEnabled ?? false,
        defaultCurrency: user.defaultCurrency || "EUR",
        countryCode: user.countryCode || "CH",
        vatRegime: user.vatRegime || "FRANCHISE",
      });
      setFieldErrors(validateProfileForm({
        name: user.name || "",
        initials: user.initials || "",
        company: user.company || "",
        email: user.email || "",
        address: user.address || "",
        postalCode: user.postalCode || "",
        city: user.city || "",
        country: user.country || "",
        siret: user.siret || "",
        defaultCurrency: user.defaultCurrency || "EUR",
      }));
      setDirty(false);
    }
  }, [user]);

  const set = (key) => (val) => {
    setForm(prev => ({ ...prev, [key]: val }));
    setFieldErrors(prev => ({ ...prev, [key]: "" }));
    setDirty(true);
  };

  const save = async () => {
    const errors = validateProfileForm(form);
    const replyTo = String(form.emailReplyTo || "").trim();
    if (replyTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) {
      errors.emailReplyTo = "Adresse de réponse invalide.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast("Complétez les champs obligatoires.");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form };
      delete payload.email;
      const updated = await api.auth.updateProfile(payload);
      onUserUpdate(updated);
      setDirty(false);
      toast("Paramètres enregistrés");
    } catch (err) {
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      toast("Erreur : " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const hasMissingRequiredProfile = Object.values(fieldErrors).some(Boolean);

  // Preview de l'identité d'envoi : mêmes règles de repli que le backend.
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const resolvedSenderName = (form.emailSenderName || form.company || form.name || "OtaBill").trim();
  const commercialAddress = user?.commercialEmailAddress || "documents@mail.otabill.com";
  const replyToRaw = (form.emailReplyTo || "").trim();
  const replyToInvalid = Boolean(replyToRaw) && !EMAIL_RE.test(replyToRaw);
  const resolvedReplyTo = (!replyToInvalid && replyToRaw) || form.email || "";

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

      {hasMissingRequiredProfile && (
        <div className="rounded-2xl px-4 py-3 text-sm" style={{ background: "var(--amber-soft)", color: "var(--amber)", border: "1px solid var(--amber)" }}>
          Complétez les informations obligatoires de votre entreprise pour obtenir des devis et factures professionnels.
        </div>
      )}

      <div className="grid xl:grid-cols-2 gap-5">
        <Section title="Identité" description="Nom et entreprise affichés sur vos documents.">
          <Field label="Nom complet" value={form.name} onChange={set("name")} placeholder="Votre nom" half required error={fieldErrors.name} />
          <Field label="Initiales" value={form.initials} onChange={set("initials")} placeholder="Initiales" half required error={fieldErrors.initials} />
          <Field label="Nom de l'entreprise" value={form.company} onChange={set("company")} placeholder="Nom de votre entreprise" required error={fieldErrors.company} />
        </Section>

        <Section title="Coordonnées" description="Adresse et contact.">
          <Field label="Email" value={form.email} onChange={() => {}} placeholder="Adresse e-mail professionnelle" half disabled required error={fieldErrors.email} />
          <Field label="Téléphone" value={form.phone} onChange={set("phone")} placeholder="Téléphone professionnel" half />
          <Field label="Adresse" value={form.address} onChange={set("address")} placeholder="Adresse de l'entreprise" required error={fieldErrors.address} />
          <Field label="Code postal" value={form.postalCode} onChange={set("postalCode")} placeholder="Code postal" half required error={fieldErrors.postalCode} />
          <Field label="Ville" value={form.city} onChange={set("city")} placeholder="Ville" half required error={fieldErrors.city} />
          <Field label="Pays" value={form.country} onChange={set("country")} placeholder="Pays" half required error={fieldErrors.country} />
        </Section>

        <Section title="Identité d'envoi des emails" description="Ce que vos clients voient quand ils reçoivent un devis ou une facture.">
          <Field
            label="Nom affiché comme expéditeur"
            value={form.emailSenderName}
            onChange={set("emailSenderName")}
            placeholder={form.company || form.name || "Votre entreprise"}
            help="Vos clients verront ce nom lorsqu'ils recevront vos devis et factures."
          />
          <Field
            label="Adresse de réponse"
            value={form.emailReplyTo}
            onChange={set("emailReplyTo")}
            placeholder={form.email || "contact@votre-entreprise.com"}
            type="email"
            error={replyToInvalid ? "Adresse de réponse invalide." : fieldErrors.emailReplyTo}
            help="Lorsqu'un client répond à un email, son message sera envoyé à cette adresse."
          />
          <div className="w-full rounded-xl p-4" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Vos clients verront</div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{resolvedSenderName}</span>
              <span className="text-xs" style={{ color: "var(--faint)" }}>{commercialAddress}</span>
            </div>
            <div className="text-xs mt-1.5" style={{ color: "var(--muted)" }}>
              Répondre à : <span style={{ color: "var(--text)" }}>{resolvedReplyTo || "—"}</span>
            </div>
          </div>
        </Section>

        <Section title="Relances automatiques" description="Rappels de paiement envoyés automatiquement pour vos factures impayées.">
          <div className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
            <div>
              <div className="text-sm font-medium" style={{ color: "var(--text)" }}>Activer les relances</div>
              <div className="text-[11px]" style={{ color: "var(--faint)" }}>Paliers : 3, 7 et 14 jours après l'échéance. Ton adapté à chaque palier.</div>
            </div>
            <Switch checked={!!form.remindersEnabled} onChange={set("remindersEnabled")} />
          </div>
          {reminderSummary && (
            <div className="w-full grid grid-cols-3 gap-2">
              {[
                { label: "À relancer", value: reminderSummary.toRemind, color: "var(--amber)" },
                { label: "Envoyées", value: reminderSummary.sent, color: "var(--green)" },
                { label: "Erreurs", value: reminderSummary.failed, color: reminderSummary.failed > 0 ? "var(--red)" : "var(--muted)" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl px-3 py-2.5 text-center" style={{ background: "var(--surface2)" }}>
                  <div className="text-lg font-bold" style={{ color: stat.color }}>{stat.value}</div>
                  <div className="text-[11px]" style={{ color: "var(--faint)" }}>{stat.label}</div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Informations légales" description="Numéros d'identification.">


          <Field label="Numéro d'identification" value={form.siret} onChange={set("siret")} placeholder="Numéro d'identification" half required error={fieldErrors.siret} help="SIRET, IDE ou identifiant équivalent selon le pays." />
          <Field label="N° TVA intracommunautaire" value={form.vatNumber} onChange={set("vatNumber")} placeholder="Numéro de TVA si applicable" half />
        </Section>

        <Section title="Facturation & TVA" description="Pays et régime de TVA appliqués à vos documents.">
          <div className="flex-1 min-w-[200px]">
            <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>Pays de facturation</span>
            <select value={form.countryCode || "CH"} onChange={e => set("countryCode")(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
              <option value="CH">Suisse (QR-facture, TVA CH)</option>
              <option value="FR">France (TVA CGI)</option>
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>Régime de TVA</span>
            <select value={form.vatRegime || "FRANCHISE"} onChange={e => set("vatRegime")(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
              <option value="FRANCHISE">Non assujetti (franchise / exonéré)</option>
              <option value="ASSUJETTI">Assujetti à la TVA</option>
            </select>
            <p className="text-[11px] mt-1" style={{ color: "var(--faint)" }}>
              {form.vatRegime === "ASSUJETTI"
                ? "Un taux de TVA est demandé sur chaque ligne. Renseignez votre numéro de TVA ci-dessus."
                : "Vos documents ne portent pas de TVA. Nous vous préviendrons si vous approchez du seuil."}
            </p>
          </div>
        </Section>

        <Section title="Paiement" description="Coordonnées bancaires et conditions par défaut.">
          <Field label="Banque" value={form.bankName} onChange={set("bankName")} placeholder="Nom de la banque" />
          <Field label="IBAN" value={form.iban} onChange={set("iban")} placeholder="IBAN professionnel" half />
          <Field label="QR-IBAN (Suisse)" value={form.qrIban} onChange={set("qrIban")} placeholder="CHxx 3xxx … (références QRR)" half />
          <Field label="BIC" value={form.bic} onChange={set("bic")} placeholder="BIC" half />
          <TextArea label="Conditions de paiement par défaut" value={form.paymentTerms} onChange={set("paymentTerms")} placeholder="Exemple : 30 jours" help="Indiquez ici les modalités affichées sur vos documents." />
        </Section>
      </div>

      <Section title="Préférences générales" description="Devise et mentions héritées.">
        <TextArea label="Mentions légales historiques" value={form.legalMentions} onChange={set("legalMentions")} placeholder="Mention légale à afficher" help="Conservé pour les anciens documents. La section PDF & Documents pilote l'affichage moderne." />
        <div className="flex-1 min-w-[200px]">
          <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Devise par défaut<span aria-hidden="true" style={{ color: "var(--red)", marginLeft: 3 }}>*</span>
          </span>
          <select
            value={form.defaultCurrency || "EUR"}
            onChange={e => { set("defaultCurrency")(e.target.value); }}
            className="mt-1 w-full px-3 py-2.5 rounded-xl text-sm outline-none"
            aria-invalid={Boolean(fieldErrors.defaultCurrency)}
            style={{ background: "var(--surface2)", border: `1px solid ${fieldErrors.defaultCurrency ? "var(--red)" : "var(--border)"}`, color: "var(--text)" }}
          >
            <option value="EUR">EUR (€)</option>
            <option value="CHF">CHF (Fr.)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
          </select>
          {fieldErrors.defaultCurrency && <span className="text-[11px] font-medium" style={{ color: "var(--red)" }}>{fieldErrors.defaultCurrency}</span>}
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
