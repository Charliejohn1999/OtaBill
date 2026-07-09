import React, { useState, useEffect } from "react";
import { Send, Loader2, AlertTriangle, Check, X } from "lucide-react";
import { Btn, Switch } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { defaultEmailSubject, defaultEmailBody } from "../utils/documentEmail";

// Envoi d'un devis/facture par email. Le destinataire est pré-rempli depuis la
// fiche client mais reste modifiable ; sujet et message sont pré-remplis avec
// les valeurs par défaut et éditables. En cas d'échec, l'erreur reste affichée
// et le formulaire est conservé.
export function SendDocumentModal({ docType, doc, client, emitter, warning, onClose, onSend, loadEmails }) {
  const [to, setTo] = useState(client?.email || "");
  const [subject, setSubject] = useState(() => defaultEmailSubject(docType, doc, emitter));
  const [message, setMessage] = useState(() => defaultEmailBody(docType, doc, emitter, client || {}));
  const [ccSelf, setCcSelf] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    if (!loadEmails) return;
    let cancelled = false;
    loadEmails().then((list) => { if (!cancelled) setHistory(list || []); }).catch(() => {});
    return () => { cancelled = true; };
  }, [loadEmails]);

  const label = docType === "devis" ? "le devis" : "la facture";
  const inputStyle = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };

  const submit = async () => {
    setError(null);
    if (!to.trim()) { setError("Indique une adresse email de destinataire."); return; }
    setSending(true);
    try {
      await onSend({ to: to.trim(), subject: subject.trim() || null, message: message.trim() || null, ccSelf });
      // En cas de succès, le parent ferme le modal et navigue.
    } catch (err) {
      setError(err.message || "Envoi impossible.");
      setSending(false);
    }
  };

  return (
    <DialogShell
      open
      onClose={sending ? undefined : onClose}
      title={`Envoyer ${label} par email`}
      description={doc?.number ? `Document ${doc.number}` : undefined}
      width={560}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={sending}>Annuler</Btn>
          <Btn icon={sending ? undefined : Send} onClick={submit} disabled={sending}>
            {sending ? <><Loader2 size={14} className="animate-spin" /> Envoi…</> : "Envoyer"}
          </Btn>
        </>
      }
    >
      <div className="grid gap-3">
        {warning && (
          <div className="rounded-xl px-3 py-2.5 text-[12px] flex items-start gap-2" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{warning}</span>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Destinataire</span>
          <input type="email" value={to} onChange={e => setTo(e.target.value)} placeholder="client@exemple.com"
            className="px-3 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Objet</span>
          <input type="text" value={subject} onChange={e => setSubject(e.target.value)}
            className="px-3 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Message</span>
          <textarea rows={8} value={message} onChange={e => setMessage(e.target.value)}
            className="px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={inputStyle} />
        </label>

        <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>M'envoyer une copie</span>
          <Switch checked={ccSelf} onChange={setCcSelf} />
        </div>

        {error && (
          <div className="rounded-xl px-3 py-2.5 text-[12px] flex items-start gap-2" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
            <X size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {history && history.length > 0 && (
          <div className="pt-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: "var(--faint)" }}>Historique d'envoi</div>
            <div className="flex flex-col gap-1">
              {history.map(h => (
                <div key={h.id} className="flex items-center gap-2 text-[12px]" style={{ color: "var(--muted)" }}>
                  {h.status === "sent"
                    ? <Check size={13} style={{ color: "var(--green)", flexShrink: 0 }} />
                    : <X size={13} style={{ color: "var(--red)", flexShrink: 0 }} />}
                  <span className="truncate">{h.toEmail}</span>
                  <span style={{ color: "var(--faint)" }}>·</span>
                  <span style={{ color: "var(--faint)" }} className="shrink-0">{formatWhen(h.createdAt)}</span>
                  {h.status !== "sent" && <span className="shrink-0" style={{ color: "var(--red)" }} title={h.error || ""}>échec</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DialogShell>
  );
}

function formatWhen(value) {
  try {
    return new Date(value).toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
