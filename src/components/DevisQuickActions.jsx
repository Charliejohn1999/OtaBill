import React from "react";
import { Send, CheckCircle2, XCircle } from "lucide-react";
import { Btn } from "./primitives";

const TRANSITIONS = {
  brouillon: [
    { status: "envoyé", label: "Envoyer", icon: Send, variant: "ghost" },
  ],
  "envoyé": [
    { status: "accepté", label: "Accepter", icon: CheckCircle2, variant: "soft" },
    { status: "refusé", label: "Refuser", icon: XCircle, variant: "ghost" },
  ],
  "refusé": [
    { status: "envoyé", label: "Renvoyer", icon: Send, variant: "ghost" },
  ],
};

export function DevisQuickActions({ devis, onUpdateStatus, toast, compact = false }) {
  const actions = TRANSITIONS[devis.status] || [];
  const btnSize = compact ? "sm" : "md";

  if (actions.length === 0) return null;

  const update = async (newStatus, label) => {
    try {
      await onUpdateStatus(devis.id, newStatus);
      toast(`Devis marqué comme ${newStatus}`);
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
  };

  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "justify-end" : ""}`} onClick={e => e.stopPropagation()}>
      {actions.map(a => (
        <Btn key={a.status} size={btnSize} variant={a.variant} icon={a.icon} onClick={() => update(a.status, a.label)}>
          {a.label}
        </Btn>
      ))}
    </div>
  );
}
