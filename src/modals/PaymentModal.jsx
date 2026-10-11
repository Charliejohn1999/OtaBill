import { money } from "../utils";
import React, { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Btn, selStyle } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { PAYMENT_METHODS, todayInputValue } from "../utils/invoiceActions";

export function PaymentModal({ invoice, onSave, onCancel }) {
  const [paidAt, setPaidAt] = useState(todayInputValue());
  const [paymentMethod, setPaymentMethod] = useState("Virement");
  const idempotencyKey = useRef(globalThis.crypto?.randomUUID?.() || `payment-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  return (
    <DialogShell
      open
      onClose={onCancel}
      title="Règlement intégral reçu"
      description={`${invoice?.number || ""} · ${money(invoice?.outstandingAmount ?? invoice?.amount ?? 0, invoice?.currency)}`}
      width={400}
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn icon={CheckCircle2} onClick={() => onSave({ paidAt, paymentMethod, idempotencyKey: idempotencyKey.current })}>Enregistrer le règlement</Btn>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>
          OtaBill V1 enregistre uniquement un règlement total. Les acomptes et paiements partiels ne sont pas suivis.
        </p>
        <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontSize: "var(--fs-body-sm, 13px)", fontWeight: "var(--fw-medium, 500)", color: "var(--text-strong)" }}>Date de paiement</span>
          <input type="date" value={paidAt} onChange={e => setPaidAt(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontSize: "var(--fs-body-sm, 13px)", fontWeight: "var(--fw-medium, 500)", color: "var(--text-strong)" }}>Moyen de paiement</span>
          <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
            {PAYMENT_METHODS.map(method => <option key={method} value={method}>{method}</option>)}
          </select>
        </label>
      </div>
    </DialogShell>
  );
}

