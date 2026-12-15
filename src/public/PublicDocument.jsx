import React, { useEffect, useState } from "react";
import { fetchPublicDocument, acceptPublicDevis, publicPdfUrl, tokenFromPath } from "./publicApi";

const UNIT_LABELS = { flat: "forfait", hour: "h", day: "jour", unit: "unité", month: "mois", word: "mot" };

function money(value, currency) {
  try {
    return new Intl.NumberFormat("fr-CH", { style: "currency", currency: currency || "CHF" }).format(Number(value) || 0);
  } catch {
    return `${Number(value) || 0} ${currency || "CHF"}`;
  }
}

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  // Dates et échéances sont des jours en heure suisse, quel que soit le
  // fuseau du lecteur.
  return d.toLocaleDateString("fr-CH", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
}

export function PublicDocument() {
  const token = tokenFromPath();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);
  const [accepted, setAccepted] = useState(null);
  const [signerName, setSignerName] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState(null);

  useEffect(() => {
    if (!token) { setError("Lien invalide."); return; }
    fetchPublicDocument(token)
      .then((data) => { setDoc(data); if (data.accepted) setAccepted(data.accepted); })
      .catch((err) => setError(err.code === 404 ? "Ce document n'existe pas ou n'est plus disponible." : err.message));
  // Un lien désactivé (410) affiche le message du serveur : le document a été
  // modifié et un nouveau lien arrive.
  }, [token]);

  const submitAccept = async () => {
    if (signerName.trim().length < 2) { setAcceptError("Indiquez votre nom complet."); return; }
    setAccepting(true);
    setAcceptError(null);
    try {
      const result = await acceptPublicDevis(token, signerName.trim());
      setAccepted({ at: result.at, signerName: result.signerName });
    } catch (err) {
      setAcceptError(err.message);
    } finally {
      setAccepting(false);
    }
  };

  if (error) {
    return (
      <div style={styles.shell}>
        <div style={styles.card}><p style={styles.errorText}>{error}</p></div>
      </div>
    );
  }
  if (!doc) {
    return <div style={styles.shell}><div style={styles.card}><p style={{ color: "var(--pub-muted)" }}>Chargement…</p></div></div>;
  }

  const isDevis = doc.docType === "devis";
  const title = isDevis ? "Devis" : "Facture";
  const emitter = doc.emitter || {};

  return (
    <div style={styles.shell}>
      <div style={styles.card}>
        <header style={styles.header}>
          <div>
            <div style={styles.company}>{emitter.company || emitter.name || "—"}</div>
            <div style={styles.emitterLine}>
              {[emitter.address, [emitter.postalCode, emitter.city].filter(Boolean).join(" "), emitter.country].filter(Boolean).join(" · ")}
            </div>
            {emitter.email && <div style={styles.emitterLine}>{emitter.email}</div>}
          </div>
          <div style={styles.docMeta}>
            <div style={styles.docType}>{title}</div>
            <div style={styles.docNumber}>{doc.number}</div>
          </div>
        </header>

        {doc.subtitle && <div style={styles.subtitle}>{doc.subtitle}</div>}

        <div style={styles.metaRow}>
          {doc.date && <span><strong>Date</strong> · {formatDate(doc.date)}</span>}
          {isDevis && doc.validityDate && <span><strong>Valable jusqu'au</strong> · {formatDate(doc.validityDate)}</span>}
          {!isDevis && doc.dueDate && <span><strong>Échéance</strong> · {formatDate(doc.dueDate)}</span>}
          {!isDevis && !doc.dueDate && doc.due && <span><strong>Échéance</strong> · {doc.due}</span>}
          {doc.clientName && <span><strong>Client</strong> · {doc.clientName}</span>}
        </div>

        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Prestation</th>
              <th style={{ ...styles.th, textAlign: "right" }}>Qté</th>
              <th style={{ ...styles.th, textAlign: "right" }}>Prix</th>
              <th style={{ ...styles.th, textAlign: "right" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {doc.lines.map((line, idx) => (
              <tr key={idx}>
                <td style={styles.td}>
                  <div style={{ fontWeight: 600 }}>{line.label}</div>
                  {line.description && <div style={styles.lineDesc}>{line.description}</div>}
                </td>
                <td style={{ ...styles.td, textAlign: "right" }}>{line.quantity} {UNIT_LABELS[line.unit] || ""}</td>
                <td style={{ ...styles.td, textAlign: "right" }}>{money(line.unitPrice, doc.currency)}</td>
                <td style={{ ...styles.td, textAlign: "right", fontWeight: 600 }}>{money(line.total, doc.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={styles.totals}>
          <div style={styles.totalRow}><span>Sous-total</span><span>{money(doc.totals.net, doc.currency)}</span></div>
          {doc.totals.vat > 0 && <div style={styles.totalRow}><span>TVA</span><span>{money(doc.totals.vat, doc.currency)}</span></div>}
          <div style={{ ...styles.totalRow, ...styles.totalGrand }}><span>Total</span><span>{money(doc.totals.total, doc.currency)}</span></div>
        </div>

        {doc.payment && <div style={styles.conditions}><strong>Conditions</strong><div>{doc.payment}</div></div>}

        <div style={styles.actions}>
          <a href={publicPdfUrl(token)} target="_blank" rel="noreferrer" style={styles.downloadBtn}>Télécharger le PDF</a>
        </div>

        {isDevis && (
          <div style={styles.acceptPanel}>
            {accepted ? (
              <div style={styles.acceptedBox}>
                Devis accepté{accepted.signerName ? ` par ${accepted.signerName}` : ""}{accepted.at ? ` le ${formatDate(accepted.at)}` : ""}.
              </div>
            ) : doc.expired ? (
              <div style={styles.expiredBox}>Ce devis a expiré. Contactez {emitter.company || emitter.name || "l'entreprise"} pour un devis à jour.</div>
            ) : doc.acceptable ? (
              <>
                <div style={styles.acceptTitle}>Accepter ce devis</div>
                <p style={styles.acceptHelp}>En validant, vous acceptez ce devis pour le montant indiqué. Votre nom et la date seront enregistrés.</p>
                <input
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Votre nom complet"
                  style={styles.input}
                />
                {acceptError && <div style={styles.errorText}>{acceptError}</div>}
                <button onClick={submitAccept} disabled={accepting} style={styles.acceptBtn}>
                  {accepting ? "Validation…" : "J'accepte ce devis"}
                </button>
              </>
            ) : null}
          </div>
        )}

        <footer style={styles.footer}>Envoyé avec OtaBill</footer>
      </div>
    </div>
  );
}

const styles = {
  shell: {
    "--pub-bg": "#f4f4f7", "--pub-surface": "#ffffff", "--pub-text": "#1f2430", "--pub-muted": "#6b7280",
    "--pub-border": "#e6e7ec", "--pub-brand": "#5B57E0", "--pub-brand-soft": "#efeffd", "--pub-green": "#15803d",
    minHeight: "100vh", background: "var(--pub-bg)", padding: "32px 16px",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif", color: "var(--pub-text)",
    display: "flex", justifyContent: "center",
  },
  card: { width: "100%", maxWidth: 720, background: "var(--pub-surface)", borderRadius: 20, border: "1px solid var(--pub-border)", boxShadow: "0 20px 60px rgba(20,20,50,.08)", padding: "clamp(20px, 5vw, 44px)" },
  header: { display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 20 },
  company: { fontSize: 20, fontWeight: 700 },
  emitterLine: { fontSize: 12.5, color: "var(--pub-muted)", marginTop: 3 },
  docMeta: { textAlign: "right" },
  docType: { fontSize: 12, textTransform: "uppercase", letterSpacing: ".08em", color: "var(--pub-brand)", fontWeight: 700 },
  docNumber: { fontSize: 18, fontWeight: 700, marginTop: 2 },
  subtitle: { fontSize: 15, fontWeight: 600, marginBottom: 12 },
  metaRow: { display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13, color: "var(--pub-muted)", padding: "12px 0", borderTop: "1px solid var(--pub-border)", borderBottom: "1px solid var(--pub-border)", marginBottom: 18 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13.5 },
  th: { textAlign: "left", padding: "8px 10px", fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--pub-muted)", borderBottom: "1px solid var(--pub-border)" },
  td: { padding: "10px", borderBottom: "1px solid var(--pub-border)", verticalAlign: "top" },
  lineDesc: { fontSize: 12, color: "var(--pub-muted)", marginTop: 2 },
  totals: { marginLeft: "auto", maxWidth: 300, marginTop: 16 },
  totalRow: { display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 14 },
  totalGrand: { borderTop: "2px solid var(--pub-text)", marginTop: 6, paddingTop: 10, fontWeight: 700, fontSize: 16 },
  conditions: { marginTop: 22, fontSize: 13, color: "var(--pub-muted)", lineHeight: 1.5 },
  actions: { marginTop: 24, display: "flex", gap: 12 },
  downloadBtn: { display: "inline-block", padding: "11px 18px", borderRadius: 12, border: "1px solid var(--pub-border)", color: "var(--pub-text)", textDecoration: "none", fontWeight: 600, fontSize: 14 },
  acceptPanel: { marginTop: 24, padding: 20, borderRadius: 16, background: "var(--pub-brand-soft)" },
  acceptTitle: { fontSize: 16, fontWeight: 700 },
  acceptHelp: { fontSize: 13, color: "var(--pub-muted)", margin: "6px 0 12px" },
  input: { width: "100%", padding: "11px 14px", borderRadius: 12, border: "1px solid var(--pub-border)", fontSize: 14, boxSizing: "border-box", background: "var(--pub-surface)", color: "var(--pub-text)" },
  acceptBtn: { marginTop: 12, width: "100%", padding: "12px 18px", borderRadius: 12, border: "none", background: "var(--pub-brand)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  acceptedBox: { fontSize: 15, fontWeight: 600, color: "var(--pub-green)" },
  expiredBox: { fontSize: 14, color: "var(--pub-muted)" },
  errorText: { color: "#b91c1c", fontSize: 13, marginTop: 8 },
  footer: { marginTop: 28, textAlign: "center", fontSize: 11, color: "var(--pub-muted)" },
};
