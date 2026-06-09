import React, { useState } from "react";
import { X, Download, Send, CheckCircle2, XCircle, FileOutput, Mail, Trash2 } from "lucide-react";
import { Btn } from "./primitives";
import { PaymentModal } from "../modals/PaymentModal";

export function BulkActionBar({ kind, count, selected, rows, clients, onAction, onClear }) {
  const [paying, setPaying] = useState(false);
  const isDevis = kind === "devis";

  const handlePaid = ({ paidAt, paymentMethod }) => {
    setPaying(false);
    onAction("markPaid", { paidAt, paymentMethod });
  };

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-5 py-3 rounded-2xl"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--accent)",
          boxShadow: "0 8px 32px rgba(91,87,224,.18), 0 2px 8px rgba(0,0,0,.1)",
          animation: "slideUp .2s ease",
        }}>
        <div className="flex items-center gap-2 pr-3" style={{ borderRight: "1px solid var(--border)" }}>
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
            style={{ background: "var(--accent)", color: "#fff" }}>{count}</span>
          <span className="text-sm font-medium whitespace-nowrap" style={{ color: "var(--text)" }}>
            sélectionné{count > 1 ? "s" : ""}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Btn size="sm" variant="soft" icon={Download} onClick={() => onAction("downloadPdf")}>
            Télécharger PDF
          </Btn>

          {isDevis && (
            <>
              <Btn size="sm" variant="ghost" icon={Send} onClick={() => onAction("markSent")}>
                Marquer envoyés
              </Btn>
              <Btn size="sm" variant="ghost" icon={XCircle} onClick={() => onAction("markRefused")}>
                Marquer refusés
              </Btn>
              <Btn size="sm" variant="soft" icon={FileOutput} onClick={() => onAction("convert")}>
                Convertir en factures
              </Btn>
            </>
          )}

          {!isDevis && (
            <>
              <Btn size="sm" variant="ghost" icon={Send} onClick={() => onAction("markSent")}>
                Marquer envoyées
              </Btn>
              <Btn size="sm" variant="soft" icon={CheckCircle2} onClick={() => setPaying(true)}>
                Marquer payées
              </Btn>
              <Btn size="sm" variant="ghost" icon={Mail} onClick={() => onAction("remind")}>
                Relancer
              </Btn>
            </>
          )}
        </div>

        <div className="pl-2" style={{ borderLeft: "1px solid var(--border)" }}>
          <Btn size="sm" variant="ghost" icon={Trash2} onClick={() => onAction("bulkDelete")}
            style={{ color: "var(--danger-fg)" }}>
            Supprimer
          </Btn>
        </div>

        <button onClick={onClear} className="ml-1 p-1.5 rounded-lg transition-colors hover:bg-[var(--surface2)]">
          <X size={16} style={{ color: "var(--muted)" }} />
        </button>
      </div>
      {paying && <PaymentModal invoice={{}} onSave={handlePaid} onCancel={() => setPaying(false)} />}
    </>
  );
}
