import React from "react";
import { Trash2 } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";

export function ConfirmModal({ title, message, onConfirm, onCancel, confirmLabel = "Supprimer", confirmIcon = Trash2, confirmVariant = "danger" }) {
  return (
    <DialogShell
      open
      onClose={onCancel}
      title={title}
      width={400}
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn variant={confirmVariant} icon={confirmIcon || undefined} onClick={onConfirm}>{confirmLabel}</Btn>
        </>
      }
    >
      <p style={{ color: "var(--text-muted)", fontSize: "var(--fs-body-sm, 13px)" }}>{message}</p>
    </DialogShell>
  );
}
