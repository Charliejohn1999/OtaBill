import React, { useState } from "react";

export function FinancialCurrencyView({ View, ...props }) {
  const { summary, user = {}, devis = [], factures = [] } = props;
  const [selected, setSelected] = useState(null);
  const currencies = Object.keys(summary?.byCurrency || {});
  const currency = currencies.includes(selected) ? selected : summary?.currency || user.defaultCurrency || "CHF";
  const scoped = summary?.byCurrency?.[currency] || summary;
  return <>
    <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 24px", color: "var(--text-secondary)" }}>
      Devise des indicateurs
      <select aria-label="Devise des indicateurs" value={currency} onChange={(e) => setSelected(e.target.value)}>
        {(currencies.length ? currencies : [currency]).map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>
    <View {...props} summary={scoped} user={{ ...user, defaultCurrency: currency }}
      devis={devis.filter((d) => (d.currency || currency) === currency)}
      factures={factures.filter((f) => (f.currency || currency) === currency)} />
  </>;
}
