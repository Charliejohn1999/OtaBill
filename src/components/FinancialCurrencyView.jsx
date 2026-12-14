import React, { useState } from "react";

export function FinancialCurrencyView({ View, ...props }) {
  const { summary, user = {}, devis = [], factures = [] } = props;
  const [selected, setSelected] = useState(null);
  const currencies = Object.keys(summary?.byCurrency || {});
  const currency = currencies.includes(selected) ? selected : summary?.currency || user.defaultCurrency || "CHF";
  const scoped = summary?.byCurrency?.[currency] || summary;
  // Le sélecteur n'apparaît que si le compte facture en plusieurs devises.
  return <>
    {currencies.length > 1 && <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "4px 32px 8px", fontSize: 12.5, color: "var(--text-muted)" }}>
      Devise des indicateurs
      <select aria-label="Devise des indicateurs" value={currency} onChange={(e) => setSelected(e.target.value)}>
        {(currencies.length ? currencies : [currency]).map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>}
    <View {...props} summary={scoped} user={{ ...user, defaultCurrency: currency }}
      devis={devis.filter((d) => (d.currency || currency) === currency)}
      factures={factures.filter((f) => (f.currency || currency) === currency)} />
  </>;
}
