import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Dialog, Input, Select } from "../design-system";
import { PAYMENT_METHODS, todayInputValue } from "../utils/invoiceActions";

export function PaymentModal({ invoice, onSave, onCancel }) {
  const [paidAt, setPaidAt] = useState(todayInputValue());
  const [paymentMethod, setPaymentMethod] = useState("Virement");

  return (
    <div className="otb-ds-scope">
      <Dialog
        open
        title="Paiement reçu"
        description={invoice?.number}
        onClose={onCancel}
        width={400}
        footer={(
          <>
            <Button variant="ghost" onClick={onCancel}>Annuler</Button>
            <Button iconLeft={<CheckCircle2 />} onClick={() => onSave({ paidAt, paymentMethod })}>Sauvegarder</Button>
          </>
        )}
      >
        <div className="flex flex-col gap-3">
          <Input label="Date de paiement" type="date" value={paidAt} onChange={e => setPaidAt(e.target.value)} />
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium" style={{ color: "var(--text-body)" }}>Moyen de paiement</span>
            <Select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
              {PAYMENT_METHODS.map(method => <option key={method} value={method}>{method}</option>)}
            </Select>
          </label>
        </div>
      </Dialog>
    </div>
  );
}
