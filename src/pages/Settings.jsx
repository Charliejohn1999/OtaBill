import React, { useState, useEffect } from "react";
import { Save, Loader2, Palette, ArrowRight, LogOut, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Btn, Card, Switch } from "../components/primitives";
import { api } from "../utils/api";
import { TEXT_LIMITS } from "../utils/fieldLimits";
import { accountCurrency } from "../utils/currency";
import { cleanLegalMention } from "../utils/legalMention";
import { ConnectedApps } from "../components/ConnectedApps";
import { profileFormatErrors, missingProfileFields, PROFILE_FIELD_LABELS } from "../utils/profileSettings";

const fieldId = (key) => `settings-${key}`;

// Longueur maximale de chaque champ du profil (mêmes bornes que le serveur).
const FIELD_MAX_LENGTH = {
  name: TEXT_LIMITS.name,
  initials: 4,
  company: TEXT_LIMITS.name,
  phone: TEXT_LIMITS.phone,
  address: TEXT_LIMITS.addressLine,
  postalCode: TEXT_LIMITS.postalCode,
  city: TEXT_LIMITS.city,
  country: TEXT_LIMITS.country,
  siret: TEXT_LIMITS.identifier,
  vatNumber: TEXT_LIMITS.identifier,
  bankName: TEXT_LIMITS.bankName,
  iban: TEXT_LIMITS.iban,
  qrIban: TEXT_LIMITS.iban,
  bic: TEXT_LIMITS.bic,
  paymentTerms: TEXT_LIMITS.paymentTerms,
  legalMentions: TEXT_LIMITS.legalMentions,
  emailSenderName: 200,
  emailReplyTo: 320,
};

function focusField(key) {
  const el = typeof document !== "undefined" && document.getElementById(fieldId(key));
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.focus({ preventScroll: true });
}

function FieldShell({ label, required, half, help, error, hint, children }) {
  return (
    <label className={half ? "flex-1 min-w-[130px]" : "w-full"} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
        {label}{required && <span aria-hidden="true" style={{ color: "var(--warning-fg)", marginLeft: 3 }}>*</span>}
      </span>
      {children}
      {error
        ? <span className="text-[11px] font-medium" style={{ color: "var(--danger)" }}>{error}</span>
        : hint
          ? <span className="text-[11px] font-medium" style={{ color: "var(--warning-fg)" }}>{hint}</span>
          : help && <span className="text-[11px]" style={{ color: "var(--text-subtle)" }}>{help}</span>}
    </label>
  );
}

const controlStyle = (error, hint, disabled) => ({
  background: "var(--surface2)",
  border: `1px solid ${error ? "var(--danger)" : hint ? "var(--warning)" : "var(--border)"}`,
  color: disabled ? "var(--text-subtle)" : "var(--text)",
  opacity: disabled ? 0.6 : 1,
});

function Field({ name, label, value, onChange, placeholder, type = "text", half, disabled, required, error, hint, help }) {
  return (
    <FieldShell label={label} required={required} half={half} help={help} error={error} hint={hint}>
      <input
        id={fieldId(name)}
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={FIELD_MAX_LENGTH[name]}
        className="px-3 py-2 rounded-xl text-sm outline-none"
        aria-invalid={Boolean(error)}
        style={controlStyle(error, hint, disabled)}
      />
    </FieldShell>
  );
}

function SelectField({ name, label, value, onChange, options, half, required, help }) {
  return (
    <FieldShell label={label} required={required} half={half} help={help}>
      <select
        id={fieldId(name)}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="px-3 py-2 rounded-xl text-sm outline-none"
        style={controlStyle()}
      >
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </FieldShell>
  );
}

function TextArea({ name, label, value, onChange, placeholder, rows = 3, help }) {
  return (
    <FieldShell label={label} help={help}>
      <textarea
        id={fieldId(name)}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={FIELD_MAX_LENGTH[name]}
        className="px-3 py-2 rounded-xl text-sm outline-none resize-none"
        style={controlStyle()}
      />
    </FieldShell>
  );
}

