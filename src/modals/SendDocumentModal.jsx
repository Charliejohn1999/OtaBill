import React, { useState, useEffect, useRef } from "react";
import { Send, Loader2, AlertTriangle, X } from "lucide-react";
import { Btn, Switch } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { DocumentTimeline } from "../components/DocumentTimeline";
import { defaultEmailSubject, defaultEmailBody } from "../utils/documentEmail";
import { shouldOfferClientEmailUpdate, undeliveredSummary } from "../utils/deliveryIssue";
import { otherRecipientNotice } from "../utils/sendRecipient";

// Envoi d'un devis/facture par email. Le destinataire est pré-rempli depuis la
// fiche client mais reste modifiable ; sujet et message sont pré-remplis avec
// les valeurs par défaut et éditables. En cas d'échec, l'erreur reste affichée
// et le formulaire est conservé.
export function SendDocumentModal({ docType, doc, client, emitter, warning, onClose, onSend, loadTimeline }) {
  // E-mail précédent rejeté : l'adresse est à corriger avant de renvoyer.
  const deliveryIssue = doc?.deliveryIssue || null;
  const [to, setTo] = useState(client?.email || deliveryIssue?.toEmail || "");
  const [saveToClient, setSaveToClient] = useState(true);
  const toRef = useRef(null);
  useEffect(() => {
    if (!deliveryIssue) return;
    toRef.current?.focus();
    toRef.current?.select();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const offerClientUpdate = shouldOfferClientEmailUpdate(deliveryIssue, to, client);
  // Adresse différente de celle de la fiche : l'écran le dit, et l'envoi part
  // avec la confirmation que le serveur exige dans ce cas (SEC-03).
  const otherRecipient = otherRecipientNotice(to, client);
  const [subject, setSubject] = useState(() => defaultEmailSubject(docType, doc, emitter));
  const [message, setMessage] = useState(() => defaultEmailBody(docType, doc, emitter, client || {}));
  const [ccSelf, setCcSelf] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  // Rafraîchit la timeline après un envoi (nouvel événement SENT/FAILED).
  const [timelineKey, setTimelineKey] = useState(0);
  const newIntentKey = () => globalThis.crypto?.randomUUID?.()
    || `mail-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const idempotencyKey = useRef(newIntentKey());
  useEffect(() => {
    // Modifier le contenu crée une nouvelle intention ; un simple retry sans
    // modification conserve la clé et ne peut pas doubler l'envoi.
    idempotencyKey.current = newIntentKey();
  }, [to, subject, message, ccSelf]);

  const label = docType === "devis" ? "le devis" : doc?.kind === "CREDIT_NOTE" ? "l'avoir" : "la facture";
  const inputStyle = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };

  const submit = async () => {
    setError(null);
    if (!to.trim()) { setError("Indique une adresse email de destinataire."); return; }
    setSending(true);
    try {
      await onSend(
        {
          to: to.trim(), subject: subject.trim() || null, message: message.trim() || null, ccSelf, idempotencyKey: idempotencyKey.current,
          ...(otherRecipient ? { confirmRecipient: true } : {}),
        },
        { saveClientEmail: offerClientUpdate && saveToClient },
      );
      // En cas de succès, le parent ferme le modal et navigue.
    } catch (err) {
      setError(err.message || "Envoi impossible.");
      setSending(false);
      setTimelineKey((k) => k + 1);
    }
  };

  return (
    <DialogShell
      open
      onClose={sending ? undefined : onClose}
      title={doc?.reminder ? `Relancer ${label} par email` : `Envoyer ${label} par email`}
      description={doc?.number ? `Document ${doc.number}` : undefined}
      width={560}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={sending}>Annuler</Btn>
          <Btn icon={sending ? undefined : Send} onClick={submit} disabled={sending}>
            {sending ? <><Loader2 size={14} className="animate-spin" /> Envoi…</> : otherRecipient ? "Envoyer à cette adresse" : doc?.reminder ? "Envoyer la relance" : "Envoyer"}
          </Btn>
        </>
      }
    >
      <div className="grid gap-3">
        {(warning || deliveryIssue) && (
          <div className="rounded-xl px-3 py-2.5 text-[12px] flex items-start gap-2" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{warning || `${undeliveredSummary(deliveryIssue)} Le client n'a rien reçu : vérifiez l'adresse avant de renvoyer.`}</span>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Destinataire</span>
          <input ref={toRef} type="email" value={to} onChange={e => setTo(e.target.value)} placeholder="client@exemple.com"
            className="px-3 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
        </label>

        {otherRecipient && (
          <div className="rounded-xl px-3 py-2.5 text-[12px] flex items-start gap-2" role="status" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{otherRecipient}</span>
          </div>
        )}

        {offerClientUpdate && (
          <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Enregistrer cette adresse sur la fiche du client</span>
            <Switch checked={saveToClient} onChange={setSaveToClient} />
          </div>
        )}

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

        {loadTimeline && (
          <div className="pt-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Suivi du document</div>
            <DocumentTimeline load={loadTimeline} refreshKey={timelineKey} />
          </div>
        )}
      </div>
    </DialogShell>
  );
}
