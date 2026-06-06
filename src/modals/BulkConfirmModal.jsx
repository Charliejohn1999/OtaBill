import React from "react";
import { AlertTriangle } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";

export function BulkConfirmModal({ title, message, warnings, confirmLabel, onConfirm, onCancel }) {
  return (
    <DialogShell
      open
      onClose={onCancel}
      title={title}
      width={440}
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn variant="primary" onClick={onConfirm}>{confirmLabel || "Confirmer"}</Btn>
        </>
      }
    >
      <p style={{ color: "var(--text-muted)", fontSize: "var(--fs-body-sm, 13px)", marginBottom: warnings?.length ? "12px" : 0 }}>{message}</p>
      {warnings && warnings.length > 0 && (
        <div style={{ background: "var(--warning-subtle)", border: "1px solid var(--warning)", borderRadius: "var(--radius-md, 8px)", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
          {warnings.map((w, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "var(--fs-caption, 12px)", color: "var(--warning-fg)" }}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: "2px" }} />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </DialogShell>
  );
}
