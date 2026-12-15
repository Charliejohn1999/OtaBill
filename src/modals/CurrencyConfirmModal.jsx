import React, { useState } from "react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { api } from "../utils/api";
import { CURRENCIES, accountCurrency, currencyLabel, normalizeCurrency } from "../utils/currency";
import "../styles/currency-switch.css";

// Devise proposée en premier : celle du pays du compte, sauf si le compte
// facture déjà dans une autre devise (des documents la portent). Un compte
// suisse resté en euros sans s'en être servi se voit proposer le franc.
export function suggestedCurrency(user, documents = []) {
  const current = accountCurrency(user);
  const country = normalizeCurrency(user?.countryCurrency, current);
  if (current === country) return current;
  const used = documents.some((doc) => normalizeCurrency(doc?.currency, null) === current);
  return used ? current : country;
}

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const named = (code) => `${lowerFirst(currencyLabel(code))} (${code})`;

// Confirmation unique de la devise de facturation (audit de décembre 2026,
// MET-04). Rien n'est changé tant que la personne n'a pas confirmé : la
// fenêtre revient à la prochaine ouverture si elle choisit « Plus tard ».
export function CurrencyConfirmModal({ user, documents = [], onConfirmed, onLater }) {
  const current = accountCurrency(user);
  const country = normalizeCurrency(user?.countryCurrency, current);
  const [choice, setChoice] = useState(() => suggestedCurrency(user, documents));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const next = await api.auth.updateProfile({ defaultCurrency: choice, confirmCurrency: true });
      onConfirmed(next);
    } catch (err) {
      setError(err?.message || "La devise n'a pas pu être enregistrée.");
      setSaving(false);
    }
  };

  return (
    <DialogShell
      open
      title="Votre devise de facturation"
      description="À confirmer une seule fois. Elle reste modifiable dans les réglages."
      width={440}
      footer={
        <>
          <Btn variant="ghost" onClick={onLater} disabled={saving}>Plus tard</Btn>
          <Btn onClick={confirm} disabled={saving}>{saving ? "Enregistrement…" : `Facturer en ${choice}`}</Btn>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <p style={{ margin: 0 }}>
          {current === country
            ? `Vos nouveaux devis et factures seront créés en ${named(current)}, la devise de votre pays.`
            : `Votre compte était réglé sur ${named(current)}, alors que la devise de votre pays est ${named(country)}.`}
          {" "}Choisissez celle dans laquelle vous facturez.
        </p>
        <div className="otb-cur__seg" role="group" aria-label="Devise de facturation" style={{ alignSelf: "flex-start" }}>
          {CURRENCIES.map((currency) => (
            <button
              key={currency.code}
              type="button"
              aria-pressed={choice === currency.code}
              title={currency.label}
              disabled={saving}
              onClick={() => setChoice(currency.code)}
            >
              {currency.code}
            </button>
          ))}
        </div>
        <p style={{ margin: 0, fontSize: "var(--fs-body-sm, 13px)", color: "var(--text-muted)" }}>
          {currencyLabel(choice)}. Les documents déjà créés gardent leur devise ; un brouillon peut en changer depuis son écran.
        </p>
        {error && (
          <p role="alert" style={{ margin: 0, fontSize: "var(--fs-body-sm, 13px)", color: "var(--danger)" }}>{error}</p>
        )}
      </div>
    </DialogShell>
  );
}
