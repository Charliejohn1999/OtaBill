import React, { useMemo, useState } from "react";
import { accountCurrency } from "../utils/currency";
import "../styles/currency-switch.css";

// Indicateurs par devise. Sans choix de l'utilisateur, on montre la devise
// dans laquelle le compte a le plus de documents : la devise par défaut du
// compte peut n'avoir encore servi à rien, et afficher des zéros partout.
export function FinancialCurrencyView({ View, ...props }) {
  const { summary, user = {}, devis = [], factures = [] } = props;
  const [selected, setSelected] = useState(null);
  const currencies = Object.keys(summary?.byCurrency || {});
  const fallback = summary?.currency || accountCurrency(user);
  const busiest = useMemo(() => {
    const counts = {};
    for (const doc of [...devis, ...factures]) {
      const code = doc.currency || fallback;
      counts[code] = (counts[code] || 0) + 1;
    }
    const known = currencies.filter((code) => counts[code]);
    if (!known.length || counts[fallback]) return fallback;
    return known.sort((a, b) => counts[b] - counts[a])[0];
  }, [devis, factures, currencies.join(), fallback]); // eslint-disable-line react-hooks/exhaustive-deps
  const currency = currencies.includes(selected) ? selected : currencies.includes(busiest) || !currencies.length ? busiest : fallback;
  const scoped = summary?.byCurrency?.[currency] || summary;
  // Le choix n'apparaît que si le compte facture en plusieurs devises.
  return <>
    {currencies.length > 1 && (
      <div className="otb-cur" role="group" aria-label="Devise des indicateurs">
        <span className="otb-cur__label">Devise</span>
        <div className="otb-cur__seg">
          {currencies.map((code) => (
            <button key={code} type="button" aria-pressed={code === currency} onClick={() => setSelected(code)}>{code}</button>
          ))}
        </div>
      </div>
    )}
    <View {...props} summary={scoped} user={{ ...user, defaultCurrency: currency }}
      devis={devis.filter((d) => (d.currency || currency) === currency)}
      factures={factures.filter((f) => (f.currency || currency) === currency)} />
  </>;
}