function Section({ title, description, children }) {
  return (
    <Card>
      <div className="mb-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>{title}</h3>
        {description && <p className="text-xs mt-0.5" style={{ color: "var(--text-subtle)" }}>{description}</p>}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </Card>
  );
}

function Column({ title, children }) {
  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wide px-1" style={{ color: "var(--text-subtle)" }}>{title}</div>
      {children}
    </div>
  );
}

function ProfileStatus({ missing }) {
  if (missing.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-2xl px-4 py-3 text-sm" style={{ background: "var(--success-subtle)", color: "var(--success-fg)" }}>
        <CheckCircle2 size={16} />
        Profil complet : vos devis et factures peuvent être émis.
      </div>
    );
  }
  return (
    <div className="rounded-2xl px-4 py-3" style={{ background: "var(--warning-subtle)", border: "1px solid var(--warning)" }}>
      <div className="flex items-start gap-2 text-sm" style={{ color: "var(--warning-fg)" }}>
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="font-semibold">
            {missing.length === 1 ? "1 information à compléter" : `${missing.length} informations à compléter`} pour émettre vos factures
          </div>
          <div className="text-xs mt-0.5">Vous pouvez enregistrer vos réglages dès maintenant et compléter le reste plus tard.</div>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {missing.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => focusField(key)}
                className="px-2.5 py-1 rounded-full text-xs font-medium"
                style={{ background: "var(--surface)", color: "var(--warning-fg)", border: "1px solid var(--warning)" }}
              >
                {PROFILE_FIELD_LABELS[key]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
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
        legalMentions: cleanLegalMention(user.legalMentions),
        emailSenderName: user.emailSenderName || "",
        emailReplyTo: user.emailReplyTo || "",
        remindersEnabled: user.remindersEnabled ?? false,
        defaultCurrency: accountCurrency(user),
        countryCode: user.countryCode || "CH",
        vatRegime: user.vatRegime || "FRANCHISE",
      });
      setFieldErrors({});
      setDirty(false);
    }
  }, [user]);

  const set = (key) => (val) => {
    setForm(prev => ({ ...prev, [key]: val }));
    setFieldErrors(prev => ({ ...prev, [key]: "" }));
    setDirty(true);
  };

  const missing = missingProfileFields(form);
  const hint = (key) => (missing.includes(key) ? "À compléter" : "");

  const save = async () => {
    // Seules les valeurs mal formées bloquent l'enregistrement ; les champs
    // vides sont signalés mais n'empêchent pas d'enregistrer le reste.
    const errors = profileFormatErrors(form);
    setFieldErrors(errors);
    const invalid = Object.keys(errors);
    if (invalid.length > 0) {
      toast(`Erreur : impossible d'enregistrer, vérifiez ${invalid.map((k) => `« ${PROFILE_FIELD_LABELS[k]} »`).join(", ")}.`);
      focusField(invalid[0]);
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form };
      delete payload.email;
      const updated = await api.auth.updateProfile(payload);
      onUserUpdate(updated);
      setDirty(false);
      toast(missing.length === 0
        ? "Paramètres enregistrés"
        : `Paramètres enregistrés. ${missing.length === 1 ? "Il reste 1 information" : `Il reste ${missing.length} informations`} à compléter pour émettre vos factures.`);
    } catch (err) {
      if (err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
        const first = Object.keys(err.fieldErrors)[0];
        if (first) focusField(first);
      }
      toast("Erreur : " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Preview de l'identité d'envoi : mêmes règles de repli que le backend.
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const resolvedSenderName = (form.emailSenderName || form.company || form.name || "OtaBill").trim();
  const commercialAddress = user?.commercialEmailAddress || "documents@mail.otabill.com";
  const replyToRaw = (form.emailReplyTo || "").trim();
  const replyToInvalid = Boolean(replyToRaw) && !EMAIL_RE.test(replyToRaw);
  const resolvedReplyTo = (!replyToInvalid && replyToRaw) || form.email || "";

  return (
    <div className="max-w-[1400px] mx-auto px-6 pb-24 flex flex-col gap-5" style={{ animation: "slideUp .25s ease" }}>
      <div className="sticky top-0 z-10 -mx-6 px-6 py-4 flex items-center justify-between gap-3"
        style={{ background: "var(--bg-app)", borderBottom: "1px solid var(--border)" }}>
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text-strong)", fontFamily: "var(--display)" }}>Paramètres</h2>
          <p className="text-xs mt-0.5" style={{ color: dirty ? "var(--warning-fg)" : "var(--text-subtle)" }}>
            {dirty ? "Modifications non enregistrées" : "Profil, coordonnées et préférences de vos documents."}
          </p>
        </div>
        <Btn onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          Enregistrer
        </Btn>
      </div>

      <ProfileStatus missing={missing} />

      <div className="grid gap-5 xl:grid-cols-3 items-start">
        <Column title="Entreprise">
          <Section title="Identité" description="Nom et entreprise affichés sur vos documents.">
            <Field name="name" label="Nom complet" value={form.name} onChange={set("name")} placeholder="Votre nom" half required error={fieldErrors.name} />
            <Field name="initials" label="Initiales" value={form.initials} onChange={set("initials")} placeholder="Initiales" half required error={fieldErrors.initials} help="1 à 4 caractères." />
            <Field name="company" label="Nom de l'entreprise" value={form.company} onChange={set("company")} placeholder="Nom de votre entreprise" required hint={hint("company")} />
          </Section>

          <Section title="Coordonnées" description="Adresse et contact.">
            <Field name="email" label="Email" value={form.email} onChange={() => {}} placeholder="Adresse e-mail professionnelle" disabled required error={fieldErrors.email} />
            <Field name="phone" label="Téléphone" value={form.phone} onChange={set("phone")} placeholder="Téléphone professionnel" />
            <Field name="address" label="Adresse" value={form.address} onChange={set("address")} placeholder="Adresse de l'entreprise" required hint={hint("address")} />
            <Field name="postalCode" label="Code postal" value={form.postalCode} onChange={set("postalCode")} placeholder="Code postal" half required hint={hint("postalCode")} />
            <Field name="city" label="Ville" value={form.city} onChange={set("city")} placeholder="Ville" half required hint={hint("city")} />
            <Field name="country" label="Pays" value={form.country} onChange={set("country")} placeholder="Pays" required hint={hint("country")} />
          </Section>

          <Section title="Informations légales" description="Numéros d'identification.">
            <Field name="siret" label="Numéro d'identification" value={form.siret} onChange={set("siret")} placeholder="Numéro d'identification" required error={fieldErrors.siret} hint={hint("siret")} help="SIRET, IDE ou identifiant équivalent selon le pays." />
            <Field name="vatNumber" label="N° TVA intracommunautaire" value={form.vatNumber} onChange={set("vatNumber")} placeholder="Numéro de TVA si applicable" />
          </Section>
        </Column>

        <Column title="Facturation">
          <Section title="Facturation et TVA" description="Pays et régime de TVA appliqués à vos documents.">
            <SelectField name="countryCode" label="Pays de facturation" value={form.countryCode || "CH"} onChange={set("countryCode")}
              options={[["CH", "Suisse (QR-facture, TVA CH)"], ["FR", "France (TVA CGI)"]]} />
            <SelectField name="vatRegime" label="Régime de TVA" value={form.vatRegime || "FRANCHISE"} onChange={set("vatRegime")}
              options={[["FRANCHISE", "Non assujetti (franchise / exonéré)"], ["ASSUJETTI", "Assujetti à la TVA"]]}
              help={form.vatRegime === "ASSUJETTI"
                ? "Un taux de TVA est demandé sur chaque ligne. Renseignez votre numéro de TVA."
                : "Vos documents ne portent pas de TVA. Nous vous préviendrons si vous approchez du seuil."} />
            <SelectField name="defaultCurrency" label="Devise par défaut" value={form.defaultCurrency || accountCurrency(user)} onChange={set("defaultCurrency")} required
              options={[["CHF", "CHF (Fr.)"], ["EUR", "EUR (€)"], ["USD", "USD ($)"], ["GBP", "GBP (£)"]]}
              help="Devise des nouveaux devis et factures. Les documents existants gardent la leur." />
          </Section>

          <Section title="Paiement" description="Coordonnées bancaires et conditions par défaut.">
            <Field name="bankName" label="Banque" value={form.bankName} onChange={set("bankName")} placeholder="Nom de la banque" />
            <Field name="iban" label="IBAN" value={form.iban} onChange={set("iban")} placeholder="IBAN professionnel" />
            <Field name="qrIban" label="QR-IBAN (Suisse)" value={form.qrIban} onChange={set("qrIban")} placeholder="CHxx 3xxx … (références QRR)" half />
            <Field name="bic" label="BIC" value={form.bic} onChange={set("bic")} placeholder="BIC" half />
            <TextArea name="paymentTerms" label="Conditions de paiement par défaut" value={form.paymentTerms} onChange={set("paymentTerms")} placeholder="Exemple : 30 jours" help="Modalités affichées sur vos documents." />
          </Section>

          <Section title="Mention légale par défaut" description="Reprise sur chaque nouveau document, modifiable dans l'éditeur.">
            <TextArea name="legalMentions" label="Mention légale" value={form.legalMentions} onChange={set("legalMentions")} placeholder="Exemple : autoliquidation de la TVA" help="Imprimée en bas de vos documents. La mention de TVA s'ajoute d'elle-même selon votre pays et votre régime." />
          </Section>
        </Column>

        <Column title="Communication">
          <Section title="Identité d'envoi des emails" description="Ce que vos clients voient quand ils reçoivent un devis ou une facture.">
            <Field
              name="emailSenderName"
              label="Nom affiché comme expéditeur"
              value={form.emailSenderName}
              onChange={set("emailSenderName")}
              placeholder={form.company || form.name || "Votre entreprise"}
            />
            <Field
              name="emailReplyTo"
              label="Adresse de réponse"
              value={form.emailReplyTo}
              onChange={set("emailReplyTo")}
              placeholder={form.email || "contact@votre-entreprise.com"}
              type="email"
              error={replyToInvalid ? "Adresse de réponse invalide." : fieldErrors.emailReplyTo}
              help="Les réponses de vos clients arrivent à cette adresse."
            />
            <div className="w-full rounded-xl p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: "var(--text-subtle)" }}>Vos clients verront</div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>{resolvedSenderName}</span>
                <span className="text-xs" style={{ color: "var(--text-subtle)" }}>{commercialAddress}</span>
              </div>
              <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Répondre à : <span style={{ color: "var(--text-strong)" }}>{resolvedReplyTo || "—"}</span>
              </div>
            </div>
          </Section>

          <Section title="Relances automatiques" description="Rappels de paiement pour vos factures impayées.">
            <div className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>Activer les relances</div>
                <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>3, 7 et 14 jours après l'échéance, ton adapté à chaque palier.</div>
              </div>
              <Switch checked={!!form.remindersEnabled} onChange={set("remindersEnabled")} />
            </div>
            {reminderSummary && (
              <div className="w-full grid grid-cols-3 gap-2">
                {[
                  { label: "À relancer", value: reminderSummary.toRemind, color: "var(--warning-fg)" },
                  { label: "Envoyées", value: reminderSummary.sent, color: "var(--success-fg)" },
                  { label: "Erreurs", value: reminderSummary.failed, color: reminderSummary.failed > 0 ? "var(--danger)" : "var(--text-muted)" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl px-2 py-2 text-center" style={{ background: "var(--surface2)" }}>
                    <div className="text-base font-bold" style={{ color: stat.color }}>{stat.value}</div>
                    <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>{stat.label}</div>
                  </div>
                ))}
              </div>
            )}
          </Section>

        </Column>
      </div>

      <ConnectedApps toast={toast} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <div className="flex items-center gap-3">
            <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
              <Palette size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>Apparence des PDF</h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-subtle)" }}>Couleurs, décorations et sections, avec aperçu en temps réel.</p>
            </div>
            {go && (
              <button
                onClick={() => go("apparence")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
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
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>Déconnexion</h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-subtle)" }}>Mettre fin à votre session sur cet appareil.</p>
              </div>
              <button
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all"
                style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}
              >
                Se déconnecter
              </button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
