import React from "react";
import { Trash2 } from "lucide-react";
import { Btn } from "../components/primitives";

export function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="font-semibold text-lg mb-2" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{title}</div>
        <div className="text-sm mb-5" style={{ color: "var(--muted)" }}>{message}</div>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
          <Btn variant="danger" icon={Trash2} onClick={onConfirm}>Supprimer</Btn>
        </div>
      </div>
    </div>
  );
}
