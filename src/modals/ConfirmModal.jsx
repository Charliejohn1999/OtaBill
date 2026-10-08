import React from "react";
import { Trash2 } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";

// Confirmation générique. Par défaut : suppression (bouton rouge). Pour une
// action non destructive, passer `confirmLabel`, `danger={false}` et `icon`.
export function ConfirmModal({ title, message, onConfirm, onCancel, confirmLabel = "Supprimer", danger = true, icon = danger ? Trash2 : null, busy = false }) {
  return (
    <DialogShell
      open
      onClose={onCancel}
      title={title}
      width={400}
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn variant={danger ? "danger" : "primary"} icon={icon} onClick={onConfirm} disabled={busy}>{confirmLabel}</Btn>
        </>
      }
    >
      <p style={{ color: "var(--text-muted)", fontSize: "var(--fs-body-sm, 13px)" }}>{message}</p>
    </DialogShell>
  );
}
