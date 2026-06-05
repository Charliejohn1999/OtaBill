import React, { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Btn, selStyle } from "../components/primitives";
import { PAYMENT_METHODS, todayInputValue } from "../utils/invoiceActions";

export function PaymentModal({ invoice, onSave, onCancel }) {
  const [paidAt, setPaidAt] = useState(todayInputValue());
  const [paymentMethod, setPaymentMethod] = useState("Virement");

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-sm rounded-2xl p-5"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>Paiement reçu</div>
            <div className="text-xs mt-1 font-mono" style={{ color: "var(--faint)" }}>{invoice?.number}</div>
          </div>
          <button onClick={onCancel} className="grid place-items-center w-8 h-8 rounded-lg" style={{ color: "var(--muted)", background: "var(--surface2)" }}>
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Date de paiement</span>
            <input type="date" value={paidAt} onChange={e => setPaidAt(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle} />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Moyen de paiement</span>
            <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
              {PAYMENT_METHODS.map(method => <option key={method} value={method}>{method}</option>)}
            </select>
          </label>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn icon={CheckCircle2} onClick={() => onSave({ paidAt, paymentMethod })}>Sauvegarder</Btn>
        </div>
      </div>
    </div>
  );
}
