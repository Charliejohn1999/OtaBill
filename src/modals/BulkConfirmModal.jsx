import React from "react";
import { AlertTriangle } from "lucide-react";
import { Btn } from "../components/primitives";

export function BulkConfirmModal({ title, message, warnings, confirmLabel, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="font-semibold text-lg mb-2" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{title}</div>
        <div className="text-sm mb-4" style={{ color: "var(--muted)" }}>{message}</div>
        {warnings && warnings.length > 0 && (
          <div className="mb-4 rounded-xl p-3 flex flex-col gap-1.5" style={{ background: "var(--amber-soft)", border: "1px solid var(--amber)" }}>
            {warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--amber)" }}>
                <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn variant="primary" onClick={onConfirm}>{confirmLabel || "Confirmer"}</Btn>
        </div>
      </div>
    </div>
  );
}
